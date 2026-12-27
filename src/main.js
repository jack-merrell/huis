import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {setupLighting} from './lighting.js'
import { createLinework, surface, furnitureContours } from './linework.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {wallTest,batches,blenderColors,read,write} from './twin.js'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
const $=id=>document.getElementById(id)
const vec=(...args)=>new T.Vector3(...args)
// Request an opaque drawing buffer directly. Three creates an alpha channel
// even with alpha:false, letting the page bleed through antialiased strokes.
const context=$('view').getContext('webgl2',{antialias:true,stencil:true,alpha:false})
const renderer=new T.WebGLRenderer({canvas:$('view'),context})
const stillRatio=Math.min(3,Math.max(2,devicePixelRatio))
renderer.setPixelRatio(stillRatio)
const scene=new T.Scene()
const axonometric=new T.OrthographicCamera(-10,10,10,-10,.01,150)
const interior=new T.PerspectiveCamera(54,1,.04,150)
let camera=axonometric
const controls=new OrbitControls(camera,renderer.domElement)
controls.maxPolarAngle=Math.PI*.492
controls.minZoom=.35
controls.maxZoom=15
controls.zoomToCursor=true
renderer.localClippingEnabled=true
const plane=new T.Plane(vec(0,-1,0),1.18)
const clipping=[plane]
const parts=[]
let floorJoints
const ink=createLinework(plane)
scene.add(ink.border)
// Count oriented boundary crossings on the retained side. Each stencil draw
// reuses the visible mesh's vertex buffer, including the wall top material.
function stencilPass(side,operation){
 return new T.MeshBasicMaterial({
  side,clippingPlanes:clipping,colorWrite:false,depthWrite:false,depthTest:false,
  stencilWrite:true,stencilFunc:T.AlwaysStencilFunc,stencilZPass:operation
 })
}
const stencilMaterials=[
 stencilPass(T.BackSide,T.IncrementWrapStencilOp),
 stencilPass(T.FrontSide,T.DecrementWrapStencilOp)
]
const stencilMeshes=[]
const cap=new T.Mesh(new T.PlaneGeometry(22,22),new T.MeshBasicMaterial({
 color:0xf5f4e8,polygonOffset:true,polygonOffsetUnits:2,polygonOffsetFactor:1,side:T.DoubleSide,stencilWrite:true,stencilRef:0,stencilFunc:T.NotEqualStencilFunc
}))
const paperColor=cap.material.color.clone()
cap.renderOrder=-1
scene.add(cap)
const center=vec(5.095,0,-4.68)
const planeAxis=vec(0,0,1)

