import {isClockHand} from './wallClock.js'
import {attachment} from './dollhouse.js'
import {layerItem} from './layerItems.js'
// The wall shell is a closed triangle mesh. Intersect it below the sills
// so internal doorways remain open while windows block movement.
export function wallTest(vertices){
 const segments=[]
 for(let i=0;i<vertices.length;i+=9){
  const points=[]
  for(let j=0;j<9;j+=3){
   const a=i+j,b=i+(j+3)%9
   if((vertices[a+1]<.4)===(vertices[b+1]<.4))continue
   const t=(.4-vertices[a+1])/(vertices[b+1]-vertices[a+1])
   points.push(vertices[a]+t*(vertices[b]-vertices[a]),vertices[a+2]+t*(vertices[b+2]-vertices[a+2]))
  }
  if(points.length===4)segments.push(points)
 }
 return (x,z)=>x<.14||x>10.05||z>-.14||z< -10.12||segments.some(([a,b,c,d])=>{
  const dx=c-a,dz=d-b
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
  return (x-a-t*dx)**2+(z-b-t*dz)**2<.14**2
 })
}

// Lamps on the floor and cabinet leave with the movable furnishings.
export const equipmentLamp=id=>/^(Portable PS|FADO) \| /.test(id)
export const portableLamp=id=>/^(Cogumelo|Corner|PS lamp|DEJSA) \| /.test(id)

// Retain the exporter’s object IDs and triangle ranges without duplicating geometry.
export function batches(model){
 const byKey={}
 for(const [id,{layer:sourceLayer,source,ranges}] of Object.entries(model.catalog)){
  // The kitchen floor shares its name with the cabinetry collection.
  const fitted=source==='Kitchen | Keuken'||source==='Kitchen | Aluminium angle'||
   /^K11 |^Recess side |^(Vanity|Berging) \| /.test(id)
  const tileDetail=/^(Bath \| Badkamer \| Floor joint|WC & services \| floor tile)/.test(id)
  const layer=id.startsWith('K03  ')?'breakfastBar':id.startsWith('Wine |')?'barWine':tileDetail?'joints':fitted?'equipment':sourceLayer
  const facadeSide=attachment(id,source)
  const item=layerItem(layer,source,id)
  const portable=layer==='lighting'&&portableLamp(id)
  for(const [key,start,count] of ranges){
   const groups=byKey[key]??={}
   const door=/^D0[2-8] .*\| (open leaf|glazed leaf|door glass|stile|handle stem|lever)/.test(id)?id.slice(0,3):null
   const glazing=key==='wall12'||key==='fixed12'
   const separate=id.startsWith('Dvu |')||equipmentLamp(id)||id==='HAY | Story Blue pouf'||id.startsWith('Picture | ')||id==='PS lamp | diffuser'||id==='DEJSA | Opal shade'||id==='Gallery | lettering 65B'||/^(Cogumelo \| (base|dome)|(Kitchen|Wardrobe|WC|Bathroom|Hall [1-3]) downlight \| lens|Compass 260 \| (cord|bulb|Pompeian red|canopy)|Opal bulb|GULLSUDARE \| paper( small)?|Corner \| gradient diffuser|VARMBLIXT \| orange ring)$/.test(id)
   const handle=/^(D0[1-8] |CV access ).*\| (lever|handle stem)(\.\d+)?$/.test(id)
   // Split by exploded level before merging surfaces that share a material.
   const floorPart=key==='floor'||tileDetail||layer==='architecture'&&key.startsWith('fixed')&&
    /^(Structural slab|Kitchen \| Keuken|Bath \| Badkamer|Store \| Berging|WC & services \| floor|Balcony \| Balkon|D0. .*threshold|CV access .*threshold|Gallery )/.test(id)
   const individual=separate||isClockHand(id)||model.catalog[id].hinge||model.catalog[id].wool||model.catalog[id].textile
   const corduroy=/^Bumbba \| (Base|Seat|Back cushion|Arm cushion)/.test(id)
   const upholstery=model.catalog[id].upholstery
   const label=id.startsWith('Gallery | post')?'gallery posts':upholstery||(corduroy?'corduroy':floorPart?(id==='WC & services | floor'?id:'floorPart '+layer):individual?id:portable?'portableLamp':handle?(door||layer)+' hardware':door||layer)
   // Window frames share paint with interior trim but conduct outside heat.
   const frame=key==='wall08'&&(/window/i.test(source)||source==='Balcony | four bay facade')
   const group=groups[JSON.stringify([label,item,frame,facadeSide])]??={key,facadeSide,layer,item,frame,upholstery,door,handle,glazing,floorPart,portable,corduroy,ids:[],runs:[]}
   group.ids.push(id)
   group.runs.push([start,count])
  }
 }
 return Object.values(byKey).flatMap(groups=>Object.values(groups).map(batch=>{
  const src=model[batch.key]
  if(Object.keys(groups).length===1)return {...batch,data:src}
  const dst=[],indexed=!!src.indices,values=indexed?src.indices:src
  const scale=indexed?1:3
  for(const [start,count] of batch.runs)
   for(let i=start*scale;i<(start+count)*scale;i++)dst.push(values[i])
  // Smaller object batches should not each upload the whole room's vertex buffer.
  if(indexed&&batch.item&&!src.seams&&!src.cornerUV){
   const positions=[],vertices=new Map()
   const indices=dst.map(i=>{
    if(!vertices.has(i)){
     vertices.set(i,positions.length/3)
     positions.push(src.positions[3*i],src.positions[3*i+1],src.positions[3*i+2])
    }
    return vertices.get(i)
   })
   return {...batch,data:{...src,indices,positions}}
  }
  return {...batch,data:indexed?{...src,indices:dst}:dst}
 }))
}
export function read(key,fallback){
 try{return JSON.parse(localStorage.getItem('apt.v1.'+key))??fallback}catch{return fallback}
}
export function write(key,value){
 try{localStorage.setItem('apt.v1.'+key,JSON.stringify(value))}catch{}
}

// Runs count index entries for furniture and vertices for triangle soup.
// Split batches are repacked in catalog order. Whole batches keep source offsets.
export function blenderColors(model,batch){
 const {key,ids,data,runs,glazing}=batch
 if(glazing||key==='floor'||model.catalog[ids[0]].textile||model.catalog[ids[0]].wool)return
 const colors=new Float32Array((data.positions||data).length)
 let offset=0
 for(let i=0;i<ids.length;i++){
  if(data===model[key])offset=runs[i][0]
  for(const [count,r,g,b] of model.catalog[ids[i]].tints[key]){
   const end=offset+count
   for(;offset<end;offset++){
    const j=3*(data.indices?data.indices[offset]:offset)
    colors[j]=r
    colors[j+1]=g
    colors[j+2]=b
   }
  }
 }
 return colors
}
