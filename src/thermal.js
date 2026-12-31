import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

const $=id=>document.getElementById(id)
export const thermalFields=['heatPalette','outsideTemp','thermostat','heating','heatRange','heatNoise']
const ramps={
 iron:['#000000','#300957','#842175','#d32932','#ff7215','#ffcb52','#ffffff'],
 rainbow:['#100839','#1846ef','#00caff','#15d979','#ffe425','#f43810','#ffffff'],
 white:['#000000','#ffffff'],black:['#ffffff','#000000']
}

// Panel centres in plan metres, half widths and top heights. Keep these tied
// to the equipment layer so a hidden panel can't heat its surroundings.
const panels=[
 ['Small bedroom radiator',1.558,.02,1.0897,.79],
 ['Living room radiators',7.3847,9.25,.45,.79],
 ['Living room radiators',9.354,9.25,.45,.79],
 ['Master bedroom radiators',.698,9.25,.375,.79],
 ['Master bedroom radiators',3.545,8.1,.35,.64],
 ['Kitchen radiator',7.71,1.56,.4,.72]
]

export function climate(setpoint,outside,heating,span){
 const demand=heating?T.MathUtils.clamp((setpoint-outside)/25,0,1):0
 const room=outside>setpoint?setpoint+.32*(outside-setpoint):
  heating?setpoint:setpoint+.35*(outside-setpoint)
 const mid=setpoint+7
 return {room,demand,min:mid-span/2,max:mid+span/2}
}

// Store temperature as two channels, coarse and fractional. Blue marks a hit.
// The display pass applies palette, lens blur and sensor noise only afterwards.
const field=`
 uniform float ambientC,outsideC,demand,sunGain;
 uniform vec4 panels[6];
 uniform int surfaceKind;
 varying vec3 world;
 float temperature(vec3 n,vec3 facingNormal){
  vec3 p=vec3(world.xy,-world.z);
  float x=p.x,d=p.z;
  float room=ambientC;
  if(x>7.55&&d<3.71)room+=1.6;
  else if(x>2.8&&x<5.&&d>.905&&d<3.11)room+=2.;
  else if(x>2.8&&x<7.55&&d<4.36)room-=1.6;
  if(d<-.25||d>9.6||x<-.25||x>10.44||surfaceKind==4)return outsideC;
  // Cooler masonry near the facade, warmer soft furnishings and ceiling air.
  float facade=min(abs(d),abs(d-9.36));
  float t=room-.85+1.05*n.y+.65*n.x+.28*n.z+.46*(p.y-1.);
  t+=(outsideC-room)*.13*exp(-facade*2.8);
  if(surfaceKind==5)t+=1.25;
  float plume=0.;
  for(int i=0;i<6;i++){
   vec4 panel=panels[i];
   if(panel.z<=0.)continue;
   vec2 q=p.xz-panel.xy;
   if(i==5)q=q.yx;
   if(i==4)q=mat2(.988,.155,-.155,.988)*q;
   float above=p.y-panel.w;
   if(surfaceKind==1&&abs(q.x)<panel.z+.09&&abs(q.y)<.19){
    float rib=.5+.5*cos(q.x*6.283185*(i==0?42.:16.)/(2.*panel.z-.056));
    float h=clamp((p.y-.09)/(panel.w-.09),0.,1.);
    return room+demand*(20.+17.*h+5.*rib);
   }
   float lateral=max(0.,abs(q.x)-panel.z);
   float drift=.035*sin(12.*q.x+4.*above);
   float rise=exp(-max(above,0.)*1.65-abs(q.y+drift)*3.5-lateral*7.);
   plume=max(plume,rise*(above>0.?12.:5.));
  }
  if(surfaceKind==2)t=mix(room,outsideC,.46);
  if(surfaceKind==3)t=mix(room,outsideC,.66);
  t+=demand*plume;
  #if NUM_DIR_LIGHTS > 0
   float incidence=max(dot(facingNormal,directionalLights[0].direction),0.);
   t+=sunGain*getShadowMask()*sqrt(incidence)*(surfaceKind==2?9.:32.);
  #endif
  #if NUM_POINT_LIGHTS > 0
   float glow=0.;
   for(int i=0;i<NUM_POINT_LIGHTS;i++){
    vec3 delta=pointLights[i].position+vViewPosition;
    float energy=max(max(pointLights[i].color.r,pointLights[i].color.g),pointLights[i].color.b);
    glow=max(glow,min(1.,energy*2.)/(1.+dot(delta,delta)*13.));
   }
   t+=glow*15.;
  #endif
  return t;
 }
`

