import * as T from 'three'
import {footprints} from './rooms.js'

// Only floor faces sample this plan. Vertical surfaces retain their own finish.
export function roomMap(){
 const size=512,data=new Uint8Array(size*size)
 const point=new T.Vector3()
 const tones={'Living room':2,Kitchen:4,Hall:0,Bedroom:3,'Master bedroom':1,
  Bath:4,WC:1,'Boiler room':2,Storage:3,Balcony:0}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  point.set((x+.5)*12/size-1,0,1-(y+.5)*12/size)
  for(const room of footprints.values()){
   if(room.contains(point)){data[y*size+x]=tones[room.name]*51;break}
  }
 }
 const map=new T.DataTexture(data,size,size,T.RedFormat)
 map.needsUpdate=true
 return map
}

// Group material batches by the object they belong to. A chair and its legs
// should leave the drawing together, even though their meshes differ in size.
export function classify(parts){
 const boxes=new Map()
 const records=parts.map(mesh=>{
  const {item,layer}=mesh.userData
  const key=item||layer
  if(!boxes.has(key))boxes.set(key,new T.Box3())
  const geo=mesh.geometry
  if(!geo.boundingBox)geo.computeBoundingBox()
  boxes.get(key).union(geo.boundingBox.clone().translate(mesh.position))
  return {mesh,key}
 })
 for(const entry of records){
  const {mesh,key}=entry
  const {layer,ids,door,group,handle,floorPart}=mesh.userData
  const span=boxes.get(key).getSize(new T.Vector3()).length()
  const shell=ids.includes('Walls | unified shell')
  let until=24+Math.min(49,span*15)
  if(layer==='architecture'){
   if(shell||group==='roof'||floorPart)until=101
   else if(ids.includes('Gallery | post'))until=20
   else if(handle)until=10
   else if(door)until=68
   else if(group==='wall')until=mesh.userData.frame?67:59
   else until=28
  }else if(layer==='lighting'||layer.endsWith('Accessories')||layer==='joints')until=16
  else if(/radiator|gallery wall|record|fittings|backsplash|cushion|hob|boiler/i.test(key))until=21
  else if(/rug/i.test(key))until=42
  else if(/plant|stool|coffee table|book rack/i.test(key))until=34
  else if(/sofa|Forti bed|PAX wardrobe|kitchen units|appliance tower/i.test(key))until=76+Math.min(7,span)
  else if(/upper cabinets|extractor/i.test(key))until=45
  else if(span<1.2)until=8+span*14
  mesh.userData.detailLimit=until
  mesh.userData.lineLimit=shell?94:floorPart?19:Math.min(49,until*.76)
 }
}
