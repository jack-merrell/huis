import {snapshot as socialSnapshot,sharePage} from '../src/social.js'
import {viewHash,parseView} from '../src/viewLink.js'
import {createWallClock,isClockHand} from '../src/wallClock.js'
import {nearFacades,facadeFade} from '../src/dollhouse.js'
import {precipitationZ} from '../src/atmosphere.js'
import {minutesAt,simplification,durationLabel} from '../src/sketchTime.js'
import {climate} from '../src/thermal.js'
import {fixtureItem,itemHidden} from '../src/layerItems.js'
import {mapFinishes} from '../src/finishes.js'
import {hinges,doorRotation,doorAssembly} from '../src/doors.js'
import './check-model.mjs'
import {prints} from '../src/prints.js'
import {lampNames} from '../src/lighting.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {wallTest,batches,blenderColors} from '../src/twin.js'
import * as T from 'three'
import {mapPlywood} from '../src/plywood.js'
import {glassPlane} from '../src/windows.js'
import {createLinework} from '../src/linework.js'

for(const [stop,label,level] of [[0,'1 min',100],[265,'10 min',54],[470,'1 h',14],[1000,'100 h',0]]){
 const minutes=minutesAt(stop)
 assert.equal(durationLabel(minutes),label)
 assert.equal(simplification(minutes),level)
}
for(let stop=5;stop<=1000;stop+=5){
 assert(simplification(minutesAt(stop))<=simplification(minutesAt(stop-5)))
}

const model=JSON.parse(readFileSync('public/model.json'))
// Check the closest possible drop against the complete roof, including the
// return at the balcony. Every point along the streak lies between its ends.
const roofZ=[...model.roof01,...model.roof07].filter((_,i)=>i%3===2)
for(const length of [.145,.025]){
 assert(precipitationZ(true,0,length)-length>Math.max(...roofZ))
 assert(precipitationZ(false,0,length)+length<Math.min(...roofZ))
}
console.log('Wind-blown precipitation clears the balcony and gallery')
const parts=batches(model)
for(const [key,data] of Object.entries(model)){
 if(key==='catalog')continue
 const size=x=>(x.indices||x).length
 const total=parts.filter(p=>p.key===key).reduce((sum,p)=>sum+size(p.data),0)
 assert.equal(total,size(data),key)
}
// Every architectural batch must disappear with one of the building switches.
for(const part of parts.filter(p=>p.layer==='architecture')){
 assert(part.floorPart||/^(wall|roof)/.test(part.key),part.ids.join(', '))
}
const barWall=parts.find(p=>p.ids.includes('K03  Solid plastered half-wall'))
assert.equal(parts.filter(p=>p.layer==='breakfastBar').flatMap(p=>p.ids).length,3)
assert(parts.some(p=>p.layer==='barWine'&&p.ids.includes('Wine | Bottle')))
assert.equal(barWall.layer,'breakfastBar')
const blocked=wallTest(model.wall01)
for(const [x,y,expected] of [[5.15,6,true],[3.3,4.36,false],[1,4.36,true],[8.185,5.91,false],[10.1,6,true],[7.54,2,true],[7.18,4.04,false]]){
 assert.equal(blocked(x,-y),expected,'Wall clearance at '+x+', '+y)
}
console.log('Layer batches and wall clearances passed')
const banks=parts.filter(p=>p.glazing&&!p.door&&p.layer==='architecture')
const bayIds=banks.flatMap(p=>p.ids)
assert.equal(banks.length,2)
const entranceSide=nearFacades({x:0,z:-1}),balconySide=nearFacades({x:0,z:1})
const pictureSide=nearFacades({x:-1,z:0})
assert.equal(nearFacades({x:-.1,z:-.995}),entranceSide)
assert.equal(nearFacades({x:-.1,z:-.995},pictureSide),entranceSide|pictureSide)
assert.equal(nearFacades({x:-.05,z:-.999},pictureSide),entranceSide)
// Reversing an orbit should preserve the current blend and layer visibility.
{
 const overlay={style:{},getContext:()=>({drawImage(){}}),remove(){this.isConnected=false}}
 const canvas={ownerDocument:{createElement:()=>overlay},after(){overlay.isConnected=true}}
 const fitting={visible:false,userData:{facadeSide:entranceSide,eligible:true}}
 const hidden={visible:false,userData:{facadeSide:entranceSide,eligible:false}}
 const fade=facadeFade(canvas,[fitting,hidden])
 fade.change(0,entranceSide,0)
 fade.paint(80,()=>{assert(fitting.visible&&!hidden.visible)})
 assert(!fitting.visible)
 const opacity=overlay.style.opacity
 fade.change(entranceSide,0,80)
 fitting.visible=true
 fade.paint(80,()=>assert(!fitting.visible))
 assert.equal(overlay.style.opacity,1-opacity)
 assert(fitting.visible)
 assert(!fade.paint(161,()=>assert.fail()))
 assert(!overlay.isConnected)
}
for(const [id,side] of [['D01  Entrance | closed leaf',entranceSide],['D07  Balcony | door glass',balconySide],
 ['Study window | glass 1',balconySide],['Bedroom window | glass 1',entranceSide],
 ['Morrison | seconds',balconySide],['VÄRSNÄS | glass',0],['Picture | Upper left',pictureSide],['D02  Study | open leaf',0],['HAY | Story Blue pouf',0]]){
 assert.equal(parts.find(p=>p.ids.includes(id)).facadeSide,side,id)
}
assert.equal(bayIds.filter(id=>id.startsWith('Loggia |')).length,4)
assert.equal(bayIds.filter(id=>/window/i.test(id)).length,13)
assert.equal(bayIds.length,17)
// The shower travels with the basin. Only the tile finish follows wall cuts.
const shower=parts.filter(p=>p.ids.some(id=>model.catalog[id].source==='Shower | fittings'))
assert(shower.length>0)
for(const p of shower){
 assert.equal(p.layer,'equipment')
 assert.equal(p.key,p.glazing?'fixed12':'lounge')
}
const screen=shower.find(p=>p.glazing)
assert.deepEqual(screen.ids,['B03  Screen glazing'])
for(const id of ['B03  Shower head','B03  Hose','B03  Mixer','B03  Towel bar']){
 assert(shower.some(p=>p.ids.includes(id)),id)
}
assert(parts.some(p=>p.key.startsWith('wall')&&p.ids.includes('B03  Charcoal wall')))
assert(parts.some(p=>p.key==='wall12'&&p.door==='D07'&&p.glazing&&p.ids.length===1&&p.ids[0]==='D07  Balcony | door glass'))
assert(banks.every(p=>p.key==='wall12'))
for(const id of ['Living window A | glass 1','Loggia | bay 1 upper glass']){
 const [[key,start,count]]=model.catalog[id].ranges
 const plane=glassPlane(new T.Float32BufferAttribute(model[key].slice(3*start,3*(start+count)),3))
 assert(Math.abs(plane.normal.y)<1e-5)
 const slope=id.startsWith('Loggia') ? .45938/3.04935 : 0
 assert(Math.abs(plane.normal.x+plane.normal.z*slope)<1e-4)
}
for(const t of [.125,.375,.625,.875]){
 const x=2.97288+t*3.04935,y=10.14478-t*.45938
 assert(blocked(x,-y),'Panel at '+x)
 assert(!blocked(x,-y+.35),'Walkable balcony at '+x)
}
assert(!blocked(5.97,-8.58),'Balcony doorway')
assert(!Object.keys(model.catalog).some(id=>id.startsWith('Balcony guard |')))

