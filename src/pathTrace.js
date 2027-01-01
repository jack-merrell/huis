import {ShaderMaterial} from 'three'
import {WebGLPathTracer,GradientEquirectTexture} from 'three-gpu-pathtracer'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {buildScene} from './pathScene.js'

// A bilateral filter alone treats an isolated bright path as an edge. Use
// the neighbourhood median to reject outliers before weighting taps.
function resolveMaterial(){
 return new ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{frame:{value:null},strength:{value:1}},
  vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   uniform sampler2D frame;
   uniform float strength;
   varying vec2 vUv;
   float peak(vec3 c){return max(c.r,max(c.g,c.b));}
   void main(){
    vec2 px=1./vec2(textureSize(frame,0));
    vec3 taps[9];
    vec4 top=vec4(0.);
    for(int i=0;i<9;i++){
     vec2 delta=vec2(i%3-1,i/3-1);
     vec3 c=max(texture2D(frame,vUv+delta*px).rgb,vec3(0.));
     taps[i]=c;
     if(i!=4){
      float v=peak(c);
      top=max(top,vec4(v,min(top.xyz,vec3(v))));
     }
    }
    vec3 center=taps[4];
    float limit=1.6*top.w+.014;
    vec3 base=center*min(1.,limit/max(peak(center),.0001));
    vec3 sum=vec3(0.);
    float total=0.;
    for(int i=0;i<9;i++){
     vec3 c=taps[i];
     vec3 d=sqrt(c)-sqrt(base);
     float w=exp(-dot(d,d)*12.)*(i==4?2.:1.);
     sum+=w*c;
     total+=w;
    }
    vec3 resolved=mix(base,sum/max(total,.0001),.83);
    gl_FragColor=vec4(mix(center,resolved,strength),1.);
    #include <colorspace_fragment>
   }`
 })
}

export function createTracer(renderer,finish,denoise){
 const pt=new WebGLPathTracer(renderer)
 const output=new FullScreenQuad(resolveMaterial())
 pt.renderDelay=0
 pt.renderToCanvas=false
 pt.textureSize.set(256,256)
 pt.tiles.set(2,2)
 pt.filterGlossyFactor=.5
 function present(){
  output.material.uniforms.strength.value=denoise()
  output.material.uniforms.frame.value=pt.target.texture
  output.render(renderer)
  finish()
 }
 return {
  start(source,camera,room,planes,wallPlane,bounces){
   const size=renderer.domElement
   // Bound the floating-point buffers on high-DPI devices.
   pt.renderScale=Math.min(1,Math.sqrt(900000/(size.width*size.height)))
   pt.bounces=bounces
   pt.scene.environment?.dispose()
   const model=buildScene(source,room,planes,wallPlane,new GradientEquirectTexture(128))
   pt.setScene(model,camera)
  },
  sample(){
   pt.renderSample()
   // Keep the preview until the first complete frame covers all four tiles.
   if(pt.samples>0&&Number.isInteger(pt.samples))present()
   return Math.floor(pt.samples)
  },
  present,
  dispose(){
   pt.scene.environment?.dispose()
   output.material.dispose()
   output.dispose()
   pt.dispose()
  }
 }
}