let mode='iso',measuring=false,points=[],dirty=true
const contours=[]
let blocked=()=>true
function addFurniture({positions,indices,centers,seams},batch){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices)
 geometry.setAttribute("color",new T.BufferAttribute(batch.colors,3))
 const addContour=furnitureContours(geometry,ink.border.material,seams)
 const material=surface()
 for(const center of centers){
  const piece=new T.Mesh(geometry,material)
  piece.position.fromArray(center)
  piece.userData.layer=batch.layer
  piece.userData.ids=batch.key==='doon'?[batch.ids[centers.indexOf(center)]]:batch.ids
  piece.userData.group='fixed'
  contours.push(addContour(piece))
  parts.push(piece)
  scene.add(piece)
 }
}
// Plan hinge coordinates and signed Y rotations from the exported open leaves.
const hinges={
 D02:[2.92841,-4.36,-34], D03:[2.795,-4.19818,32],
 D04:[3.59754,-3.11,-33], D05:[6.18474,-.21384,32],
 D06:[6.91786,-4.261405,-31], D07:[5.904675,-8.18617,-84]
}
let closed=false,doorPose=0,transition=null
const swings=Object.entries(hinges).map(([id,[x,z,degrees]])=>{
 const pivot=new T.Group(),contents=new T.Group()
 pivot.position.set(x,0,z)
 contents.position.copy(pivot.position).negate()
 pivot.add(contents)
 scene.add(pivot)
 return {id,pivot,contents,angle:T.MathUtils.degToRad(degrees)}
})
function setDoors(next){
 closed=next
 $('doors').textContent=closed?'Open doors':'Close doors'
 clearMeasure()
 transition={start:performance.now(),from:doorPose,to:+closed,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:650}
}
$('doors').onclick=()=>setDoors(!closed)
function animateDoors(){
 if(!transition)return
 const {start,from,to,duration}=transition
 const t=duration?Math.min(1,(performance.now()-start)/duration):1
 doorPose=T.MathUtils.lerp(from,to,t*t*(3-2*t))
 for(const {pivot,angle} of swings)pivot.rotation.y=doorPose*angle
 ink.trace(cap.visible)
 dirty=true
 if(t===1)transition=null
}
// Hall cupboard and WC. Dimensions in mm, measured from the model's plan origin.
// Keep these estimates separate from the imported geometry.
function serviceDetails(model){
 const positions=[],indices=[],colors=[],ids=[]
 const cream=[.88,.86,.81],metal=[.42,.43,.45],copper=[.48,.19,.08],red=[.46,.034,.022]
 const circle=(x,y,z,r,d=r)=>Array.from({length:32},(_,i)=>{
  const t=i*Math.PI/16
  return [x+r*Math.cos(t),y+d*Math.sin(t),z]
 })
 function loft(name,color,rows,loop=false){
  ids.push(name)
  const start=positions.length/3,n=rows[0].length
  for(const row of rows)for(const [x,y,z] of row){
   positions.push(x/1000,z/1000,-y/1000)
   colors.push(...color)
  }
  const last=start+n*(rows.length-1)
  for(let j=start;j<last+(loop?n:0);j+=n){
   const k=j===last?start:j+n
   for(let i=0;i<n;i++){
    const b=(i+1)%n
    indices.push(j+i,j+b,k+b,j+i,k+b,k+i)
   }
  }
  if(!loop)for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,last,last+i,last+i+1)
 }
 function box(name,c,x,y,z,w,d,h){
  loft(name,c,[z-h/2,z+h/2].map(a=>[[x-w/2,y-d/2,a],[x+w/2,y-d/2,a],[x+w/2,y+d/2,a],[x-w/2,y+d/2,a]]))
 }
 function pipe(name,c,x,y,z,height,r){
  loft(name,c,[circle(x,y,z,r),circle(x,y,z+height,r)])
 }
 // Front faces the hallway (+X).
 box('Boiler',cream,5660,1820,1490,350,444,732)
 box('Service cover',cream,5839,1820,1420,8,436,556)
 box('Controls',metal,5846,1820,1175,8,263,45)
 box('Display',[.04,.05,.06],5851,1820,1175,4,76,30)
 box('Label',cream,5848,1660,1660,9,103,310)
 for(const z of [1525,1730,1790])box('Label stripe',red,5854,1660,z,3,100,10)
 for(const y of [1740,1910]){
  pipe('Flue',cream,5650,y,1856,574,59)
  for(const z of [1860,2110,2375])pipe('Collar',metal,5650,y,z,34,65)
 }
 for(let i=0;i<5;i++){
  const y=1665+72*i,z=325+93*i
  pipe('Supply',i===2?cream:copper,5650,y,z,1124-z,11)
  pipe('Coupler',metal,5650,y,1025,45,17)
  box('Valve',i%2?metal:red,5670,y,1044,45,12,13)
  box('Return',copper,5564,y,z,172,20,20)
 }
 loft('Expansion vessel',metal,[[120,48],[138,101],[180,132],[442,132],[480,96],[505,38]].map(([z,r])=>circle(5720,2010,z,r)))
 pipe('Vessel seam',metal,5720,2010,299,12,136)
 pipe('Vessel neck',red,5720,2010,504,72,50)
 pipe('Vessel supply',copper,5720,2010,576,548,10)
 for(const x of [5780,5804,5828]){
  loft('Coiled hose',[.62,.39,.025],Array.from({length:36},(_,i)=>{
   const a=i*Math.PI/18
   return circle(0,0,0,9).map(([dx,dr])=>[x+dx,2010+(99+dr)*Math.cos(a),820+(180+dr)*Math.sin(a)])
  }),true)
 }
 // Continuous profiles keep the bowl and seat silhouettes visible at every angle.
 const oval=([z,r,d])=>circle(5688,928,z,r,d)
 const ceramic=[.96,.95,.92]
 loft('WC bowl',ceramic,[[0,120,164],[20,120,164],[170,102,138],[220,112,159],[310,160,222],[365,175,241],[386,175,241],[386,141,198],[345,136,186],[245,73,104],[210,48,58]].map(oval))
 loft('WC seat',cream,[[394,168,232],[401,175,239],[419,171,236],[425,160,222],[425,112,163],[418,106,157],[395,111,163]].map(oval),true)
 for(const x of [5588,5788])box('Seat hinge',metal,x,1100,391,20,32,14)
 pipe('Trap',metal,5688,928,210,4,41)
 // Small wall basin. A flatter rear edge leaves room for the offset tap.
 const basinRing=(x,z,w,d)=>circle(0,0,0,1).map(([u,v])=>[
  x+d*Math.sign(u)*Math.abs(u)**(u<0 ? .33 : .75),392+w*Math.sign(v)*Math.abs(v)**.52,z
 ])
 loft('WC hand basin',ceramic,[
  [5299,679,56,49],[5299,702,102,84],[5301,755,163,136],
  [5302,799,178,144],[5302,809,176,142],[5303,812,172,139],
  [5325,812,144,96],[5325,805,139,92],[5325,769,130,86],
  [5320,724,81,52],[5315,713,33,26]
 ].map(args=>basinRing(...args)))
 loft('Basin overflow',[.045,.043,.04],[5231,5238].map(x=>
  circle(0,0,0,6).map(([u,v])=>[x,392+u,784+v])))
 pipe('Basin waste',metal,5315,392,713,3,19)
 pipe('WC drain pipe',cream,5300,392,0,682,20)
 pipe('Waste collar',cream,5300,392,614,65,31)
 pipe('Pillar tap',metal,5198,502,812,111,15)
 pipe('Tap base',metal,5198,502,812,9,23)
 pipe('Tap knob',metal,5198,502,918,24,22)
 const spout=Array.from({length:13},(_,i)=>{
  const a=i*Math.PI/24
  return circle(0,0,0,9,9).map(([u,v])=>[5198+82*Math.sin(a)+u*Math.sin(a),502-v,872+30*Math.cos(a)+u*Math.cos(a)])
 })
 loft('Tap spout',metal,spout)

 // IKEA PS 2026 406.227.90. Local horizontal runs along the basin wall.
 const blue=[.064,.184,.326],stone=[.66,.63,.57]
 box('PS red upright',[.29,.035,.04],5172,304,1374,34,84,208)
 box('PS stone shelf',stone,5210,392,1276,110,260,12)
 box('PS stone backing',stone,5163,433,1327,12,176,100)
 const outline=[[-97,-50],[-78,-78],[-22,-115],[39,-139],[70,-132],[94,-82],
  [100,-18],[91,54],[58,121],[14,136],[-43,107],[-89,63],[-98,21]]
 function mirrorRing(x,scale){
  const points=[]
  outline.forEach(([y,z],i)=>{
   const n=outline.length,prev=outline[(i+n-1)%n],next=outline[(i+1)%n]
   for(let j=0;j<8;j++){
    const t=j/8,a=(1-t)**2/2,b=t*t/2
    points.push([x,392+scale*(a*prev[0]+(1-a-b)*y+b*next[0]),
     1431+scale*(a*prev[1]+(1-a-b)*z+b*next[1])])
   }
  })
  return points
 }
 loft('PS blue edge',blue,[mirrorRing(5190,1),mirrorRing(5200,1)])
 loft('PS mirror',[.61,.75,.81],[mirrorRing(5200,.974),mirrorRing(5202,.974)])
 for(const y of [378,406])pipe('PS hanging loop',blue,5195,y,1550,84,2)
 loft('PS loop crown',blue,Array.from({length:17},(_,i)=>{
  const a=i*Math.PI/16
  return circle(0,0,0,2).map(([u,v])=>[5195+u,392+(14+v)*Math.cos(a),1634+(14+v)*Math.sin(a)])
 }))

 // Chrome holder on the return wall to the left of the basin.
 const cross=(x,r)=>circle(0,0,0,r).map(([u,v])=>[x,264+u,638+v])
 loft('Paper roll',cream,[cross(5540,53),cross(5646,53),cross(5646,19),cross(5540,19)],true)
 loft('Roll spindle',metal,[cross(5527,7),cross(5658,7)])
 box('Roll bracket',metal,5658,222,638,12,92,12)
 box('Roll wall plate',metal,5658,186,638,42,10,42)
 box('Paper tail',cream,5593,317,594,105,1,88)
 // Tile solids join the clipped architecture batch. Keep the doorway clear.
 const wall=model.wall08,start=wall.length/3
 function tile(x,y,z,w,d,h){
  const corners=Array.from({length:8},(_,i)=>[
   (x+(i&1?w:0))/1000,(z+(i&4?h:0))/1000,-(y+(i&2?d:0))/1000
  ])
  for(const [a,b,c,d] of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[1,3,7,5],[3,2,6,7],[2,0,4,6]]){
   wall.push(...corners[a],...corners[b],...corners[c],...corners[a],...corners[c],...corners[d])
  }
 }
 for(let row=0;row<8;row++){
  const z=150*row+1
  for(let i=0;i<4;i++){
   tile(5150,173+i*301.5,z,8,299.5,148)
   for(const y of [172.27,1370.16])tile(5159+i*242.5,y,z,240.5,8,148)
  }
  tile(6128.94,1082,z,8,287,148)
 }
 const count=wall.length/3-start
 model.catalog['WC | warm ceramic tiles']={layer:'architecture',source:'WC photo',accuracy:'estimated',
  ranges:[['wall08',start,count]],tints:{wall08:[[count,.64,.535,.388]]}}
 // Remove obsolete triangles and rebase remaining ranges in each affected batch.
 for(const id of ['CV  Equipment envelope','WC  Pedestal','WC  Pan & seat','WC  Pan & seat | drain','WC  Handbasin','WC  Handbasin | drain','WC  Mixer']){
  const entry=model.catalog[id]
  if(!entry)continue
  for(const [key,start,count] of entry.ranges){
   model[key].splice(start*3,count*3)
   for(const item of Object.values(model.catalog))for(const run of item.ranges){
    if(run[0]===key&&run[1]>start)run[1]-=count
   }
  }
  delete model.catalog[id]
 }
 return [{positions,indices,centers:[[0,0,0]]},{ids,layer:'equipment',colors:new Float32Array(colors)}]
}