// Compare the new triangle areas with the original traced room footprints.
// A missing cut piece, reversed winding or a raised floor must fail the build.
const areas={
 'Balcony bedroom | Werkkamer':21.72585,
 'Living room | Woonkamer':25.31140,
 'Front bedroom | Slaapkamer':11.76630,
 'Entrance | Entree':10.09672
}
let offset=0
for(const [id,expected] of Object.entries(areas)){
 const {ranges,finish:{tones,palette,joints}}=model.catalog[id]
 assert.deepEqual(ranges,[['floor',offset,tones.length*3]])
 assert(tones.every(t=>palette[t]?.length===3))
 assert(joints.length>0&&joints.length%6===0)
 let area=0
 for(let i=0;i<tones.length;i++){
  const [a,y,b,c,v,d,e,w,f]=model.floor.slice(3*offset,3*offset+9)
  assert(y===0&&v===0&&w===0)
  const size=((b-f)*(c-a)+(d-b)*(e-a))/2
  assert(size>0,id+' top faces must face up')
  area+=size
  offset+=3
 }
 assert(Math.abs(area-expected)<.0001,id+' area')
}
assert.equal(offset*3,model.floor.length)
console.log('Floor heights, finishes and coverage passed')

const rug=parts.find(p=>p.ids.includes('TIDTABELL | 200 × 300'))
assert.equal(rug.ids.length,1)
assert.equal(rug.glazing,false)
assert.equal(model.catalog[rug.ids[0]].wool.length,3)
for(const [axis,mm] of [2000,6,3000].entries()){
 const coords=rug.data.filter((_,i)=>i%3===axis)
 assert.equal(Math.round((Math.max(...coords)-Math.min(...coords))*1000),mm)
}

const tesammans=parts.find(p=>p.ids.includes('TESAMMANS | 155 × 220'))
assert.equal(tesammans.ids.length,1)
assert.equal(tesammans.layer,'furniture')
for(const [axis,bounds] of [[590,2140],[0,6],[-3255,-1055]].entries()){
 const coords=tesammans.data.filter((_,i)=>i%3===axis)
 assert.deepEqual([Math.min(...coords),Math.max(...coords)].map(v=>Math.round(v*1000)),bounds)
}
const ink=model.catalog[tesammans.ids[0]].ink
assert.equal(ink.length,tesammans.data.length/9)
assert(new Set(ink).size>=4)
const globe=parts.find(p=>p.ids.includes('GULLSUDARE | paper small'))
assert.equal(globe.layer,'lighting')
const x=globe.data.indices.map(i=>globe.data.positions[i*3])
assert(Math.abs(Math.max(...x)-Math.min(...x)-.5)<.001)

// Confirm Blender colours survive both indexed furniture and split surface batches.
for(const [id,key] of [['Kitchen | Keuken','fixed03'],['Waterfall seat','dining']]){
 const batch=parts.find(b=>b.key===key&&b.ids.includes(id))
 const colors=blenderColors(model,batch)
 const i=batch.ids.indexOf(id)
 const start=batch.data===model[key]?batch.runs[i][0]:batch.runs.slice(0,i).reduce((n,r)=>n+r[1],0)
 const offset=3*(batch.data.indices?.[start]??start)
 const [r,g,b]=colors.slice(offset,offset+3)
 assert(key==='dining'?r>.8&&g>.4&&b<.05:r>.3&&g<.1&&b<.05,id)
}
for(const item of Object.values(model.catalog)){
 for(const [key,,count] of item.ranges){
  if(key!=='floor')assert.equal(item.tints[key].reduce((n,run)=>n+run[0],0),count)
 }
}
console.log('Blender colour coverage, russet kitchen and ochre chair passed')

// The surround stays fixed while the panel, beads and lock follow D07.
for(const part of parts){
 for(const id of part.ids.filter(id=>id.startsWith('D07  Balcony | '))){
  const fixed=/\| (jamb|frame|threshold)/.test(id)
  assert.equal(part.door,fixed?null:'D07',id)
 }
}
const pane=parts.find(p=>p.door==='D07'&&p.glazing)
const heights=pane.data.filter((_,i)=>i%3===1)
assert.equal(Math.min(...heights),.43)
assert.equal(Math.max(...heights),1.953)

const washroom=Object.entries(model.catalog).filter(([,o])=>o.source==='Washroom | fittings')
assert(!model.catalog['B02  NE fixture | unidentified footprint'])
for(const [name,count] of [['Sorter | canvas bag',2],['Sorter | fabric box',2],['Vanity | mirror',1],['Vanity | inset ceramic basin',1]]){
 assert.equal(washroom.filter(([id])=>id.split('.')[0]===name).length,count,name)
}
for(const [id,object] of washroom){
 assert.equal(object.layer,'furniture')
 for(const [key,start,count] of object.ranges){
  const {positions,indices}=model[key]
  for(const i of indices.slice(start,start+count)){
   const [x,h,z]=positions.slice(i*3,i*3+3)
   assert(x>=2.86&&x<=4.85&&h>=0&&h<=2.43&&z>=-3.06&&z<=-1.85,id)
   if(id.startsWith('Sorter'))assert(x>4.4641&&z< -2.26822,id)
  }
 }
}