export function createThermal(renderer,redraw){
 // Compress the panel cooldown into a short visual transition.
 let cooling=0,storedHeat=0
 $('heating').addEventListener('input',()=>{
  storedHeat=U.demand.value
  cooling=$('heating').checked?0:performance.now()
 })
 function settle(){cooling=0}
 const U={panels:{value:panels.map(()=>new T.Vector4())}}
 for(const key of ['ambientC','outsideC','demand','sunGain'])U[key]={value:0}
 const target=new T.WebGLRenderTarget(1,1,{stencilBuffer:true})
 const palette=Array.from({length:7},()=>new T.Color())
 const size=new T.Vector2()
 const uniforms={fieldMap:{value:target.texture},ramp:{value:palette},pixel:{value:new T.Vector2()},
  low:{value:0},span:{value:0},noiseAmount:{value:0}}
 const quad=new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 uvT;void main(){uvT=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   varying vec2 uvT;
   uniform sampler2D fieldMap;
   uniform vec2 pixel;
   uniform vec3 ramp[7];
   uniform float low,span,noiseAmount;
   float sampleC(vec2 v){
    vec3 s=texture2D(fieldMap,uvT+v*pixel).rgb;
    return mix(low,255.*s.r+s.g-60.,s.b);
   }
   void main(){
    float c=sampleC(vec2(0.))*.32;
    for(int i=0;i<8;i++){
     float a=float(i)*2.4;
     c+=.085*sampleC(vec2(cos(a),sin(a))*(.45+float(i)*.18));
    }
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    float k=6.*clamp((c-low)/span+noiseAmount*grain,0.,1.);
    int i=min(5,int(k));
    gl_FragColor=vec4(mix(ramp[i],ramp[i+1],k-float(i)),1.);
   }`
 }))
 function material(mesh,lit){
  const {item,glazing,street,frame,layer}=mesh.userData
  const kind=street?4:/radiator/i.test(item)?1:glazing&&item!=='Shower fittings'?2:
   frame?3:layer==='furniture'?5:0
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,clippingPlanes:lit.clippingPlanes,
   alphaMap:lit.alphaMap,alphaTest:lit.alphaTest,shadowSide:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,U,{surfaceKind:{value:kind}})
   shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n world=(modelMatrix*vec4(transformed,1.)).xyz;')
   shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
    '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n'+field)
    .replace(/#include <lights_lambert_fragment>[\s\S]*?#include <opaque_fragment>/,`
     float t=temperature(inverseTransformDirection(normal,viewMatrix),normal)+60.;
     vec3 outgoingLight=vec3(floor(t)/255.,fract(t),1.);
     #include <opaque_fragment>`)
  }
  return mat
 }
 function update(hidden,solar,daylight,gap){
  const outside=+$('outsideTemp').value,span=+$('heatRange').value
  const {room,demand,min,max}=climate(+$('thermostat').value,outside,$('heating').checked,span)
  U.ambientC.value=room
  U.demand.value=demand
  if(cooling){
   const age=(performance.now()-cooling)/1000
   if(age<4&&!$('heating').checked){
    U.demand.value=storedHeat*Math.exp(-1.25*age)
    requestAnimationFrame(redraw)
   }else settle()
  }
  U.outsideC.value=outside
  U.sunGain.value=daylight?T.MathUtils.smoothstep(solar.altitude,0,18):0
  panels.forEach(([name,x,d,w,h],i)=>U.panels.value[i].set(x,d,$('equipment').checked&&!hidden.has(name)?w:0,h-gap))
  uniforms.low.value=min
  uniforms.span.value=span
  uniforms.noiseAmount.value=+$('heatNoise').value*.001
  const stops=ramps[$('heatPalette').value]
  palette.forEach((c,i)=>{
   if(stops.length===2)c.setScalar(stops[0]==='#ffffff'?1-i/6:i/6)
   else c.set(stops[i]).convertLinearToSRGB()
  })
  $('heatRamp').style.background='linear-gradient(to top,'+stops.join(',')+')'
  $('heatMin').textContent=min+'°'
  $('heatMax').textContent=max+'°'
 }
 let frame=0,displayed=0
 function render(scene,camera,cap,w,h){
  renderer.getDrawingBufferSize(size)
  target.setSize(size.x,size.y)
  const bg=scene.background
  scene.background=new T.Color(0)
  const t=U.ambientC.value+60
  cap.material.color.setRGB(Math.floor(t)/255,t%1,1)
  renderer.setRenderTarget(target)
  try{renderer.render(scene,camera)}
  finally{renderer.setRenderTarget(null);scene.background=bg}
  const id=++frame
  renderer.readRenderTargetPixelsAsync(target,Math.floor(size.x*w/2),Math.floor(size.y*(1-h/2)),1,1,new Uint8Array(4)).then(p=>{
   if(id<=displayed)return
   displayed=id
   $('heatReading').textContent=p[2]?(p[0]+p[1]/255-60).toFixed(1)+' °C':'— °C'
  })
  renderer.clippingPlanes=[]
  uniforms.pixel.value.set(renderer.getPixelRatio()/size.x,renderer.getPixelRatio()/size.y)
  quad.render(renderer)
 }
 return {material,update,render,settle}
}
