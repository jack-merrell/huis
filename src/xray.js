import * as T from 'three'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'

// A faint triangle mesh under stronger architectural edges. Both passes
// ignore depth, but still honour the active section and room planes.
export function createXray(clipping){
 const color=new T.Color()
 function pair(Material,options){
  return [null,clipping].map(planes=>new Material({
   ...options,clippingPlanes:planes,transparent:true,depthWrite:false,depthTest:false
  }))
 }
 const wires=pair(T.MeshBasicMaterial,{wireframe:true,opacity:.085,side:T.DoubleSide})
 const edges=pair(LineMaterial,{linewidth:.6,opacity:.5})
 return (renderer,scene,camera,cap,paper,ink)=>{
  const background=scene.background,shadows=renderer.shadowMap.enabled,cut=cap.visible
  const saved=[]
  color.set(ink)
  for(const m of [...wires,...edges])m.color.copy(color)
  try{
   scene.background=paper
   renderer.shadowMap.enabled=false
   cap.visible=false
   scene.traverseVisible(obj=>{
    const pair=obj.isLineSegments2?edges:obj.isMesh&&obj.userData.ids?wires:null
    if(!pair)return
    saved.push([obj,obj.material])
    obj.material=pair[obj.material.clippingPlanes?.length?1:0]
   })
   renderer.render(scene,camera)
  }finally{
   for(const [obj,material] of saved)obj.material=material
   scene.background=background
   renderer.shadowMap.enabled=shadows
   cap.visible=cut
  }
 }
}