async function load(){
 const model=await fetch('./model.json?format=2').then(r=>r.json())
 addFurniture(...serviceDetails(model))
 // Preserve the source name as a stable key across layer splits and exports.
 scene.userData.objects=model.catalog
 scene.userData.units='m'
 scene.userData.dimensions={
  plan:{width:10.19,depth:9.36,height:2.43,source:'floor plan'},
  'Table | eased edge':{width:1.8,depth:.9,source:'owner confirmed'},
  'HOVET | mirror':{width:.78,height:1.96,depth:.06,source:'IKEA overall'},
  'VARMBLIXT | orange ring':{diameter:.30,depth:.11,source:'IKEA overall'}
 }
 blocked=wallTest(model.wall01)
 for(const batch of batches(model)){
  const {key,data:values,ids,layer}=batch
  batch.colors=blenderColors(model,batch)
  if(values.indices){addFurniture(values,batch);continue}
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(values,3))
  const material=surface()
  // Keep the second row of windows behind the balcony faintly visible.
  if(batch.glazing)Object.assign(material,{transparent:true,opacity:.68,depthWrite:false,side:T.FrontSide})
  // The slope bias used for edge visibility can exceed a 6 mm rug at a
  // distance. Keep the floor joints depth-tested behind the rug instead.
  if(ids.some(id=>/^(TIDTABELL|TESAMMANS|STOCKHOLM)/.test(id)))material.polygonOffsetFactor=0
  const mesh=new T.Mesh(geo,material)
  const parent=swings.find(s=>s.id===batch.door)?.contents||scene
  mesh.userData={ids,layer,door:batch.door,textile:model.catalog[ids[0]].textile,wool:model.catalog[ids[0]].wool}
  if(mesh.userData.textile){
   const tones=model.catalog[ids[0]].ink
   geo.setAttribute('color',new T.Float32BufferAttribute(tones.flatMap(t=>Array(9).fill(1-t)),3))
   material.vertexColors=true
  }
  mesh.userData.group=key.slice(0,-2)
  const isWall=mesh.userData.group==='wall'
  if(isWall){
   material.clippingPlanes=clipping
   for(const pass of stencilMaterials){
    const mask=new T.Mesh(geo,pass)
    mask.renderOrder=-2
    stencilMeshes.push(mask)
    parent.add(mask)
   }
  }
  // The two interlocking wool colours already define the weave boundaries.
  if(key==='fixed26'||key==='fixed27')mesh.userData.weave=key==='fixed26'?'dark':'light'
  else if(key==='floor'){
   mesh.userData.group='floor'
   floorJoints=ink.floorFinish(mesh,ids.map(id=>model.catalog[id].finish))
  }else if(ids[0]==='Compass 260 | cord'){
   // Round cords have no longitudinal crease. Keep a stroke at subpixel scales.
   mesh.userData.cord=true
   geo.computeBoundingBox()
   const box=geo.boundingBox, center=box.getCenter(new T.Vector3())
   mesh.add(ink.guide([center.clone().setY(box.min.y),center.setY(box.max.y)]))
  }else if(ids[0]==='Compass 260 | Pompeian red'||ids[0]==='Compass 260 | canopy'){
   const indexed=mergeVertices(geo,1e-6)
   contours.push(furnitureContours(indexed,ink.border.material)(mesh))
  }else ink.outline(mesh)
  if(batch.colors)geo.setAttribute("color",new T.BufferAttribute(batch.colors,3))
  parent.add(mesh)
  parts.push(mesh)
 }
 lights.prepare(parts)
 applyStyle()
 updateLayers()
}
const presets={iso:2430,plan:1180,fps:2430}
function resetSection(){
 $('cutRow').hidden=mode!=='iso'
 $('follow').checked=mode==='iso'
 $('height').value=presets[mode]
 $('tilt').value=0
 $('bearing').value=0
 $('roof').checked=mode==='fps'
 $('section').hidden=mode==='fps'
}
// Project the view direction onto the floor so orbit elevation never tilts the cut.
const viewNormal=vec(0,0,-1)
function followView(){
 return mode==='iso' && $('follow').checked && !$('roof').checked
}
function cutDirection(){
 const dx=controls.target.x-camera.position.x,dz=controls.target.z-camera.position.z
 if(Math.hypot(dx,dz)>1e-7)viewNormal.set(dx,0,dz).normalize()
 return viewNormal
}
function updateLayers(){
 const height=Number($('height').value)
 const tilt=T.MathUtils.degToRad(Number($('tilt').value))
 const bearing=T.MathUtils.degToRad(Number($('bearing').value))
 const roof=$('roof').checked
 const auto=followView()
 const full=!auto && (roof||(height===2430&&!tilt))
 center.y=height/1000
 const normal=auto?cutDirection():vec(Math.sin(tilt)*Math.cos(bearing),-Math.cos(tilt),Math.sin(tilt)*Math.sin(bearing))
 plane.setFromNormalAndCoplanarPoint(normal,center)
 if(full)plane.set(vec(0,-1,0),3)
 cap.position.copy(center)
 cap.quaternion.setFromUnitVectors(planeAxis,plane.normal)
 cap.visible=!full&&(height>0||tilt>0)
 if(floorJoints)floorJoints.visible=$('joints').checked
 for(const mesh of stencilMeshes)mesh.visible=cap.visible
 for(const mesh of parts){
  if(mesh.userData.group==='roof')mesh.visible=roof
  if(mesh.userData.group==='wall')mesh.visible=full||cap.visible
 }
 for(const mesh of parts){
  const layer=mesh.userData.layer
  if(layer!=='architecture')mesh.visible=$(layer).checked
 }
 sync()
 ink.trace(cap.visible)
 dirty=true
}
function editPlane(){
 $('roof').checked=false
 clearMeasure()
 updateLayers()
}
$('section').oninput=e=>{
 if(e.target.type==='number')return
 if(e.target===$('follow') && $('follow').checked)resetSection()
 else $('follow').checked=false
 editPlane()
}
$('reset').onclick=()=>{resetSection();editPlane()}
function line(a,b){
 const perp=vec(-(b.z-a.z),0,b.x-a.x).normalize().multiplyScalar(.105)
 const ends=[a,b]
 for(const p of [a,b]) ends.push(p.clone().sub(perp),p.clone().add(perp))
 const obj=ink.guide(ends)
 scene.add(obj)
 return obj
}
function label(text,cls=''){
 const el=document.createElement('div')
 el.textContent=text
 el.className='annotation '+cls
 $('labels').append(el)
 return el
}
const stage=$('stage')
let widthPx, heightPx
function project(p){
 const v=p.clone().project(camera)
 return new T.Vector2((v.x+1)*widthPx/2,(1-v.y)*heightPx/2)
}
function place(el,p,angle=0){
 el.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) rotate('+angle+'rad)'
}
const dimensions=[
 [vec(0,0,.92),vec(10.19,0,.92),'10.19 m'],
 [vec(-1.12,0,0),vec(-1.12,0,-9.36),'9.36 m']
].map(([a,b,text])=>({a,b,el:label(text),obj:line(a,b)}))
const rooms=[['Living room',8,6.55],['Balcony bedroom',2.4,6.5],['Bedroom',1.38,2.1],['Bath',3.88,1.9],['Kitchen',8.7,2.1],['Hall',6.6,2.9],['Balcony',4.42,9.12],['Storage',3.86,.43],['WC',5.63,.63]].map(([text,x,y])=>{
 const el=label(text,'room')
 el.dataset.roomId=text.toLowerCase().replaceAll(' ','-')
 return [el,vec(x,.18,-y)]
})
function applyStyle(){
 const paper=$('paper').value
 const color=$('ink').value
 const stroke=Number($('stroke').value)
 document.documentElement.style.setProperty('--paper',paper)
 document.documentElement.style.setProperty('--ink',color)
 $('paperCode').value=paper.toUpperCase()
 $('inkCode').value=color.toUpperCase()
 sync()
 paperColor.set(paper)
 for(const mesh of parts){
  const baseColor=mesh.userData.paperColor??mesh.material.color
  baseColor.set(mesh.userData.cord?color:paper)
  if(mesh.userData.weave==='dark')baseColor.lerp(new T.Color(color),.59)
 }
 ink.setStyle(color,stroke,paper)
 dirty=true
}
$('appearance').oninput=applyStyle
$('resetStyle').onclick=()=>{
 for(const id of ['paper','ink','stroke']) $(id).value=$(id).defaultValue
 applyStyle()
}
function draw(){
 dirty=false
 camera.updateMatrixWorld()
 if(followView() && plane.normal.distanceToSquared(cutDirection())>1e-14){
  updateLayers()
  dirty=false
 }
 for(const refresh of contours)refresh(camera)
 for(const d of dimensions){
  const [a,b]=[project(d.a),project(d.b)]
  let angle=Math.atan2(b.y-a.y,b.x-a.x)
  if(Math.abs(angle)>Math.PI/2)angle+=Math.PI
  d.obj.visible=!document.body.classList.contains('clean')&&$('dims').checked&&mode!=='fps'&&a.distanceTo(b)>100
  d.el.hidden=!d.obj.visible
  place(d.el,a.lerp(b,.5),angle)
 }
 for(const [el,p] of rooms){
  el.hidden=!$('names').checked||$('roof').checked||mode==='fps'
  place(el,project(p))
 }
 const perspective=camera.isPerspectiveCamera
 document.querySelector('.scale').hidden=perspective
 const focalPixels=heightPx*camera.zoom/(2*Math.tan(T.MathUtils.degToRad(interior.fov)/2))
 const ppm=perspective?focalPixels/camera.position.distanceTo(controls.target):widthPx*camera.zoom/(camera.right-camera.left)
 const scale=[5,2,1,.5,.2,.1,.05,.02,.01].find(k=>k*ppm<=110)||.01
 $('scale').style.width=scale*ppm+'px'
 $('units').textContent=scale>=1?scale+' m':scale*1000+' mm'
 if(points.length===2) place(distance,project(points[0]).lerp(project(points[1]),.5))
 for(const marker of markers){
  const depth=-marker.position.clone().applyMatrix4(camera.matrixWorldInverse).z
  marker.scale.setScalar(perspective?5*Math.max(.04,depth)/focalPixels:5/ppm)
 }
 instruments()
 if(grid?.visible){
  grid.position.set(Math.round(controls.target.x),.012,Math.round(controls.target.z))
  grid.material.uniforms.zoom.value=camera.zoom
 }
 lights.update(paperColor)
 lights.tintSection(cap.material.color,paperColor,plane.normal)
 renderer.render(scene,camera)
}
function resize(){
 widthPx=stage.clientWidth
 heightPx=stage.clientHeight
 renderer.setSize(widthPx,heightPx)
 const ratio=widthPx/heightPx
 if(camera.isPerspectiveCamera){
  camera.aspect=ratio
  camera.fov=+$('fov').value
  camera.updateProjectionMatrix()
  dirty=true
  return
 }
 const width=mode==='plan'?Math.max(13.6,15.5*ratio):Math.max(16.9,14.5*ratio)
 camera.left=-width/2
 camera.right=width/2
 camera.top=width/ratio/2
 camera.bottom=-camera.top
 camera.updateProjectionMatrix()
 dirty=true
}
function setView(next){
 stop()
 if(measuring)toggleMeasure()
 const changed=mode!==next
 mode=next
 const fps=mode==='fps',iso=mode==='iso'
 document.body.classList.toggle('fps',fps)
 for(const id of ['walk','stick'])$(id).hidden=!fps
 for(const id of ['orbit','snap'])$(id).hidden=!iso
 for(const id of ['minus','plus'])$(id).hidden=fps
 for(const id of ['roof','dims','names','grid','dots'])$(id).parentElement.hidden=fps
 if(changed||fps){
  resetSection()
  $('names').checked=mode==='plan'
 }
 camera=fps?interior:axonometric
 controls.enabled=!fps
 controls.object=camera
 controls.target.set(5.16,.78,-4.83)
 controls.enableRotate=iso
 controls.mouseButtons.LEFT=iso?T.MOUSE.ROTATE:T.MOUSE.PAN
 controls.touches.ONE=iso?T.TOUCH.ROTATE:T.TOUCH.PAN
 camera.zoom=1
 if(fps){
  camera.position.set(8.185,+$('eye').value/1000,-5.91)
  camera.rotation.order='YXZ'
  camera.lookAt(9.25,1.115,-3.53)
 }else{
  camera.position.copy(controls.target).add(iso?vec(-9,16,17):vec(0,22,.0001))
  controls.update()
 }
 resize()
 updateLayers()
 updateGrid()
 document.querySelectorAll('[data-view]').forEach(b=>{
  b.classList.toggle('active',b.dataset.view===mode)
  b.setAttribute('aria-pressed',b.dataset.view===mode)
 })
}
const ray=new T.Raycaster()
const distance=label('','distance')
const red=new T.MeshBasicMaterial({color:0x252525,depthTest:false})
const markers=[0,1].map(()=>{const m=new T.Mesh(new T.SphereGeometry(1),red);m.renderOrder=10;scene.add(m);return m})
const measureLine=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({depthTest:false,color:0x252525}))
measureLine.renderOrder=9
scene.add(measureLine)
function clearMeasure(){
 points=[]
 distance.hidden=true
 markers.forEach(m=>m.visible=false)
 measureLine.visible=false
 $('message').textContent='Pick a starting point'
 dirty=true
}
function toggleMeasure(){
 stop()
 measuring=!measuring
 if(measuring && narrow.matches)panel(false)
 $('measure').setAttribute('aria-pressed',measuring)
 $('prompt').hidden=!measuring
 $('view').classList.toggle('measuring',measuring)
 clearMeasure()
}
let down
$('view').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]})
$('view').addEventListener('pointerup',e=>{
 if(!measuring||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
 const rect=stage.getBoundingClientRect()
 const pointer=new T.Vector2(e.clientX-rect.left,e.clientY-rect.top)
 ray.setFromCamera({x:pointer.x/widthPx*2-1,y:1-pointer.y/heightPx*2},camera)
 const hits=ray.intersectObjects(parts.filter(o=>o.visible),false)
 const wall=h=>h.object.userData.group==='wall'
 const hit=hits.find(h=>!wall(h)||plane.distanceToPoint(h.point)>=0)
 // A cut face has no triangles. Detect a solid at the plane by counting
 // wall entries and exits before the ray crosses the section.
 const cutPoint=cap.visible&&ray.ray.intersectPlane(plane,vec())
 if(cutPoint){
  const limit=cutPoint.distanceTo(ray.ray.origin)
  let winding=0
  for(const h of hits){
   if(h.distance>=limit)break
   if(wall(h))winding+=Math.sign(h.face.normal.dot(ray.ray.direction))
  }
  if(winding&&(!hit||limit<hit.distance)){
   pick(cutPoint)
   return
  }
 }
 if(!hit)return
 const p=hit.point.clone()
 const vertices=hit.object.geometry.attributes.position
 let nearest=9
 for(const i of [hit.face.a,hit.face.b,hit.face.c]){
  const corner=vec().fromBufferAttribute(vertices,i).applyMatrix4(hit.object.matrixWorld)
  const d=project(corner).distanceTo(pointer)
  if(wall(hit)&&plane.distanceToPoint(corner)<0)continue
  if(d<nearest){nearest=d;p.copy(corner)}
 }
 pick(p)
})
function pick(p){
 if(points.length===2)clearMeasure()
 if(mode==='plan')p.y=1.19
 const m=markers[points.length]
 m.visible=true
 m.position.copy(p)
 points.push(p)
 $('message').textContent='Pick the end point'
 if(points.length===2){
  measureLine.geometry.dispose()
  measureLine.geometry=new T.BufferGeometry().setFromPoints(points)
  measureLine.visible=true
  distance.hidden=false
  distance.textContent=Math.round(points[0].distanceTo(p)*1000)+' mm'
  $('message').textContent=distance.textContent+' · '+(mode==='plan'?'Plan':'3D')
 }
 dirty=true
}
const narrow=matchMedia('(max-width:800px), (pointer:coarse)')
const canvas=$('view'),keys=new Set(),stick=$('stick')
let drag=null,joy=[0,0],snap=null,grid=null
function panel(open){
 document.body.classList.toggle('open',open)
 $('openPanel').setAttribute('aria-expanded',open)
}
canvas.ondblclick=()=>{if(document.body.classList.contains('clean'))clean()}
canvas.addEventListener('pointerdown',()=>{
 if(document.body.classList.contains('clean')&&narrow.matches)clean()
})
function clean(){
 document.body.classList.toggle('clean')
 dirty=true
 if(document.body.classList.contains('clean')&&measuring)toggleMeasure()
}
$('clean').onclick=clean
$('openPanel').onclick=()=>panel(true)
$('hidePanel').onclick=()=>panel(false)
narrow.onchange=()=>panel(!narrow.matches)
panel(!narrow.matches)
const rows=[...document.querySelectorAll('[data-range]')]
for(const row of rows){
 const [id,name,min,max,step,value,unit]=row.dataset.range.split(' ')
 row.className='row'
 const title=name.replaceAll('_',' ')
 const attrs='min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"'
 row.innerHTML='<label for="'+id+'">'+title+'</label><input type="range" id="'+id+'" '+attrs+'><span><input aria-label="'+title+' in '+unit+'" type="number" '+attrs+'>'+unit+'</span>'
 const slider=$(id),num=row.querySelector('input[type=number]')
 num.onkeydown=e=>{if(e.key==='Enter')num.blur()}
 num.onchange=()=>{
  if(num.value!=='')slider.value=num.value
  num.value=slider.value
  slider.dispatchEvent(new Event('input',{bubbles:true}))
  sync()
 }
}
function sync(){
 for(const row of rows){
  const [s,n]=row.querySelectorAll('input')
  s.style.setProperty('--fill',(s.value-s.min)/(s.max-s.min)*100+'%')
  if(document.activeElement!==n)n.value=(+s.value).toFixed(s.step.split('.')[1]?.length||0)
 }
 $('section').hidden=$('roof').checked||mode==='fps'
}
const prefs=['lightStyle','eye','pace','fov','speed','reverse','xyz','stroke','paper','ink','grid','dots','joints','dims','lighting','equipment','furniture']
const get=id=>$(id).type==='checkbox'?$(id).checked:$(id).value
const snapshot=ids=>Object.fromEntries(ids.map(id=>[id,get(id)]))
function restore(ids,state){
 for(const id of ids)if(id in state)$(id)[$(id).type==='checkbox'?'checked':'value']=state[id]
}
const initial=snapshot(prefs)
if(narrow.matches)$('hint').textContent='Pad to walk · Drag to look'
$('remember').checked=read('remember',true)
if(get('remember')){
 const saved=read('preferences',{})
 if(!('joints' in saved)&&saved.paper?.toLowerCase()==='#e6e5d5')delete saved.paper
 if(!('dots' in saved)){
  if(Number(saved.stroke)===.7)delete saved.stroke
  if(saved.dims===true)delete saved.dims
 }
 restore(prefs,saved)
}
function persist(){
 write('remember',get('remember'))
 write('preferences',get('remember')?snapshot(prefs):{})
}
function updateGrid(){
 const step=+$('grid').value
 if(!grid){
  // Sample an aligned floor lattice analytically, without allocating points at every intersection.
  const material=new T.ShaderMaterial({
   uniforms:{spacing:{value:1},dots:{value:false},zoom:{value:1},ratio:{value:stillRatio}},
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec2 world;
    void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     world=p.xz;
     gl_Position=projectionMatrix*viewMatrix*p;
     gl_Position.z=clamp(gl_Position.z,-.99999,.99999);
    }`,
   fragmentShader:`
    varying vec2 world;
    uniform float spacing,ratio,zoom;
    uniform bool dots;
    void main(){
     vec2 uv=world/spacing;
     vec2 delta=fract(uv+.5)-.5;
     mat2 grad=mat2(dFdx(uv),dFdy(uv));
     vec2 scale=max(fwidth(uv),vec2(.000001));
     vec2 lines=abs(delta)/scale;
     float mask=1.-smoothstep(.05,.95,min(lines.x,lines.y));
     if(dots){
      vec2 px=abs(inverse(grad)*delta);
      float size=(spacing>.5?3.:2.)*ratio*mix(.65,1.,smoothstep(1.,2.,zoom));
      mask=1.-smoothstep(size*.5-.5,size*.5+.5,max(px.x,px.y));
     }
     float fade=1.-smoothstep(.28,.8,max(scale.x,scale.y));
     gl_FragColor=vec4(vec3(dots?.133:.267),mask*fade*(spacing>.5?.17:.075));
    }`
  })
  grid=new T.Mesh(new T.PlaneGeometry(16384,16384),material)
  grid.rotation.x=-Math.PI/2
  grid.frustumCulled=false
  scene.add(grid)
 }
 grid.material.uniforms.spacing.value=step||1
 grid.material.uniforms.dots.value=get('dots')
 grid.visible=step>0&&mode!=='fps'
 dirty=true
}
$('controls').oninput=e=>{
 if(e.target.type==='number')return
 sync()
 if(mode==='fps'){
  camera.position.y=+$('eye').value/1000
  camera.fov=+$('fov').value
  camera.updateProjectionMatrix()
 }
 dirty=true
}
$('controls').onchange=persist
$('resetStyle').addEventListener('click',persist)
$('settings').onchange=e=>{
 if(e.target.id==='dots'&&get('dots')&&!+get('grid'))$('grid').value='0.1'
 clearMeasure();updateLayers();updateGrid()
}
$('defaults').onclick=()=>{
 lights.reset();restore(prefs,initial);setDoors(false)
 $('remember').checked=true
 setView('iso');resetSection();$('names').checked=false
 applyStyle();updateLayers();persist()
}
$('measure').onclick=$('close').onclick=toggleMeasure
$('clear').onclick=clearMeasure
for(const button of document.querySelectorAll('.localReset')){
 button.addEventListener('click',event=>event.preventDefault())
}
$('fit').onclick=()=>{
 restore(['speed','eye','pace','fov'],initial)
 setView(mode)
 persist()
}
$('resetLayers').onclick=()=>{
 restore(['joints','furniture','lighting','equipment','dims','grid','dots'],initial)
 $('roof').checked=mode==='fps'
 $('names').checked=mode==='plan'
 updateLayers()
 updateGrid()
 persist()
}
$('resetSettings').onclick=()=>{
 restore(['xyz','reverse'],initial)
 $('remember').checked=true
 dirty=true
 persist()
}
$('resetDraft').onclick=()=>{ $('title').value='' }
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
 setView(b.dataset.view)
 if(narrow.matches)panel(false)
 canvas.focus()
})
function stop(){
 snap=null
 $('spin').checked=false
 keys.clear()
 drag=null
 releaseStick()
}
function spin(next=!get('spin')){
 if(mode!=='iso')return
 if(measuring)toggleMeasure()
 stop()
 $('spin').checked=next
}
$('spin').onchange=()=>spin(get('spin'))
$('snap').onclick=()=>{
 if(mode!=='iso')return
 stop()
 const a=controls.getAzimuthalAngle(),p=controls.getPolarAngle(),q=Math.PI/4
 snap={a,p,delta:(Math.round((a-q)/(2*q))*2+1)*q-a,start:performance.now(),radius:camera.position.distanceTo(controls.target)}
}
for(const [key,factor] of [['plus',1.24],['minus',1/1.24]])$(key).onclick=()=>{
 stop()
 camera.zoom=T.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom)
 camera.updateProjectionMatrix()
 dirty=true
}
controls.addEventListener('start',stop)
controls.addEventListener('change',()=>dirty=true)
addEventListener('resize',resize)
const balconyBearing=164
const lights=setupLighting(scene,renderer,balconyBearing,()=>{dirty=true})
$('resetLighting').onclick=()=>{lights.reset();sync();persist()}
const directions=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
$('ticks').innerHTML=Array.from({length:72},(_,i)=>i?'<path stroke="currentColor" stroke-width="'+(i%18?1:2)+'" transform="rotate('+5*i+')" d="M0 -33v'+(i%18?i%3?2:5:8)+'"/>':'').join('')
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Amsterdam',hour:'2-digit',minute:'2-digit',second:'2-digit'})
function tick(){$('clock').textContent=clock.format(new Date())}
tick();setInterval(tick,1000)
function instruments(){
 const v=camera.getWorldDirection(vec())
 const angle=mode==='plan'?0:T.MathUtils.radToDeg(Math.atan2(v.x,-v.z))
 const bearing=(angle+balconyBearing+360)%360
 const deg=n=>String(Math.round(n+360)%360).padStart(3,'0')+'°'
 $('heading').textContent=deg(bearing)+' '+directions[Math.round(bearing/22.5)%16]
 $('rose').setAttribute('transform','rotate('+(-bearing)+')')
 $('az').textContent=deg(angle)
 $('el').textContent=Math.round(-T.MathUtils.radToDeg(Math.asin(T.MathUtils.clamp(v.y,-1,1))))+'°'
 $('coords').hidden=!get('xyz')
 const {x,y,z}=camera.position
 $('coords').textContent='XYZ '+[x,-z,y].map(n=>Math.round(n*1000)).join(' ')+' mm'
}
$('controls').addEventListener('change',e=>{
 if(e.target.type==='range'||e.target.tagName==='SELECT')e.target.blur()
})
const moves=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 if(k==='escape'){
  stop()
  if(measuring)toggleMeasure()
  else if(document.body.classList.contains('clean'))clean()
  else panel(false)
  document.activeElement.blur()
  return
 }
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input:not([type=checkbox]),select,textarea'))return
 if(mode==='fps'&&moves.includes(k)){
  e.preventDefault()
  if(!measuring)keys.add(k)
  return
 }
 if(e.repeat)return
 if(k==='h')clean()
 if(k==='r')setView(mode)
 if(k==='a')spin()
 if(k==='s')$('snap').click()
 if(k==='m'){document.body.classList.remove('clean');toggleMeasure()}
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
canvas.addEventListener('pointerdown',e=>{
 canvas.focus()
 if(mode!=='fps'||measuring)return
 canvas.setPointerCapture(e.pointerId)
 drag=e
})
canvas.addEventListener('pointermove',e=>{
 if(e.pointerId!==drag?.pointerId)return
 camera.rotation.y-=(e.clientX-drag.clientX)*.004
 camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-(e.clientY-drag.clientY)*.004,-1.48,1.48)
 drag=e
 dirty=true
})
canvas.onlostpointercapture=()=>drag=null
function releaseStick(){
 joy=[0,0]
 stick.firstElementChild.style.transform=''
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId)||measuring)return
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 const length=Math.max(32,Math.hypot(x,y))
 joy=[x/length,-y/length]
 stick.firstElementChild.style.transform='translate('+joy[0]*32+'px,'+(-joy[1]*32)+'px)'
}
stick.onlostpointercapture=releaseStick
function walk(dt){
 const key=(a,b)=>Number(keys.has(a)||keys.has(b))
 const f=key('w','arrowup')-key('s','arrowdown')+joy[1],r=key('d','arrowright')-key('a','arrowleft')+joy[0]
 if(!f&&!r)return
 const t=camera.rotation.y,pos=camera.position
 const step=dt*get('pace')*(keys.has('shift')?1.8:1)/Math.max(1,Math.hypot(f,r))
 const dx=(r*Math.cos(t)-f*Math.sin(t))*step,dz=(-f*Math.cos(t)-r*Math.sin(t))*step
 const count=Math.ceil(step/.04)
 for(let i=0;i<count;i++){
  if(!blocked(pos.x+dx/count,pos.z))pos.x+=dx/count
  if(!blocked(pos.x,pos.z+dz/count))pos.z+=dz/count
 }
 dirty=true
}
const bookmarks=read('views',[])
const fields=['height','tilt','bearing','follow','roof','names','dims','eye','fov']
function showViews(){
 $('list').replaceChildren()
 bookmarks.forEach((v,i)=>{
  const row=document.createElement('div'),go=document.createElement('button'),remove=document.createElement('button')
  go.textContent=v.name
  go.onclick=()=>{
   setView(v.mode);setDoors(v.closed??false)
   restore(fields,v.fields)
   camera.position.fromArray(v.position)
   camera.zoom=v.zoom
   if(mode==='fps')camera.quaternion.fromArray(v.orientation)
   else{controls.target.fromArray(v.target);controls.update()}
   resize();updateLayers()
   if(narrow.matches)panel(false)
   canvas.focus()
  }
  remove.textContent='×'
  remove.setAttribute('aria-label','Delete '+v.name)
  remove.onclick=()=>{bookmarks.splice(i,1);write('views',bookmarks);showViews()}
  row.append(go,remove);$('list').append(row)
 })
}
$('save').onsubmit=e=>{
 e.preventDefault()
 bookmarks.push({closed,name:$('title').value.trim()||'View '+(bookmarks.length+1),mode,position:camera.position.toArray(),target:controls.target.toArray(),orientation:camera.quaternion.toArray(),zoom:camera.zoom,fields:snapshot(fields)})
 $('title').value=''
 write('views',bookmarks);showViews()
}
showViews()
applyStyle()
clearMeasure()
resetSection()
setView('iso')
function focusBalcony(){
 if(location.hash!=='#balcony')return
 setView('iso')
 resetSection()
 $('follow').checked=false
 controls.target.set(4.25,1.17,-9.82)
 camera.position.set(-6,8,-29)
 camera.zoom=(camera.right-camera.left)/Math.max(6.3,4.65*widthPx/heightPx)
 camera.updateProjectionMatrix()
 controls.update()
 updateLayers()
 panel(false)
}
focusBalcony()
addEventListener('hashchange',focusBalcony)
load().catch(e=>{$('message').textContent='Model unavailable. Reload to retry.';$('prompt').hidden=false;console.error(e)})
let last=performance.now()
renderer.setAnimationLoop(now=>{
 animateDoors()
 const dt=T.MathUtils.clamp((now-last)/1000,0,.15)
 last=now
 if(mode==='fps')walk(dt)
 else if(snap){
  let t=T.MathUtils.clamp((performance.now()-snap.start)/300,0,1)
  t=t*t*(3-2*t)
  camera.position.setFromSphericalCoords(snap.radius,T.MathUtils.lerp(snap.p,Math.PI/4,t),snap.a+snap.delta*t).add(controls.target)
  controls.update()
  if(t===1)snap=null
 }else if(get('spin')){
  controls.autoRotate=true
  controls.autoRotateSpeed=get('speed')*(get('reverse')?-1:1)
  controls.update(dt)
  controls.autoRotate=false
 }
 if(dirty)draw()
})
