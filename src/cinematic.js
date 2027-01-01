import {FramebufferTexture,RGBFormat,LinearFilter,ShaderMaterial,Vector2} from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

export const cinematicFields=['rgbShift','lensGlow','vignette','filmWarmth','filmGrain']

// Work in the final display colours. The HUD and exported annotations are
// separate layers and stay crisp. Padded export tiles use full-image UVs.
export function cinematicPass(renderer,get){
 const u={
  frame:{value:null},size:{value:new Vector2()},origin:{value:new Vector2()},extent:{value:new Vector2()},
  ...Object.fromEntries(cinematicFields.map(id=>[id,{value:0}]))
 }
 const quad=new FullScreenQuad(new ShaderMaterial({
  uniforms:u,depthTest:false,depthWrite:false,
  vertexShader:`void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader:`
   uniform sampler2D frame;
   uniform vec2 size,origin,extent;
   uniform float rgbShift,lensGlow,vignette,filmWarmth,filmGrain;
   void main(){
    vec2 uv=gl_FragCoord.xy/size;
    vec2 p=2.*(gl_FragCoord.xy+origin)/extent-1.;
    float radius=dot(p,p);
    float scale=min(extent.x,extent.y);
    vec3 color=texture2D(frame,uv).rgb;
    if(rgbShift>0.){
     vec2 delta=p*(.0015+.003*radius)*scale*rgbShift/size;
     color.r=texture2D(frame,uv+delta).r;
     color.b=texture2D(frame,uv-delta).b;
    }
    if(lensGlow>0.){
     vec3 halo=vec3(0.);
     for(int i=0;i<16;i++){
      float a=float(i)*2.39996;
      vec2 offset=vec2(cos(a),sin(a))*(.001+.00085*float(i))*scale/size;
      vec3 tap=texture2D(frame,uv+offset).rgb;
      halo+=tap*smoothstep(.56,1.,max(tap.r,max(tap.g,tap.b)));
     }
     color+=(1.-color)*halo*(lensGlow/16.);
    }
    color+=filmWarmth*vec3(.43,.055,-.54)*color*(1.-color);
    color*=1.-.72*vignette*smoothstep(.16,1.95,radius);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy+origin,vec2(.06711056,.00583715))));
    color+=(grain-.5)*filmGrain*.14;
    gl_FragColor=vec4(color,1.);
   }`
 }))
 return tile=>{
  for(const id of cinematicFields)u[id].value=Number(get(id))/100
  if(!cinematicFields.some(id=>u[id].value)){
   u.frame.value?.dispose()
   u.frame.value=null
   return
  }
  const size=renderer.getDrawingBufferSize(u.size.value)
  if(tile){
   u.origin.value.copy(tile)
   u.extent.value.setScalar(8192)
  }else{
   u.origin.value.set(0,0)
   u.extent.value.copy(size)
  }
  let tex=u.frame.value
  if(tex?.image.width!==size.x||tex.image.height!==size.y){
   tex?.dispose()
   tex=u.frame.value=new FramebufferTexture(size.x,size.y)
   // The viewer uses an opaque WebGL drawing buffer. Match its RGB format.
   tex.format=RGBFormat
   tex.internalFormat='RGB8'
   tex.minFilter=tex.magFilter=LinearFilter
  }
  renderer.copyFramebufferToTexture(tex)
  quad.render(renderer)
 }
}