for(const name of ['WC bowl','WC seat','PS mirror','Paper roll','WC hand basin','FRÖSÖSTARR | pine','TOMTHULT | wall plate','Boiler','Expansion vessel']){
 const item=model.catalog[name]
 assert.equal(item?.layer,'equipment',name)
 assert.equal(item.ranges[0][0],'services',name)
}
const wcTiles=Object.entries(model.catalog).filter(([name])=>name.startsWith('WC tile'))
assert.equal(wcTiles.length,192)
let squareTiles=0
for(const [,tile] of wcTiles){
 const [batch,first,size]=tile.ranges[0]
 const coords=model[batch].slice(first*3,(first+size)*3)
 const [dx,dy,dz]=[0,1,2].map(axis=>{
  const values=coords.filter((_,i)=>i%3===axis)
  return Math.round(1000*(Math.max(...values)-Math.min(...values)))
 })
 assert.equal(dy,148)
 assert(Math.max(dx,dz)<=dy)
 if(Math.max(dx,dz)===dy)squareTiles++
}
assert.equal(squareTiles,152) // Remaining pieces are cut at wall ends.
assert(!model.catalog['CV  Equipment envelope'])
assert(!model.catalog['WC  Pan & seat'])

// The bedroom store opens into the bedroom and closes between the jambs.
const storeDoor = parts.filter(p=>p.door==='D08').flatMap(p=>p.ids)
assert.equal(storeDoor.length,9)
assert(!storeDoor.some(id=>/jamb|frame|threshold/.test(id)))
assert.equal(Object.keys(model.catalog).filter(id=>/^Berging \| (left|end) shelf/.test(id)).length,6)
const [key,start,count]=model.catalog['D08  Store | open leaf'].ranges[0]
const angle=-81*Math.PI/180
for(let i=start*3;i<(start+count)*3;i+=3){
 const x=model[key][i]-2.73,z=model[key][i+2]+.03
 const closedZ=z*Math.cos(angle)-x*Math.sin(angle)-.03
 assert(closedZ<-.025 && closedZ>-.835)
 assert(Math.abs(x*Math.cos(angle)+z*Math.sin(angle))<.019)
}

// Emissive surfaces must remain independent from the trim and furniture.
for(const id of ['Cogumelo | dome','Cogumelo | base','Kitchen downlight | lens',
 'WC downlight | lens','Bathroom downlight | lens',
 'Hall 1 downlight | lens','Hall 2 downlight | lens','Hall 3 downlight | lens',
 'Wardrobe downlight | lens','Corner | gradient diffuser']){
 const part=parts.find(p=>p.ids.includes(id))
 assert.equal(part.layer,'lighting')
 assert.deepEqual(part.ids,[id])
}

const street=JSON.parse(readFileSync('public/outside.json'))
const levels=JSON.parse(readFileSync('site-levels.json'))
const pavementTop=Math.max(...street.Paving.positions.filter((_,i)=>i%3===1))
assert.equal(-pavementTop,levels.floorAbovePavementM,'Floor elevation must match the Blender pavement')
for(const key of ['Brick','Bark','Leaves','Tips','Road','Frame','Petrol','Glass'])assert(street[key])
for(const {positions,indices} of Object.values(street)){
 assert(positions.length>0&&positions.length%3===0&&positions.every(Number.isFinite))
 assert(indices.length>0&&indices.length%3===0)
 assert(indices.every(i=>Number.isInteger(i)&&i>=0&&3*i<positions.length))
}

// Ceiling follows the slab through the curved cheek and diagonal balcony edge.
function footprintVertices(id){
 const [[key,start,count]]=model.catalog[id].ranges
 const points=new Set()
 for(let i=start*3;i<(start+count)*3;i+=3)points.add(model[key][i]+','+model[key][i+2])
 return points
}
assert.deepEqual(footprintVertices('Ceiling | underside 2430 mm'),footprintVertices('Structural slab | inferred 160 mm'))
// Street geometry must leave the flat's own floor and ceiling exposed.
for(const id of ['Brick','Concrete','Zinc']){
 const {positions,indices}=street[id]
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setIndex(indices)
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
 if(id==='Brick'){
  for(let i=0;i<positions.length;i+=3){
   const [x,y,z]=positions.slice(i,i+3)
   assert(!(x>0&&x<10.19&&y>=0&&y<=2.43&&z< -9.5),'Duplicate apartment facade')
  }
 }
 for(const [x,z] of [[8,-6],[1,-2],[3.3,-9.83]]){
  for(const dy of [-1,1]){
   const ray=new T.Raycaster(new T.Vector3(x,1.215,z),new T.Vector3(0,dy,0),0,1.216)
   assert.equal(ray.intersectObject(mesh).length,0,id+' overlaps apartment')
  }
 }
}

// The access gallery stops at the end walls, with the canopy on the ceiling layer.
const gallery=Object.entries(model.catalog).filter(([id])=>id.startsWith('Gallery | '))
assert.equal(gallery.filter(([id])=>id.startsWith('Gallery | deck')).length,2)
assert.equal(gallery.filter(([id])=>id.startsWith('Gallery | post')).length,5)
assert(model.catalog['Gallery | lettering 65B']&&model.catalog['Gallery | doorbell'])
assert(model.catalog['Gallery | fuse door'])
for(const [id,{ranges}] of gallery){
 for(const [key,start,count] of ranges){
  if(/guard board|rail cap|post/.test(id))assert(key.startsWith('wall'),id)
  if(/soffit|cross beam/.test(id))assert(key.startsWith('roof'))
  for(let i=start;i<start+count;i++){
   const x=model[key][3*i]
   assert(x>=-.25&&x<=10.44,id)
  }
 }
}

assert.equal(model.catalog['PS table | handle'].layer,'furniture')
const bedsideLight=parts.find(p=>p.ids.includes('PS lamp | diffuser'))
assert.equal(bedsideLight.layer,'lighting')
assert.deepEqual(bedsideLight.ids,['PS lamp | diffuser'])

// A walkway rebuild previously removed the living-room gallery parent.
const pictures=Object.keys(model.catalog).filter(id=>id.startsWith('Frame | '))
assert.equal(pictures.length,8)
for(const id of pictures){
 const sheet=id.replace('Frame | ','Picture | ')
 for(const name of [id,sheet]){
  const [key,start,count]=model.catalog[name].ranges[0]
  const data=model[key]
  for(let i=start;i<start+count;i++){
   const x=(data.positions||data)[3*(data.indices?.[i]??i)]
   assert(x>=10.17&&x<=10.19,name)
  }
 }
 const paper=parts.find(part=>part.ids.includes(sheet))
 assert(blenderColors(model,paper).every(c=>c===1))
}

