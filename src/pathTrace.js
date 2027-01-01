import {WebGLPathTracer,GradientEquirectTexture,DenoiseMaterial} from 'three-gpu-pathtracer'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {buildScene} from './pathScene.js'

export function createTracer(renderer){
 const pt=new WebGLPathTracer(renderer)
 const output=new FullScreenQuad(new DenoiseMaterial({sigma:2,threshold:.12}))
 pt.renderDelay=0
 pt.renderToCanvas=false
 pt.textureSize.set(256,256)
 pt.tiles.set(2,2)
 pt.filterGlossyFactor=.5
 function present(){
  output.material.map=pt.target.texture
  output.render(renderer)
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
