import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Reuse the apartment buffers without drawing ink, glass, labels or the grid
// into the depth field. Sample at CSS resolution to keep retina costs bounded.
export function createOcclusion(renderer,plane){
 const depthScene=new T.Scene()
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const solid=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const wall=solid.clone()
 wall.clippingPlanes=[plane]
 const surfaces=new Map()
 const uniforms={
  depths:{value:target.depthTexture},size:{value:new T.Vector2()},
  inverseProjection:{value:new T.Matrix4()},strength:{value:0},
  ink:{value:new T.Color()},ratio:{value:1},dots:{value:true}
 }
 const quad=new FullScreenQuad(new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,
  vertexShader:`
   varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
   uniform sampler2D depths;
   uniform mat4 inverseProjection;
   uniform vec2 size;
   uniform float strength,ratio;
   uniform bool dots;
   uniform vec3 ink;
   varying vec2 coord;
   vec3 pointAt(vec2 uv){
    vec4 p=inverseProjection*vec4(uv*2.-1.,texture2D(depths,uv).r*2.-1.,1.);
    return p.xyz/p.w;
   }
   // Pick the adjacent pixel on the same surface at depth discontinuities.
   vec3 slope(vec2 uv,vec2 stepUV,vec3 p){
    vec3 a=pointAt(uv+stepUV)-p,b=p-pointAt(uv-stepUV);
    return abs(a.z)<abs(b.z)?a:b;
   }
   void main(){
    vec2 uv=(floor(coord*size)+.5)/size;
    if(texture2D(depths,uv).r>=1.)discard;
    vec3 p=pointAt(uv);
    vec3 dx=slope(uv,vec2(1.,0.)/size,p);
    vec3 dy=slope(uv,vec2(0.,1.)/size,p);
    vec3 n=normalize(cross(dx,dy));
    float reach=clamp(.38/max(length(dy.xy),.0001),2.,96.);
    float sum=0.;
    vec2 dir=vec2(.8,.6);
    for(int i=0;i<20;i++){
     float t=(float(i)+.5)/20.;
     vec2 q=uv+round(dir*(1.+reach*t*t))/size;
     vec3 v=pointAt(q)-p;
     float d=max(length(v),.0001);
     sum+=max(0.,dot(n,v)/d-.08)*(1.-smoothstep(.02,.38,d));
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    float alpha=min(.55,sum*.14*strength);
    if(dots){
     float pitch=2.*max(2.,round(2.*ratio));
     vec2 s=mod(gl_FragCoord.xy+vec2(.5*pitch,0.),pitch);
     float dist=min(length(s-.5*pitch),length(min(s,pitch-s)));
     float r=pitch*sqrt(alpha/6.2831853);
     alpha=(1.-smoothstep(r-.55,r+.55,dist))*smoothstep(0.,.55,r);
    }
    gl_FragColor=vec4(ink,alpha);
    #include <colorspace_fragment>
   }
  `
 }))
 function depth(parts,camera){
  for(const proxy of surfaces.values())proxy.visible=false
  for(const mesh of parts){
   if(mesh.material.transparent)continue
   if(!surfaces.has(mesh)){
    const proxy=new T.Mesh(mesh.geometry,mesh.userData.group==='wall'?wall:solid)
    proxy.matrixAutoUpdate=false
    surfaces.set(mesh,proxy)
    depthScene.add(proxy)
   }
   const proxy=surfaces.get(mesh)
   proxy.geometry=mesh.geometry
   proxy.visible=mesh.visible
   proxy.matrix.copy(mesh.matrixWorld)
  }
  const size=renderer.getSize(uniforms.size.value)
  target.setSize(size.x,size.y)
  uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse)
  try{
   renderer.setRenderTarget(target)
   renderer.render(depthScene,camera)
   return target.depthTexture
  }finally{renderer.setRenderTarget(null)}
 }
 function shade(parts,camera,strength,dots,color){
  if(!strength)return
  const texture=depth(parts,camera)
  uniforms.strength.value=strength
  uniforms.dots.value=dots
  uniforms.ink.value.set(color)
  uniforms.ratio.value=renderer.getPixelRatio()
  const clear=renderer.autoClear
  try{
   renderer.autoClear=false
   quad.render(renderer)
   return texture
  }finally{
   renderer.setRenderTarget(null)
   renderer.autoClear=clear
  }
 }
 return {shade,depth}
}