// Mirror overlays follow the front faces, including the curved WC outline.
const {paneGeometry}=await import('../src/mirrors.js')
const wallMirror=paneGeometry(model,'VÄRSNÄS | glass',-1,2)
assert.equal(wallMirror.attributes.position.count,6)
assert.equal(wallMirror.boundingBox.min.z,wallMirror.boundingBox.max.z)
assert(Math.abs(wallMirror.boundingBox.min.z+4.444)<.00001)
assert(Math.abs(wallMirror.boundingBox.getCenter(new T.Vector3()).x-4.0245)<.00001)
assert.equal(model.catalog['Morrison | case'].layer,'furniture')
const wallClock=createWallClock()
const hands=parts.filter(p=>p.ids.some(isClockHand)).map(({ids,data,item})=>{
 assert.equal(ids.length,1)
 assert.equal(item,'HAY Morrison clock')
 const mesh=new T.Mesh()
 mesh.userData.ids=ids
 const axle=wallClock.attach(mesh)
 const centre=new T.Box3().setFromArray(data.positions).getCenter(new T.Vector3())
 return {mesh,centre,axle,id:ids[0]}
})
assert.equal(hands.length,3)
for(const [time,angles] of [['00:00',[0,0,0]],['15:30:15',[105.125,181.5,90]],['23:59:59',[359.99167,359.9,354]]]){
 assert(wallClock.update(time))
 assert(!wallClock.update(time))
 for(const {mesh,centre,axle,id} of hands){
  const v=mesh.localToWorld(centre.clone()).sub(axle.position)
  const angle=angles[['hour','minute','seconds'].indexOf(id.split(' | ')[1])]
  assert(Math.cos(Math.atan2(v.x,v.y)-T.MathUtils.degToRad(angle))>.99999,id)
 }
}
assert.equal(model.catalog['VÄRSNÄS | frame'].layer,'furniture')
for(const [id,side,x,width,height] of [
 ['HOVET | mirror',-1,10.1355,.756,1.936],
 ['Vanity | mirror',1,2.888,.678,.902],
 ['K12  Stainless splashback',-1,10.18,.745,.665],
 ['PS mirror',1,5.202,.19065,.26036]
]){
 const pane=paneGeometry(model,id,side)
 const {min,max}=pane.boundingBox
 assert(Math.abs(min.x-x-side*.0005)<.00001&&min.x===max.x,id)
 assert(Math.abs(max.z-min.z-width)<.00001&&Math.abs(max.y-min.y-height)<.00001,id)
 if(id==='PS mirror')assert(pane.attributes.position.count>100)
}

// The optional hall design uses the same wall planes as the Bosch recess.
for(const layer of ['hallCabinet','bedroomDesk','bookshelf','kitchenWorktop']){
 const batch=parts.find(p=>p.key==='fixed08'&&p.layer===layer)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(batch.data,3))
 mapPlywood(geo,batch)
 const ply=geo.attributes.ply
 assert.equal(ply.count,geo.attributes.position.count)
 assert(ply.array.every(Number.isFinite))
 const density=new Set()
 for(let i=0;i<ply.count;i++)density.add(Math.round(ply.getW(i)))
 assert(density.has(0),layer+' veneer face')
 if(layer!=='hallCabinet')assert(density.has(600),layer+' nine layers across 15 mm')
}
const hallParts=parts.filter(p=>p.layer==='hallCabinet')
const leaves=hallParts.filter(p=>model.catalog[p.ids[0]].hinge)
assert.equal(leaves.length,4)
assert(leaves.every(p=>p.ids.length===1))
function hallExtent(label,axis){
 const [[key,start,count]]=model.catalog['Hall ply | '+label].ranges
 const values=model[key].slice(start*3,(start+count)*3).filter((_,i)=>i%3===axis)
 return [Math.min(...values),Math.max(...values)]
}
for(const part of ['Right lining','Right lower','Right upper','Worktop','Upper base']){
 assert.equal(hallExtent(part,0)[0],5.15)
}
assert.deepEqual(hallExtent('Niche back',2),[-2.28622,-2.26822])
assert.deepEqual(hallExtent('Niche back',1),[.9,1.56])
assert.equal(hallExtent('Ceiling scribe',1)[1],2.43)
console.log('Hall cupboard hinges and wall fit passed')
assert.deepEqual(hallExtent('Upper base',1),[1.56,1.578])
assert.deepEqual(hallExtent('PS birch rail',2),[-3.04322,-2.28322])
for(const name of ['GREJIG wall grid and rail','GREJIG shoe pocket 1','GREJIG shoe pocket 2','Shoe 8 upper','PS five folding hooks','Shoe 4 upper']){
 assert.equal(model.catalog['Hall ply | '+name].layer,'hallAccessories')
}
assert.deepEqual(hallExtent('Worktop',0),[5.15,6.15])
assert.deepEqual(hallExtent('GREJIG wall grid and rail',1),[.935,1.525])
assert(!Object.keys(model.catalog).some(id=>id.startsWith('Hall ply | Key peg')))
for(const [row,base] of [[1,.08],[2,.47]]){
 const label='GREJIG shoe pocket '+row
 assert.deepEqual(hallExtent(label,0),[5.95,6.118])
 assert.deepEqual(hallExtent(label,1),[base,row===1?.36:.75])
 assert.deepEqual(hallExtent(label,2),[-2.95322,-2.37322])
}

