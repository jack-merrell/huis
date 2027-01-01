import {createRoomFields} from './roomFields.js'
import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

const $=id=>document.getElementById(id)
// Display-space pigments ordered from deep shadow to light plaster.
const palettes={
 coast:['263954','287883','ce835b','7ba7ba','a4c7b8'],
 orchard:['424635','878d38','cf6142','e4ac57','9eb785'],
 clay:['512f42','b35040','628587','dc9169','e8c19c'],
 dusk:['342d63','7251a1','da687a','9695cd','e9a7ac'],
 garden:['324759','39886f','c35b89','9f92cf','e7ba70'],
 lagoon:['133964','2277a4','ed8763','54bab3','95cbe1']
}
const fragmentShader=`
varying vec2 vUv;
vec2 coord;
uniform float abstraction;
uniform sampler2D fields,source,depths;
uniform mat4 clipToWorld;
uniform vec2 pixel,paperOffset;
uniform vec3 pigments[5];
uniform vec3 paper,ink1,ink2,ink3,line;
uniform bool thirdInk;
uniform float planWeight;
uniform float grain,registerPx,wash,bleed,textureAmount,softness,licence,mottle,speckle,wobble;

float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 sampleAt(vec2 offset){return sRGBTransferOETF(texture2D(source,coord+offset*pixel)).rgb;}
float value(vec3 c){return dot(c,vec3(.213,.715,.072));}
float density(vec3 c){return clamp(1.-value(c)/max(.1,value(paper)),0.,1.);}
float plate(float d){return floor(clamp(d,0.,1.)*6.+.5)/6.;}
vec3 printInk(float tooth){
 vec3 a=sampleAt(vec2(0)),b=sampleAt(vec2(1.,-.45)*registerPx);
 float navy=plate(density(a)*.96+(a.b-a.r)*.8);
 float coral=plate(density(b)*.44+(b.r-b.b)*1.25);
 // Each plate absorbs light from the paper and any ink beneath it.
 vec3 c=paper*mix(vec3(1),ink1,navy)*mix(vec3(1),ink2,coral);
 if(thirdInk){
  vec3 d=sampleAt(vec2(-.45,.8)*registerPx);
  c*=mix(vec3(1),ink3,plate(.34*density(d)+1.45*(d.g-d.b)));
 }
 return c+tooth*grain*(.07+.32*max(navy,coral));
}
vec3 colourWash(vec3 paint,float mask,float stroke,out float pigment){
 pigment=smoothstep(.01,.22,length(paint-paper));

 float lightness=value(paint);
 vec3 tint=mix(pigments[0],pigments[1],smoothstep(.1,.52,lightness));
 tint=mix(tint,pigments[2],smoothstep(.04,.24,paint.r-paint.b));
 tint=mix(tint,pigments[4],smoothstep(.68,.94,lightness)*.78);
 // Even white objects take pigment. Retain the material mix on darker surfaces.
 if(mask<.9){
  tint=mix(mix(pigments[3],pigments[4],.4),tint,pigment);
  pigment=1.;
 }
 if(mask<.7){
  tint=mix(pigments[3],pigments[4],smoothstep(.2,.45,mask));
  tint=mix(tint,pigments[2],smoothstep(.03,.32,paint.r-paint.b)*.65);
 }
 // Deepen pale furniture against light floors as the camera faces down.
 float furniture=1.-smoothstep(.01,.035,abs(mask-.72));
 float accent=planWeight*furniture*smoothstep(.58,.9,lightness)*(1.-stroke);
 tint=mix(tint,pigments[1],.75*accent);
 return mix(paint,tint,licence*pigment*(1.-stroke)*.92)*(1.-.13*accent);
}
vec3 water(vec2 p,float tooth){
 vec2 fibre=vec2(noise(p/5.),noise(p/5.+37.))-.5;
 vec2 shift=vec2(0);
 if(wobble>0.)shift+=wobble*5.*(vec2(noise(p/12.+51.),noise(p/14.-13.))-.5);
 vec4 centreSample=texture2D(source,coord+shift*pixel);
 vec3 base=sRGBTransferOETF(centreSample).rgb;
 float mask=centreSample.a;
 vec3 run=vec3(0);
 float wet=0.;
 float reach=bleed*(1.55+.85*fibre.x+.6*fibre.y);
 vec3 spread=vec3(0),soft=vec3(0);
 for(int i=0;i<8;i++){
  float theta=float(i)*2.4+fibre.x*2.;
  vec2 dir=vec2(cos(theta),sin(theta));
  float radius=.22+float(i)*.12;
  vec4 tap=texture2D(source,coord+(shift+dir*reach*radius)*pixel);
  vec3 colour=sRGBTransferOETF(tap).rgb;
  spread+=colour;
  // Pale plaster can match the paper before the palette is applied.
  float boundary=max(smoothstep(.015,.22,distance(colour,base)),smoothstep(.04,.12,abs(mask-tap.a)));
  float weight=(1.-.65*radius)*smoothstep(.06,.3,distance(colour,line))*boundary*step(tap.a,.9);
  float load;
  vec3 incoming=colourWash(colour,tap.a,0.,load);
  run+=weight*incoming;
  wet+=weight;
  soft+=sampleAt(shift+dir*softness*1.35);
 }
 spread*=.125;
 soft*=.125;
 float edge=length(base-spread);
 float stroke=1.-smoothstep(.01,.19,distance(base,line));
 vec3 paint=mix(base,soft,softness*stroke*(.7+fibre.x*.4));
 float pigment;
 paint=colourWash(paint,mask,stroke,pigment);
 // Wick neighbouring colour across the stationary ink, excluding ink itself.
 float amount=(1.-exp(-wet))*(.56+.38*fibre.y)*(1.-stroke);
 // Let pigment travel further into bare paper than into another painted object.
 amount*=mask>.95?1.18:.68;
 paint=mix(paint,run/max(wet,.001),amount);
 float pool=max(0.,value(spread)-value(base));
 float depth=wash*(.95+.27*(noise(p/18.)-.5)+.22*fibre.x+.28*pool);

 if(mottle>0.)depth*=1.+mottle*(1.3*(noise(p/38.)-.5)+.6*(noise(p/9.)-.5));
 if(speckle>0.){
  vec2 cell=p/4.;
  float seed=hash(floor(cell));
  vec2 centre=.26+.48*vec2(hash(floor(cell)+12.),hash(floor(cell)-21.));
  float dotSize=.06+.18*hash(floor(cell)+31.);
  float spot=1.-smoothstep(dotSize*.5,dotSize,length(fract(cell)-centre));
  paint*=1.-.55*spot*step(seed,.32*speckle)*pigment;
 }
 vec3 c=mix(paper,paint,clamp(depth+stroke*.2,0.,1.));
 return c*(1.-.09*edge*wash)+tooth*textureAmount*.16;
}

uniform float scribble,waxWobble,waxBrightness,waxPaper,mess;

// Pick a small box of wax colours, including for neutral plaster and linen.
vec3 waxColour(vec3 c,float mask){
 float light=value(c);
 vec3 wax=light<.29?vec3(.22,.19,.64):light<.56?vec3(.04,.62,.48):
          light<.79?vec3(.97,.24,.31):vec3(.18,.65,.95);
 if(c.r-c.b>.11)wax=light>.61?vec3(1.,.72,.04):vec3(.99,.31,.05);
 if(mask<.68)wax=mask<.3?vec3(.21,.76,.98):mask<.5?vec3(1.,.51,.64):vec3(1.,.81,.18);
 vec3 bright=mix(vec3(light),c,1.7);
 return clamp(mix(wax,bright,.24)*(.54+.63*waxBrightness),0.,1.);
}

float outline(vec2 offset){
 vec4 s=texture2D(source,coord+offset*pixel);
 return smoothstep(.91,.99,s.a)*(1.-smoothstep(.001,.08,value(s.rgb)));
}

vec3 waxDrawing(vec2 p,float tooth,float z){
 float loose=.22+.98*mess;
 vec2 drift=vec2(noise(p/14.),noise(p/12.+41.))-.5;
 vec2 pen=waxWobble*loose*(4.4*drift+.4*tooth);
 // Stroke across the contour independently of the outline.
 vec2 slip=scribble*loose*(drift*8.+vec2(1.,-.6)*sin(p.y*.82+noise(p/8.)*4.));
 vec4 tap=texture2D(source,coord+slip*pixel);
 vec3 colour=sRGBTransferOETF(tap).rgb;
 float angle=floor(value(colour)*6.)*1.17+tap.a;
 vec2 dir=vec2(cos(angle),sin(angle));
 vec2 q=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
 float bend=sin(q.x*.094+noise(q/21.)*3.)*loose+drift.x*1.8;
 float row=(q.y+(bend+loose*5.*(noise(q/28.)-.5))*scribble)/4.6;
 float gap=smoothstep(.24,.49,abs(fract(row)-.5));
 float pressure=noise(vec2(q.x/25.,row*3.));
 float wax=.94-scribble*(.19+.57*loose)*gap+.34*(pressure-.5)+tooth*(.16+.42*waxPaper);
 wax*=smoothstep(.02,.38,wax);
 // Keep the unshifted grid visible on bare paper.
 vec3 sheet=(z==1.?sampleAt(vec2(0)):paper)+tooth*waxPaper*.13;
 vec3 fill=mix(sheet,waxColour(colour,tap.a),clamp(wax,0.,1.));
 vec3 result=mix(fill,sheet,smoothstep(.87,.99,tap.a));
 // Broken, heavy outlines with occasional overlapping second passes.
 float stroke=outline(pen);
 for(int i=0;i<5;i++){
  float a=float(i)*1.25664;
  stroke=max(stroke,.83*outline(pen+vec2(cos(a),sin(a))*(.36+.44*loose)));
 }
 float twice=smoothstep(.38,.74,noise(p/23.+13.))*loose;
 stroke=max(stroke,twice*outline(-pen+vec2(1.7,.8)*loose));
 return mix(result,vec3(.11,.085,.23),clamp(stroke*(.84+.3*(pressure-.5)+tooth*.29),0.,1.));
}


uniform float graphite,hatching,smudge,pencilWobble,pencilPaper;
uniform float cardColour,foldInk,cardSoft;

// Fade fine strokes into a tone when they fall below pixel resolution.
float hatch(float t){
 float width=fwidth(t);
 float stroke=1.-smoothstep(.025,.13+.3*width,abs(fract(t)-.5));
 return mix(stroke,.16,smoothstep(.18,.75,width));
}
vec3 sketch(vec2 p,float tooth){
 vec2 drift=vec2(noise(p/12.),noise(p/9.+17.))-.5;
 vec2 shift=pencilWobble*(2.4*drift+.38*tooth);
 float base=value(sampleAt(shift));
 float pressure=noise(p/7.+6.);
 float nearInk=0.,rub=0.,contrast=0.;
 for(int i=0;i<8;i++){
  float a=float(i)*2.4;
  vec2 dir=vec2(cos(a),sin(a));
  float v=value(sampleAt(shift+dir*(.28+.65*pressure)));
  nearInk+=1.-smoothstep(.02,.32,v);
  contrast=max(contrast,abs(v-base));
  rub+=1.-value(sampleAt(shift+dir*vec2(1.35,.72)*smudge*(1.+float(i)*.55)));
 }
 nearInk*=.125;
 rub*=.125;
 float tone=1.-base;
 float lineWeight=1.-smoothstep(.04,.34,base);
 float contact=nearInk*(.46+pressure)+contrast*.15;
 float freq=.095+.29*hatching;
 vec2 q=p+drift*2.+tooth*.35;
 float marks=hatch(dot(q,vec2(.79,.61))*freq)*smoothstep(.06,.45,tone)
            +hatch(dot(q,vec2(-.55,.84))*freq*.88)*smoothstep(.35,.68,tone);
 float lead=.37*tone+.52*lineWeight+contact+.62*marks*sqrt(hatching);
 lead+=smudge*(rub*.46-tone*.18);
 lead*=.86+.28*pressure+tooth*.23;
 return vec3(.975+tooth*pencilPaper*.16-clamp(lead*graphite*1.38,0.,.95));
}

vec3 papercraft(vec2 p,float tooth){
 vec2 cut=.44*(vec2(noise(p/5.),noise(p/6.+7.))-.5)+.12*tooth;
 vec4 tap=texture2D(source,coord+cut*pixel);
 vec3 stock=sRGBTransferOETF(tap).rgb;
 float shade=0.,score=0.;
 vec3 surround=vec3(0);
 for(int i=0;i<8;i++){
  float a=float(i)*2.4;
  vec2 dir=vec2(cos(a),sin(a));
  vec4 s=texture2D(source,coord+pixel*(cut+dir*(.4+cardSoft*(.7+.67*float(i)))));
  shade+=1.-smoothstep(.3,.71,s.a);
  vec3 neighbour=sampleAt(cut+dir*.82);
  surround+=neighbour;
  score+=smoothstep(.06,.38,value(stock)-value(neighbour));
 }
 float lineMask=1.-smoothstep(.015,.18,value(stock));
 vec3 c=mix(stock,surround*.125,lineMask);
 c=mix(vec3(value(c)),c,cardColour);
 float shadow=mix(1.-smoothstep(.3,.71,tap.a),shade*.125,cardSoft);
 float crease=clamp(lineMask+.085*score,0.,1.);
 return mix(c,vec3(.105,.085,.07),crease*foldInk)*(1.-.21*shadow-.014*score)+tooth*.026;
}
// Merge the drawing into the measured shell. Average pigment, not room IDs.
vec3 field(vec2 uv){
 vec3 cell=texture2D(fields,uv).rgb;
 float coverage=cell.r;
 int i=int(clamp(round(cell.g*5./max(.01,coverage)),0.,4.));
 float tone=float(i)*.2;
 vec3 c=i==0?pigments[0]:i==1?pigments[1]:i==2?pigments[2]:i==3?pigments[3]:pigments[4];
 if(crayon)c=waxColour(vec3(.12+tone),.8);
 if(card){
  vec3 stock=vec3(.78,.68,.56)+.19*cos(vec3(0.,2.,4.)+tone*8.);
  c=mix(vec3(value(stock)),stock,cardColour);
 }
 if(riso)c=mix(ink1,ink2,tone*1.25);
 if(pencil)c=vec3(1.-graphite*(.74-tone*.65));
 vec3 sheet=pencil?vec3(.975):paper;
 c=mix(c,sheet,.24+cell.b*.33);
 return mix(sheet,c,coverage);
}
vec3 masses(vec2 coord,float a,vec2 pos){
 float grainValue=hash(floor(pos*1.7))-.5+.5*(noise(pos/4.)-.5);
 vec2 radius=pixel*(.65+2.8*a);
 vec3 c=field(coord)*.36;
 c+=.16*(field(coord+radius)+field(coord-radius)+field(coord+vec2(radius.x,-radius.y))+field(coord+vec2(-radius.x,radius.y)));
 // Retain broad marks in each medium without reintroducing object edges.
 if(crayon)c+=scribble*.065*sin(pos.x*.65+pos.y*.95+noise(pos/14.)*5.)*(1.-value(c));
 if(pencil)c-=.16*hatching*(1.-value(c))*sin(dot(pos,vec2(1.2,.92)));
 if(riso)c.r=field(coord+pixel*registerPx).r;
 float textureWeight=pencil?pencilPaper:crayon?waxPaper:riso?grain:card?.18:textureAmount;
 return c+grainValue*.17*textureWeight;
}
void main(){
 coord=vUv;
 float a=abstraction;
 vec2 sheetPos=vUv/pixel+paperOffset;
 vec2 n=vec2(0.);
 if(a>0.){
  // Continuous paper coordinates keep the warp aligned across export tiles.
  vec2 q=sheetPos/(14.+42.*a);
  n=vec2(noise(q),noise(q+72.))-.5;
  n+=.32*(vec2(noise(q*3.4),noise(q*3.4+19.))-.5);
  coord+=pixel*n*a*(5.+22.*a);
 }
 if(a>=1.){
  gl_FragColor=vec4(masses(coord,a,sheetPos),1.);
  return;
 }
 // Reconstruct the visible surface from the existing print pass. Project all
 // three axes at equal scale so vertical walls carry the same marks as floors.
 float z=texture2D(depths,coord).r;
 vec4 w=clipToWorld*vec4(vec3(coord,z)*2.-1.,1.);
 vec3 world=w.xyz/w.w;
 vec2 p=z==1.?vUv/pixel+paperOffset:72.*vec2(world.x-.5*(world.y+world.z),.8660254*(world.z-world.y));
 // Filter fine grain as it recedes to avoid sparkling during camera motion.
 float footprint=length(fwidth(p));
 float tooth=(noise(p*3.)-.5)*(1.-smoothstep(.35,1.5,footprint))
            +(noise(p*1.3)-.5)*(1.-smoothstep(1.,3.,footprint))
            +.55*(noise(p/4.)-.5);
 vec3 result=crayon?waxDrawing(p,tooth,z):pencil?sketch(p,tooth):card?papercraft(p,tooth):riso?printInk(tooth):water(p,tooth);
 if(a>0.){
  float steps=mix(26.,4.,sqrt(a));
  result=mix(result,floor(result*steps+.5)/steps,a);
  float dissolve=smoothstep(.03,1.,a+.32*n.x*a*(1.-a));
  result=mix(result,masses(coord,a,sheetPos),dissolve);
 }
 gl_FragColor=vec4(result,1.);
}
`

