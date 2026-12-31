import {Float32BufferAttribute,Texture,ImageLoader,SRGBColorSpace} from 'three'

import prints from './prints.json' with {type:'json'}
export {prints}
export function mountPrint(mesh,lit,redraw){
 const id=mesh.userData.ids[0]
 if(!id.startsWith('Picture | '))return
 const name=prints[id.slice(10)]
 if(!name)return
 const g=mesh.geometry,pos=g.attributes.position
 g.computeBoundingBox()
 const {min,max}=g.boundingBox
 const uv=[]
 for(let i=0;i<pos.count;i++){
  uv.push((pos.getZ(i)-min.z)/(max.z-min.z),(pos.getY(i)-min.y)/(max.y-min.y))
 }
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 lit.defines={...lit.defines,PRINT:1}
 const map=lit.map=new Texture()
 map.colorSpace=SRGBColorSpace
 map.anisotropy=4
 return ()=>new ImageLoader().load('./prints/'+name+'.jpg',image=>{
  map.image=image
  map.needsUpdate=true
  const ratio=(max.z-min.z)/(max.y-min.y)*map.image.height/map.image.width
  map.center.set(.5,.5)
  map.repeat.set(Math.max(1,ratio),Math.max(1,1/ratio))
  redraw()
 })
}