assert.equal(Object.keys(lampNames).length,18)
assert.equal(new Set(Object.keys(lampNames).map(fixtureItem)).size,18)
assert(itemHidden(new Set(['Lobi sofa']),'Dvu cushions'))
assert(!itemHidden(new Set(['Lobi sofa']),'Lobi ottoman'))
for(const id of Object.keys(lampNames)){
 const source=parts.find(p=>p.ids.includes(id))
 assert.equal(source?.layer,'lighting',id)
 assert.equal(source.item,fixtureItem(id))
 assert(itemHidden(new Set([source.item]),fixtureItem(id)))
 assert.deepEqual(source.ids,[id],id)
 assert.equal(source.portable,['DEJSA | Opal shade','Cogumelo | dome','PS lamp | diffuser','Corner | gradient diffuser'].includes(id))
}
for(const id of ['Vanity | inset ceramic basin','Berging | left shelf']){
 assert.equal(parts.find(p=>p.ids.includes(id)).layer,'equipment')
}
const hardware=parts.filter(p=>p.handle)
assert.equal(hardware.flatMap(p=>p.ids).length,36)
for(const batch of hardware){
 for(const id of batch.ids){
  assert.match(id,/\| (lever|handle stem)(\.\d+)?$/)
  assert.equal(batch.door,/^D0[2-8]/.test(id)?id.slice(0,3):null)
 }
}
console.log('All 18 lamp controls and nine sets of door handles verified')

assert.equal(new Set(Object.values(prints)).size,7)
assert(!('Square' in prints),'Reserve the square frame for the portrait')
for(const [frame,name] of Object.entries(prints)){
 const id='Picture | '+frame
 assert.deepEqual(parts.find(p=>p.ids.includes(id))?.ids,[id])
 assert.equal(readFileSync('public/prints/'+name+'.jpg').readUInt16BE(),0xffd8)
}

// Desk bears on the window sill, with the back of the pedestal clear of services.
function boundsOf(id,axis){
 const [[key,start,count]]=model.catalog[id].ranges
 const coords=model[key].slice(3*start,3*(start+count)).filter((_,i)=>i%3===axis)
 return [Math.min(...coords),Math.max(...coords)]
}
for(let i=1;i<=4;i++)assert(Math.abs(boundsOf('PAX | frame '+i,0)[1]-4.894)<1e-5)
assert(!model.catalog['PS stone shelf'])
assert(model.catalog['PS red upright']&&model.catalog['PS stone backing'])
const countNamed=prefix=>Object.keys(model.catalog).filter(id=>id.startsWith(prefix)).length
assert.equal(countNamed('Wine | Pine runner'),15)
assert.equal(countNamed('OMAR | Cover'),2*countNamed('OMAR | Spine'))
assert.equal(countNamed('OMAR | Spine'),22)
const tileSpan=axis=>{const [a,b]=boundsOf('K12  Ceramic.001',axis);return b-a}
assert(Math.abs(tileSpan(1)-tileSpan(2))<1e-5)
for(const prefix of ['K05  Burner','K05  Knob','Wine | Bottle']){
 const objects=Object.keys(model.catalog).filter(id=>id.startsWith(prefix))
 assert.equal(objects.length,5,prefix)
 for(const id of objects){
  if(prefix==='Wine | Bottle'){
   // Bottle neck faces away from the east wall (decreasing Blender X).
   assert(boundsOf(id.replace('Bottle','Foil'),0)[0]<boundsOf(id,0)[0])
  }else assert.equal(parts.find(p=>p.ids.includes(id)).layer,'equipment')
 }
}
assert.equal(boundsOf('K05  Gas hob',1)[0],boundsOf('K02  Hob counter',1)[1])
assert.equal(boundsOf('Wine | Upright',1)[0],boundsOf('K03  Plywood breakfast top',1)[1])
assert.equal(model.catalog['OMAR | Post'].layer,'furniture')
const top='Desk | Worktop'
assert.deepEqual(boundsOf(top,0),[0,1.36695])
assert.deepEqual(boundsOf(top,1),[boundsOf('Study window | sill',1)[1],.877])
assert.deepEqual(boundsOf(top,2),[-9.427,-8.66])
assert(boundsOf(top,2)[0]>boundsOf('Study window | bottom rail',2)[1])
assert(boundsOf('Desk | Divider',2)[0]>boundsOf('Top lip',2)[1])
for(let i=1;i<=6;i++)assert.equal(model.catalog['Desk | Drawer '+i+' front'].layer,'deskDrawers')
for(let i=1;i<=3;i++){
 const shelf='Desk | PLI '+i+' tray'
 assert.equal(model.catalog[shelf].layer,'deskAccessories')
 assert.deepEqual(boundsOf(shelf,0),[2.5839,2.7339])
 assert.deepEqual(boundsOf(shelf,2),[-9.264,-8.664])
}
assert.deepEqual(boundsOf('Desk | Worktop extension',0),[1.36695,2.7339])
assert.deepEqual(boundsOf('Desk | Worktop extension',2),[-9.36,-8.66])
assert.deepEqual(boundsOf('Desk | Joint batten',0),[1.30695,1.42695])
assert.deepEqual(boundsOf('Desk | Drawer 1 front',2),[-8.7,-8.682])
assert.equal(model.catalog['Desk | Studio housing'].layer,'deskAccessories')
assert.deepEqual(boundsOf('Desk | Studio housing',0),[1.7985,2.4215])
assert.equal(boundsOf('Desk | Studio foot',1)[0],.877)
assert.equal(boundsOf('Desk | Studio housing',1)[1],1.355)
assert.equal(boundsOf('Desk | PLI 1 return',1)[0],1.66)
const joint=boundsOf(top,0)[1]
const divider=boundsOf('Desk | Divider.003',0)
assert(Math.abs((divider[0]+divider[1])/2-joint)<1e-6)
assert.equal(boundsOf('Desk | Drawer deck.003',1)[1],boundsOf(top,1)[0])
assert.equal(boundsOf('Desk | Joint batten',2)[1],boundsOf('Desk | Drawer deck.003',2)[0])

for(const [side,depth] of [['Left',[-6.18725,-4.41]],['Right',[-7.9645,-6.18725]]]){
 const id='Bookshelf | '+side
 assert.equal(model.catalog[id].layer,'bookshelf')
 assert.deepEqual(boundsOf(id,0),[5.25,5.47])
 assert.deepEqual(boundsOf(id,1),[2.07,2.085])
 assert.deepEqual(boundsOf(id,2),depth)
}
assert(!Object.keys(model.catalog).some(id=>/^Bookshelf [|] (Arm|Wall) /.test(id)))

