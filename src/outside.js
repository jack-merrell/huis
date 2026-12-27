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
   const v=232+((row*17+i*13+52)%24)
   ctx.fillStyle='rgb('+v+','+v+','+v+')'
   ctx.fillRect(i*64+(row%2)*32,row*20,62,18)
  }
 }
 const map=new T.CanvasTexture(canvas)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 return map
}

export async function streetMeshes(ink){
 const response=await fetch('./outside.json')
 if(!response.ok)throw Error('Street geometry unavailable')
 const data=await response.json()
 return Object.entries(data).map(([id,{positions,indices,tint}])=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  const colors=new Float32Array(positions.length)
  for(let i=0;i<colors.length;i+=3)colors.set(tint,i)
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  const mat=surface()
  if(id==='Brick'){
   const uv=[]
   for(let i=0;i<positions.length;i+=3)
    uv.push((positions[i]-positions[i+2])/1.72,positions[i+1]/.52)
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   mat.map=brickwork()
  }
  const mesh=new T.Mesh(geo,mat)
  mesh.userData={ids:['Street | '+id],layer:'architecture',street:id}
  if(id!=='Bark'&&id!=='Brick')ink.outline(mesh)
  return mesh
 })
}
