import * as T from 'three'
import {surface} from './linework.js'

// Eight stretcher courses per repeat. Mipmaps fade the mortar at street scale.
function brickwork(){
 const canvas=document.createElement('canvas')
 canvas.width=512
 canvas.height=160
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#aeaeae'
 ctx.fillRect(0,0,512,160)
 for(let row=0;row<8;row++){
  for(let i=-1;i<8;i++){
   const v=row===0&&i===0?255:232+((row*17+i*13+52)%24)
   ctx.fillStyle='rgb('+v+','+v+','+v+')'
   ctx.fillRect(i*64+(row%2)*32,row*20,62,18)
  }
 }
 const map=new T.CanvasTexture(canvas)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 return map
}

// The surrounding storeys are solid blocks. Their horizontal end faces
// coincide with the apartment finishes, including the balcony returns.
// Drop only the contacting triangles before generating outlines and shadows.
export function streetIndices(id,positions,indices){
 if(!['Brick','Concrete','Zinc'].includes(id))return indices
 const kept=[]
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
  const y=positions[a+1]
  if((y===0||y===2.43)&&positions[b+1]===y&&positions[c+1]===y){
   const left=Math.min(positions[a],positions[b],positions[c])
   const right=Math.max(positions[a],positions[b],positions[c])
   // Brick blocks span the whole building. Keep individual masonry details.
   if(id==='Brick'?left<0&&right>10.19:left>=0&&right<=10.19)continue
  }
  kept.push(indices[i],indices[i+1],indices[i+2])
 }
 return kept
}

export async function streetMeshes(ink){
 const response=await fetch('./outside.json')
 if(!response.ok)throw Error('Street geometry unavailable')
 const data=await response.json()
 return Object.entries(data).map(([id,{positions,indices,tint}])=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(streetIndices(id,positions,indices))
  const colors=new Float32Array(positions.length)
  for(let i=0;i<colors.length;i+=3)colors.set(tint,i)
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  const mat=surface()
  if(id==='Brick')applyBrickwork(geo,mat)
  const mesh=new T.Mesh(geo,mat)
  mesh.userData={ids:['Street | '+id],layer:'architecture',street:id}
  if(!['Bark','Leaves','Tips','Brick'].includes(id))ink.outline(mesh)
  return mesh
 })
}

// Non-masonry faces sample the white centre of the first brick.
export function applyBrickwork(geo,mat,wallColors=null){
 const pos=geo.attributes.position, uv=[], plaster=[]
 for(let i=0;i<pos.count;i++){
  // The shell batch also includes white balcony panels and window trim.
  if(wallColors&&wallColors[i*3]<2*wallColors[i*3+1]){
   plaster.push(i)
   uv.push(31/512,9/160)
  }
  else uv.push((pos.getX(i)-pos.getZ(i))/1.72,pos.getY(i)/.52)
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 // CanvasTexture flips Y. The white patch at the top left gives an exact
 // paper match, while the opposite sample retains the original grey wash.
 if(plaster.length){
  let tinted=true
  geo.userData.tintWalls=enabled=>{
   if(tinted===enabled)return
   tinted=enabled
   for(const i of plaster)geo.attributes.uv.setY(i,enabled?9/160:1-9/160)
   geo.attributes.uv.needsUpdate=true
  }
 }
 mat.map=brickwork()
}