for(const [panel,heights] of [['Lower ply',[.865,.88]],['Upper ply',[.88,.895]]]){
 const id='Worktop | '+panel
 assert.equal(model.catalog[id].layer,'kitchenWorktop')
 assert.deepEqual(boundsOf(id,1),heights)
 assert.deepEqual(boundsOf(id,2),[-2.57,-1.07])
 assert.equal(boundsOf(id,0)[1],8)
}
for(const part of ['Spine','BRACKET back']){
 assert.equal(Object.keys(model.catalog).filter(id=>id.startsWith('Worktop | '+part)).length,2)
}
const [[binKey,binStart,binCount]]=model.catalog['Kitchen bin | body'].ranges
const binZ=model[binKey].indices.slice(binStart,binStart+binCount).map(i=>model[binKey].positions[i*3+2])
assert.equal(Math.round((boundsOf('Valve.001',2)[0]-Math.max(...binZ))*1000),20)
assert(Math.min(...binZ)>boundsOf('Worktop | Return.002',2)[1])

// Thresholds and slab share materials with counters and the bar wall.
for(const id of [
 'D01  Entrance | threshold','Structural slab | inferred 160 mm','Kitchen | Keuken',
 'Balcony bedroom | Werkkamer','Living room | Woonkamer','Front bedroom | Slaapkamer',
 'Entrance | Entree','Store | Berging','Gallery | deck','Balcony | Balkon',
 'Bath | Badkamer','WC & services | floor','WC & services | floor grout'
]){
 assert.equal(parts.find(p=>p.ids.includes(id))?.floorPart,true,id)
}
for(const part of parts){
 for(const id of part.ids){
  if(/^K\d\d /.test(id))assert.equal(part.layer,id.startsWith('K03 ')?'breakfastBar':'equipment',id)
  if(/^K\d\d[ .]|^Recess side |^Window recess /.test(id))assert(!part.floorPart,id)
 }
}
assert.deepEqual(boundsOf('K01  Dishwasher | face',0),[7.708,8.304])
assert(boundsOf('K01  Dishwasher | face',2)[0]<-.75)
assert.deepEqual(boundsOf('K01  Sink door 1 | face',0),[8.308,8.754])
assert.deepEqual(boundsOf('K02  Hob drawer 3 | face',1),[.752,.895])

// The centre of every room must belong only to its own footprint.
const {footprints}=await import('../src/rooms.js')
const roomAt=(x,d)=>[...footprints.values()].filter(r=>r.contains({x,y:1,z:-d})).map(r=>r.name)
for(const [name,x,d] of [
 ['Hall',6.6,.8],['Hall',3.7,3.65],['Hall',5.7,2.8],['Kitchen',9,1.9],
 ['Living room',8,6],['Living room',5.6,5.2],['Master bedroom',1,9],
 ['Bedroom',1,2],['Bath',3.8,2],['Storage',4,.4],['WC',5.6,.7],
 ['Boiler room',5.6,1.8],['Balcony',4.4,9.1],['Balcony',5.65,8.4]
])assert.deepEqual(roomAt(x,d),[name])
assert.deepEqual(roomAt(6,-1),[])
console.log('Room isolation and shared boundaries passed')

assert(!Object.keys(model.catalog).some(id=>/^B03  (Towel(?: fold| back)?$|Fringe)/.test(id)))
const bumbba=parts.find(p=>p.ids.includes('Bumbba | Seat'))
assert.equal(bumbba.layer,'furniture')
assert.equal(bumbba.ids.length,6)
const sofaBox=new T.Box3()
for(const index of bumbba.data.indices){
 sofaBox.expandByPoint(new T.Vector3().fromArray(bumbba.data.positions,3*index))
}
assert.deepEqual(sofaBox.min.toArray(),[.02,0,-1.95])
assert.deepEqual(sofaBox.max.toArray(),[.92,.89,-.05])
assert.deepEqual(roomAt(.47,.97),['Bedroom'])
const radiator=parts.filter(p=>p.item==='Small bedroom radiator')
assert(radiator.length&&radiator.every(p=>p.layer==='equipment'))
const bounds=new T.Box3()
for(const part of radiator){
 for(let i=0;i<part.data.length;i+=3){
  const point=new T.Vector3().fromArray(part.data,i)
  bounds.expandByPoint(point)
  // The open store leaf spans x=1.908–2.708, 34 mm from the wall.
  if(point.x>=1.90)assert(point.z>-.034,'Bedroom radiator obstructs D08')
 }
}
assert(bounds.min.z>sofaBox.max.z,'Keep valves and ribs clear of the sofa')
assert(bounds.max.y<.83,'Allow space below the sill')
function spanX(id){
 const [[key,start,count]]=model.catalog[id].ranges
 const xs=model[key].slice(start*3,(start+count)*3).filter((_,i)=>i%3===0)
 return [Math.min(...xs),Math.max(...xs)]
}
assert.deepEqual(spanX('Bedroom radiator | Front panel'),spanX('Bedroom window | sill'))
const winter=climate(21,4,true,40),off=climate(21,4,false,40)
assert(winter.demand>0&&off.demand===0&&off.room<winter.room)
assert.equal(winter.max-winter.min,40)
assert.equal(climate(21,34,true,40).demand,0)
assert(climate(23,4,true,40).demand>winter.demand)
console.log('Small bedroom radiator fit and thermal settings passed')
assert.equal(bumbba.ids.filter(id=>id.startsWith('Bumbba | Arm cushion')).length,2)
const furnitureNames=parts.filter(p=>p.layer==='furniture').flatMap(p=>p.ids)
assert.equal(furnitureNames.filter(id=>id.startsWith('Bumbba | Arm support')).length,2)
assert.equal(furnitureNames.filter(id=>id.startsWith('Crib | Spindle')).length,38)
assert(furnitureNames.includes('Crib | Mattress'))
const shell=model.catalog['Walls | unified shell']
assert(!model.catalog['Window recess | service boxing'])
// The front corner above the worktop now belongs to the unified plaster mesh.
const [wallKey,wallStart,wallCount]=shell.ranges.find(([key])=>key==='wall01')
const corner=new T.Vector3(7.77752,.932,-.323)
assert(model[wallKey].slice(wallStart*3,(wallStart+wallCount)*3).some((x,i,coords)=>
 i%3===0&&new T.Vector3().fromArray(coords,i).distanceTo(corner)<.00002))
const paintBox=new T.Box3()
let cursor=shell.ranges.find(([k])=>k==='wall01')[1]
for(const [count,r,g,b] of shell.tints.wall01){
 if(r===.734&&g===.52&&b===.224){
  for(let i=cursor;i<cursor+count;i++){
   const v=new T.Vector3().fromArray(model.wall01,3*i)
   assert(v.x===0||v.z===-4.31)
   paintBox.expandByPoint(v)
  }
 }
 cursor+=count
}
assert.deepEqual(paintBox.min.toArray(),[0,0,-4.31])
assert(paintBox.max.equals(new T.Vector3(2.73,2.43,0)))