// Sample the finished flat drawing so clipping, stencils and linework stay intact.
// Use an sRGB attachment to retain detail in dark inks.
const drawingFields=['scribble','waxWobble','waxBrightness','waxPaper','graphite','hatching','smudge','pencilWobble','pencilPaper','cardColour','foldInk','cardSoft']
export function createPrintPass(renderer,parts){
 let fields
 const pigments=Array.from({length:5},()=>new T.Color())
 const uniforms={fields:{value:null},abstraction:{value:0},pigments:{value:pigments},source:{value:null},pixel:{value:new T.Vector2()}}
 const size=new T.Vector2()
 for(const key of ['paper','line','ink1','ink2','ink3'])uniforms[key]={value:new T.Color()}
 for(const key of [...drawingFields,'mess','thirdInk','registerPx','grain','wash','bleed','textureAmount','softness','mottle','speckle','wobble','licence'])uniforms[key]={value:0}
 // Compile only the active medium's marks and reuse its program on return.
 const materials=new Map()
 const quad=new FullScreenQuad()
 function material(style){
  if(!materials.has(style))materials.set(style,new T.ShaderMaterial({
  defines:Object.fromEntries(['crayon','card','pencil','riso'].map(key=>[key,String(key===style)])),
  uniforms,depthTest:false,depthWrite:false,fragmentShader,
  vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
 }))
  return materials.get(style)
 }
 const depthTexture=new T.DepthTexture(1,1,T.UnsignedInt248Type)
 depthTexture.format=T.DepthStencilFormat
 const target=new T.WebGLRenderTarget(1,1,{stencilBuffer:true,depthTexture})
 uniforms.depths={value:depthTexture}
 uniforms.clipToWorld={value:new T.Matrix4()}
 target.texture.colorSpace=T.SRGBColorSpace
 uniforms.source.value=target.texture
 uniforms.planWeight={value:0}
 uniforms.paperOffset={value:new T.Vector2()}
 return (scene,camera,highlight,origin)=>{
  const style=$('lightStyle').value
  quad.material=material(style)
  uniforms.abstraction.value=+$(style+'Abstraction').value/100
  uniforms.paperOffset.value.set(origin?.x||0,origin?.y||0).divideScalar(renderer.getPixelRatio())
  renderer.getDrawingBufferSize(size)
  try{
   if(uniforms.abstraction.value<1){
    target.setSize(size.x,size.y)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    highlight(renderer,camera)
   }else scene.updateMatrixWorld()
   if(uniforms.abstraction.value>0){
    fields??=createRoomFields(parts)
    fields.render(renderer,camera,size)
    uniforms.fields.value=fields.texture
   }
  }finally{renderer.setRenderTarget(null)}
  renderer.clippingPlanes=[]
  uniforms.planWeight.value=T.MathUtils.smoothstep(camera.matrixWorld.elements[9],.82,.99)
  uniforms.clipToWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  uniforms.pixel.value.set(renderer.getPixelRatio()/size.x,renderer.getPixelRatio()/size.y)
  for(const id of ['paper','line','ink1','ink2','ink3'])uniforms[id].value.set($(id==='line'?'ink':id).value).convertLinearToSRGB()
  uniforms.mess.value=(12-+$('waxAge').value)/9
  for(const id of drawingFields)uniforms[id].value=+$(id).value/100
  uniforms.thirdInk.value=$('thirdInk').checked
  uniforms.registerPx.value=+$('register').value
  const seed=+$('paletteSeed').value
  const preset=palettes[$('washPalette').value]
  const choices=Object.values(palettes)
  const colours=preset??choices[Math.floor(seed*choices.length)]
  pigments.forEach((c,i)=>{
   c.set('#'+colours[i]).convertLinearToSRGB()
   if(!preset)c.offsetHSL((seed*choices.length%1-.5)*.18,0,0)
  })
  uniforms.bleed.value=+$('bleed').value
  uniforms.textureAmount.value=+$('texture').value/100
  for(const id of ['grain','softness','mottle','speckle','wobble','licence','wash'])uniforms[id].value=+$(id).value/100
  quad.render(renderer)
 }
}
