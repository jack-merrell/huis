import {Float32BufferAttribute,TextureLoader,SRGBColorSpace} from 'three'

export const prints={
 'Upper left':'houses',
 'Lower left':'brudenell',
 'Landscape':'badhuis',
 'Portrait':'chenin',
 'Small portrait':'bingo',
 'Beside mirror':'blue',
 'Above deck':'technique'
}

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
 lit.map=new TextureLoader().load('./prints/'+name+'.jpg',map=>{
  const ratio=(max.z-min.z)/(max.y-min.y)*map.image.height/map.image.width
  map.center.set(.5,.5)
  map.repeat.set(Math.max(1,ratio),Math.max(1,1/ratio))
  redraw()
 })
 lit.map.colorSpace=SRGBColorSpace
 lit.map.anisotropy=4
}