assert.equal(furnitureNames.filter(id=>id.startsWith('Bumbba | Back rail')).length,2)
assert(!furnitureNames.some(id=>id.startsWith('Bumbba | Beige')))
assert(!model.catalog['B03  Spray face'])
assert.equal(model.catalog['B03  Shower head'].ranges[0][0],'lounge')
function indexedBounds(id){
 const [[key,start,count]]=model.catalog[id].ranges
 const {positions,indices}=model[key]
 const box=new T.Box3()
 for(const i of indices.slice(start,start+count))box.expandByPoint(new T.Vector3().fromArray(positions,i*3))
 return box
}
for(const [base,support] of [['Portable PS | foot','Speaker cabinet'],['FADO | collar','K11  Window shelf 3']]){
 const foot=indexedBounds(base)
 assert.equal(foot.min.y,boundsOf(support,1)[1])
 for(const axis of [0,2]){
  const [lo,hi]=boundsOf(support,axis)
  assert(foot.min.getComponent(axis)>=lo&&foot.max.getComponent(axis)<=hi)
 }
}
const deskSeat='Desk LYCKAN | Waterfall seat.001'
assert.equal(model.catalog[deskSeat].layer,'deskAccessories')
assert.equal(indexedBounds(deskSeat).getCenter(new T.Vector3()).x,2.11)
for(const n of [1,2]){
 const id='FRÖSVI '+n+' | Stile'
 assert.equal(model.catalog[id].layer,'furniture')
 assert.equal(indexedBounds(id).min.y,0)
}
const wcShelf=indexedBounds('FRÖSÖSTARR | pine')
assert.deepEqual(wcShelf.getSize(new T.Vector3()).toArray().map(x=>Math.round(x*1000)),[800,22,200])
for(const id of ['TOMTHULT | shelf plate','TOMTHULT | shelf plate.001'])assert.equal(indexedBounds(id).max.y,wcShelf.min.y)
const opal=indexedBounds('DEJSA | Opal shade')
assert.deepEqual(opal.min.toArray(),[.045,.648,-5.528])
assert.deepEqual(opal.max.toArray(),[.305,.78,-5.268])
assert.equal(indexedBounds('DEJSA | Beige base').min.y,boundsOf('PS | top',1)[1])
assert.deepEqual(roomAt(.175,5.398),['Master bedroom'])
const diffuser=indexedBounds('PS lamp | diffuser').getCenter(new T.Vector3())
assert.deepEqual(roomAt(diffuser.x,-diffuser.z),['Bedroom'])

const fronts=Object.entries(model.catalog).filter(([id])=>id.startsWith('FORSAND | plain front'))
assert.equal(fronts.length,7)
for(const [,front] of fronts)assert.deepEqual(front.tints[front.ranges[0][0]][0].slice(1),[.524,.451,.368])
for(const id of ['WC lid','WC  Cistern','WC  Flush'])assert.equal(model.catalog[id].layer,'equipment')
const wcFloor=parts.find(p=>p.ids.includes('WC & services | floor tile'))
assert(wcFloor.floorPart)
assert.equal(wcFloor.layer,'joints')
assert.equal(wcFloor.ids.filter(id=>id.startsWith('Bath | Badkamer | Floor joint')).length,7)
for(const id of ['Bath | Badkamer','Bath | Badkamer | Drain','WC & services | floor','Kitchen | Keuken']){
 const batch=parts.find(p=>p.ids.includes(id))
 assert(batch.floorPart&&batch.layer==='architecture',id)
}
assert.equal(wcFloor.ids.filter(id=>id.startsWith('WC & services | floor tile')).length,120)
assert.deepEqual(boundsOf('WC & services | floor tile',1),[.001,.003])

const pens=createLinework(new T.Plane())
// Orbit from the gallery to the balcony, then restore the uncut shell and ink.
for(const batch of parts.filter(p=>p.ids.includes('Walls | unified shell'))){
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(batch.data,3))
 const mesh=new T.Mesh(geo)
 mesh.userData={ids:batch.ids,group:'wall'}
 pens.outline(mesh)
 const edgeCount=()=>mesh.children[0].geometry.attributes.instanceStart.count
 const original=edgeCount()
 const visibleZ=()=>Array.from(geo.index.array,i=>geo.attributes.position.getZ(i))
 mesh.userData.filterShell(entranceSide)
 assert(Math.max(...visibleZ())<=.0001&&Math.min(...visibleZ())<-9.5)
 mesh.userData.filterShell(balconySide)
 assert(Math.min(...visibleZ())>=-9.361&&Math.max(...visibleZ())>.24)
 assert(visibleZ().some(z=>Math.abs(z+4.31)<.001))
 mesh.userData.filterShell(0)
 assert.equal(geo.index,null)
 assert.equal(edgeCount(),original)
}
for(const width of [0,.05]){
 pens.setStyle('#111111',width,'#ffffff')
 pens.showInk(true)
 assert.equal(pens.border.material.visible,width>0)
}

const panels=parts.filter(p=>p.key==='perforated')
assert.equal(panels.length,1)
assert.equal(panels[0].ids.length,11)
assert(panels[0].ids.every(id=>id.startsWith('PERFCAB_')))
const {cornerUV,indices:panelIndices,mask}=panels[0].data
assert.equal(cornerUV.length,2*panelIndices.length)
assert(cornerUV.every(Number.isFinite))
assert.equal(mask.alpha.length,mask.size[0]*mask.size[1])
assert(mask.alpha.includes(0)&&mask.alpha.includes(255))

assert.deepEqual(new Set(parts.map(p=>p.door).filter(Boolean)),new Set(Object.keys(hinges)))
for(const [id,[,,close]] of Object.entries(hinges)){
 for(const [pose,opening] of [['closed',0],['ajar',15],['open',id==='D04'?160:id==='D02'||id==='D06'?130:90]]){
  const {pivot,contents}=doorAssembly(id)
  pivot.rotation.y=doorRotation(id,pose)
  const angle=T.MathUtils.radToDeg(contents.rotation.y+pivot.rotation.y)
  assert(Math.abs(close-angle-Math.sign(close)*opening)<1e-6,id+' '+pose)
 }
}

