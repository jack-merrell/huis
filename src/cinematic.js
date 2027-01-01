import {FramebufferTexture,WebGLRenderTarget,RGBFormat,LinearFilter,ShaderMaterial,Vector2} from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

export const cinematicFields=['focusBlur','rgbShift','lensGlow','vignette','filmWarmth','filmGrain']

// Work in the final display colours. The HUD and exported annotations are
// separate layers and stay crisp. Padded export tiles use full-image UVs.
export function cinematicPass(renderer,get,depthView){
 let blur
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
  if(u.focusBlur.value){
   blur??=miniature(renderer)
   const radius=Math.min(36,Math.min(u.extent.value.x,u.extent.value.y)*.026)*u.focusBlur.value
   u.frame.value=blur(tex,size,radius,depthView())
  }
  try{quad.render(renderer)}finally{u.frame.value=tex}
 }
}

// Tilt the plane towards the floor in camera space so overhead shots still
// have a strip of sharp detail. The focus point itself stays on that plane.
function miniature(renderer){
 const uniforms={
  image:{value:null},depths:{value:null},inverseProjection:{value:null},
  focus:{value:null},stepUV:{value:new Vector2()},radius:{value:0}
 }
 const quad=new FullScreenQuad(new ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   uniform sampler2D image,depths;
   uniform mat4 inverseProjection;
   uniform vec3 focus;
   uniform vec2 stepUV;
   uniform float radius;
   varying vec2 coord;
   void main(){
    float depth=texture2D(depths,coord).r;
    vec4 view=inverseProjection*vec4(coord*2.-1.,depth*2.-1.,1.);
    vec3 delta=view.xyz/view.w-focus;
    float distanceFromPlane=abs(delta.z-.48*delta.y);
    float width=clamp(-focus.z*.14,.65,4.5);
    float blur=radius*smoothstep(.03,1.,distanceFromPlane/width);
    vec3 color=texture2D(image,coord).rgb;
    if(blur>.25){
     float weight=1.;
     for(int i=1;i<=12;i++){
      float t=float(i)/12.;
      vec2 offset=stepUV*blur*t;
      float w=exp(-2.6*t*t);
      color+=w*(texture2D(image,coord+offset).rgb+texture2D(image,coord-offset).rgb);
      weight+=2.*w;
     }
     color/=weight;
    }
    gl_FragColor=vec4(color,1.);
   }`
 }))
 const options={depthBuffer:false}
 const horizontal=new WebGLRenderTarget(1,1,options)
 const vertical=new WebGLRenderTarget(1,1,options)
 return (frame,size,radius,{camera,depths,focus})=>{
  uniforms.depths.value=depths
  uniforms.inverseProjection.value=camera.projectionMatrixInverse
  uniforms.focus.value=focus
  uniforms.radius.value=radius
  horizontal.setSize(size.x,size.y)
  vertical.setSize(size.x,size.y)
  try{
   uniforms.image.value=frame
   uniforms.stepUV.value.set(1/size.x,0)
   renderer.setRenderTarget(horizontal)
   quad.render(renderer)
   uniforms.image.value=horizontal.texture
   uniforms.stepUV.value.set(0,1/size.y)
   renderer.setRenderTarget(vertical)
   quad.render(renderer)
   return vertical.texture
  }finally{renderer.setRenderTarget(null)}
 }
}