const pouf='Ottoman | matching cushion'
const upholstered=parts.filter(p=>p.upholstery==='clay-grey-melange.png')
assert.deepEqual(new Set(upholstered.map(p=>p.item)),new Set(['Lobi sofa','Lobi ottoman']))
const clay={ids:upholstered.flatMap(p=>p.ids),upholstery:upholstered[0].upholstery}
assert.equal(clay.ids.length,9)
assert(clay.ids.includes(pouf))
assert(clay.ids.every(id=>id===pouf||model.catalog[id].source==='Lobi | upholstery'))
assert.equal(readFileSync('public/'+clay.upholstery).readUInt32BE(0),0x89504e47)
const [[poufGroup,,poufCount]]=model.catalog[pouf].ranges
assert.equal(poufGroup,'lobi')
assert(poufCount>0&&poufCount<=3072)
assert.deepEqual(indexedBounds(pouf).min.toArray(),[8.44,.042,-8.743141])
assert.deepEqual(indexedBounds(pouf).max.toArray(),[9.14,.456,-7.783142])

const profiles=new Set()
for(const batch of parts){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(batch.data.positions??batch.data,3))
 mapPlywood(g,batch)
 mapFinishes(g,model,batch)
 const {grainCoord,grainResponse}=g.attributes
 if(!grainCoord)continue
 assert(!g.hasAttribute('ply'))
 assert(grainCoord.array.every(Number.isFinite),batch.key)
 for(let i=0;i<grainResponse.count;i++){
  const kind=grainResponse.getX(i)
  if(!kind)continue
  profiles.add(kind)
  assert(grainResponse.getY(i)>0)
 }
}
assert.deepEqual(profiles,new Set([1,2,3,4,5,6]))
for(const {finish,ranges} of Object.values(model.catalog)){
 if(finish)assert.equal(finish.uv.length,ranges[0][2]*2)
}

const story=indexedBounds('HAY | Story Blue pouf')
assert.deepEqual(story.min.toArray(),[2.167,.006,-6.78])
assert.deepEqual(story.max.toArray(),[2.657,.406,-6.29])
const centreZ=id=>indexedBounds(id).getCenter(new T.Vector3()).z
assert(Math.abs(centreZ(pouf)-centreZ('Lobi | Left cushion'))<1e-5)
assert(Math.abs(centreZ('HAY | Story Blue pouf')-centreZ('Forti | 180 × 200 mattress'))<1e-5)

// Traced cuts must remove occluders as well as clipping the visible surface.
{
 const {clippedGeometry}=await import('../src/pathScene.js')
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2))
 mesh.position.x=1
 mesh.updateMatrixWorld()
 const cut=new T.Plane(new T.Vector3(1,0,0),-1)
 const clipped=clippedGeometry(mesh,null,[cut])
 const {position,uv}=clipped.attributes
 for(let i=0;i<position.count;i++){
  assert(position.getX(i)>=1)
  assert.equal(uv.getX(i),position.getX(i)/2)
 }
 assert.equal(clippedGeometry(mesh,null,[new T.Plane(cut.normal,-3)]),null)
 assert.equal(mesh.geometry.index.count,6)
}

// Disabled effects must skip the framebuffer copy. Tile coordinates stay
// relative to the entire print, including the overlap on either side.
{
 const {cinematicPass}=await import('../src/cinematic.js')
 const settings={}
 let copies=0,uniforms,target,depthCalls=0
 const steps=[]
 const pass=cinematicPass({
  getDrawingBufferSize:size=>size.set(2304,2304),
  copyFramebufferToTexture(){copies++},
  setRenderTarget(value){target=value},
  render(mesh){
   uniforms=mesh.material.uniforms
   if(target)steps.push(uniforms.stepUV.value.clone())
  }
 },id=>settings[id]??0,()=>{
  depthCalls++
  return {camera:new T.OrthographicCamera(),focus:new T.Vector3(0,0,-2),depths:new T.Texture()}
 })
 pass()
 assert.equal(copies,0)
 settings.filmWarmth=-40
 pass(new T.Vector2(1920,-128))
 assert.equal(uniforms.filmWarmth.value,-.4)
 assert.deepEqual(uniforms.origin.value.toArray(),[1920,-128])
 assert.deepEqual(uniforms.extent.value.toArray(),[8192,8192])
 pass()
 assert.deepEqual(uniforms.origin.value.toArray(),[0,0])
 assert.deepEqual(uniforms.extent.value.toArray(),[2304,2304])
 assert.equal(copies,2)
 assert.equal(depthCalls,0)
 settings.focusBlur=60
 pass()
 assert.equal(depthCalls,1)
 assert.equal(target,null)
 assert.deepEqual(steps.map(s=>s.toArray()),[[1/2304,0],[0,1/2304]])
}

const sharedDesk={
 name:'Lou / bureau · été',mode:'iso',focus:'focusDesk',presentation:'isolate',
 position:[1,2,3],target:[2,1,-4],orientation:[0,0,0,1],zoom:2.35,
 fields:{lightStyle:'water',paletteSeed:'0.72',sketchTime:'440',walls:false},
 light:{instant:1798903260000,switches:{desk:false}},hiddenItems:['Chair'],points:[[0,0,1]]
}
const link=viewHash(sharedDesk)
assert.equal(decodeURIComponent(link.split('/')[1]),sharedDesk.name)
assert.deepEqual(parseView(link),sharedDesk)
assert.throws(()=>parseView('#view/desk/1.bad'))
assert.throws(()=>parseView(viewHash({...sharedDesk,position:[null]})))
assert.throws(()=>parseView(viewHash({...sharedDesk,mode:'unknown'})))
console.log('Named view URL round trip passed')
const token=link.slice(6)
const social=socialSnapshot(decodeURIComponent(token))
assert.equal(social.token,token)
const socialMarkup=sharePage(readFileSync('index.html','utf8'),social)
assert(socialMarkup.includes('property="og:image" content="https://mijnhuis.vercel.app/api/preview?preview='+token+'"'))
assert(socialMarkup.includes('property="og:url" content="https://mijnhuis.vercel.app/s?view='+token+'"'))
assert(!socialMarkup.includes('mijn-huis-45.png'))
assert.throws(()=>socialSnapshot('broken'))
assert(!sharePage(socialMarkup,{...social,name:'"><script>alert(1)</script>'}).includes('<script>alert(1)'))
