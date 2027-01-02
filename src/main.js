import {viewHash,parseView} from './viewLink.js'
import {cinematicPass,cinematicFields} from './cinematic.js'
import {createWallClock} from './wallClock.js'
import {nearFacades,facadeFade,wallEnds} from './dollhouse.js'
import {designDrawing} from './designDrawing.js'
import {weatherDetails} from './atmosphere.js'
import {studyFields} from './sunStudy.js'
import {abstractionLevel,timedStyle,minutesAt,durationLabel} from './sketchTime.js'
import {annotationImage} from './exportAnnotations.js'
import {squareRender} from './squareRender.js'
import {thermalFields} from './thermal.js'
import {classify} from './abstraction.js'
import {createPrintPass} from './printPass.js'
import {isOrbit,designs,nextView,includesDesign,designLayers} from './viewState.js'
import {itemHidden} from './layerItems.js'
import {setupLayerList} from './layerList.js'
import {createXray} from './xray.js'
import {mapFinishes} from './finishes.js'
import {hinges,doorRotation,doorAssembly} from './doors.js'
import {photoProjection,downloadPhoto,fadeLayer} from './photography.js'
import {mapPlywood} from './plywood.js'
import {footprints,installRoomClipping} from './rooms.js'
import {dimension,dimensionText,sceneDimensions,drawDesign,drawDesk,drawBooks,drawWorktop,drawBar} from './designDimensions.js'
import {setupGroups,setupRanges} from './controls.js'
import {createOcclusion} from './occlusion.js'
import {pose,flightPose,frameCamera} from './cameraFlight.js'
import levels from '../site-levels.json'
import {setupMirrors} from './mirrors.js'
let reflect
import {streetMeshes,applyBrickwork} from './outside.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {setupLighting,site} from './lighting.js'
import { createLinework, surface, furnitureContours } from './linework.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {equipmentLamp,wallTest,batches,blenderColors,read,write} from './twin.js'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import {fetchModel,progress,paint,reveal,failed} from './preloader.js'
const $=id=>document.getElementById(id)
// Start new documents from markup before capturing defaults or restoring app preferences.
// A live tab returning from the back/forward cache keeps its current controls.
for(const box of document.querySelectorAll('#controls input[type=checkbox]'))box.checked=box.defaultChecked
const vec=(...args)=>new T.Vector3(...args)
// Request an opaque drawing buffer directly. Three creates an alpha channel
// even with alpha:false, letting the page bleed through antialiased strokes.
const context=$('view').getContext('webgl2',{antialias:true,stencil:true,alpha:false})
const renderer=new T.WebGLRenderer({canvas:$('view'),context})
const stillRatio=Math.min(3,Math.max(2,devicePixelRatio))
renderer.setPixelRatio(stillRatio)
const scene=new T.Scene()
const axonometric=new T.OrthographicCamera(-10,10,10,-10,.01,150)
const dollhouse=new T.PerspectiveCamera(45,1,.04,250)
dollhouse.userData.orbit=true
const orbitMode=()=>scope.mode==='perspective'?'perspective':'iso'
const interior=new T.PerspectiveCamera(54,1,.04,150)
const inside=()=>scope.mode==='fps'
let camera=axonometric
const controls=new OrbitControls(camera,renderer.domElement)
controls.maxPolarAngle=Math.PI/2
controls.minDistance=.35
controls.maxDistance=180
controls.minZoom=.35
controls.maxZoom=15
controls.zoomToCursor=true
installRoomClipping()
renderer.localClippingEnabled=true
const isolate=$('isolate')
for(const name of footprints.keys())isolate.add(new Option(name,name))
let openingLink=false,loading=true,arrival=null
let scope=nextView({},'iso')
const dimensionDrawers={focusBar:drawBar,focusDesk:drawDesk,focusBooks:drawBooks,focusWorktop:drawWorktop,focusHall:drawDesign}
const selectedRoom=()=>scope.focus?undefined:footprints.get(scope.room)
const inRoom=p=>!selectedRoom()||selectedRoom().contains(p)
isolate.onchange=()=>{
 clearMeasure()
 resetSection($('explode').value)
 setView(['outside','fps'].includes(scope.mode)?'iso':scope.mode,{room:isolate.value})
}
const plane=new T.Plane(vec(0,-1,0),1.18)
const clipping=[plane]
const drawXray=createXray(clipping)
const occlusion=createOcclusion(renderer,plane)
const sectionPlanes=[new T.Plane()]
// Outward normals, looking at the flat from the street or walkway.
const elevations={front:vec(0,0,-1),rear:vec(0,0,1),left:vec(1,0,0),right:vec(-1,0,0)}
function separation(){return +$('explode').value*.05}
function spread(mesh,gap){
 const {layer,group,floorPart}=mesh.userData
 if(group==='wall')return
 const level=group==='roof'?1.6:layer==='lighting'?1:floorPart?-2:-1
 mesh.userData.baseY??=mesh.position.y
 mesh.position.y=mesh.userData.baseY+level*gap
}
const parts=[]
const drawSheet=designDrawing(renderer,parts)
const allDesignLayers=Object.values(designs).flatMap(designLayers)
const designsAlone=()=>scope.presentation==='isolate'||scope.only
const onSheet=()=>scope.presentation==='sheet'
const printPass=createPrintPass(renderer)
let floorJoints
const ink=createLinework(plane)
scene.add(ink.border)
// Count oriented boundary crossings on the retained side. Each stencil draw
// reuses the visible mesh's vertex buffer, including the wall top material.
function stencilPass(side,operation){
 const pass=new T.MeshBasicMaterial({
  side,clippingPlanes:clipping,colorWrite:false,depthWrite:false,depthTest:false,
  stencilWrite:true,stencilFunc:T.AlwaysStencilFunc,stencilZPass:operation
 })
 pass.defines={WALL_WINDING:1}
 return pass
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

let measuring=false,points=[],dirty=true
const wallClock=createWallClock()
const contours=[]
let blocked=()=>true
function addFurniture(model,{positions,indices,centers,seams,cornerUV,mask},batch){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices)
 geometry.setAttribute("color",new T.BufferAttribute(batch.colors,3))
 mapFinishes(geometry,model,batch)
 const addContour=furnitureContours(geometry,ink.border.material,batch.item==='Lobi sofa'?seams:undefined)
 // Keep shared vertices for contour detection, then split UV seams for rendering.
 const renderGeometry=cornerUV?geometry.toNonIndexed():geometry
 if(cornerUV)renderGeometry.setAttribute('uv',new T.Float32BufferAttribute(cornerUV,2))
 const material=surface()
 for(const center of centers){
  const piece=new T.Mesh(renderGeometry,material)
  if(mask)piece.userData.perforations=mask
  piece.position.fromArray(center)
  piece.userData.facadeSide=batch.facadeSide
  piece.userData.item=batch.item
  piece.userData.layer=batch.layer
  piece.userData.upholstery=batch.upholstery
  piece.userData.portable=batch.portable
  piece.userData.corduroy=batch.corduroy
  piece.userData.ids=batch.key==='doon'?[batch.ids[centers.indexOf(center)]]:batch.ids
  piece.userData.group='fixed'
  contours.push(addContour(piece))
  parts.push(piece)
  scene.add(wallClock.attach(piece))
 }
}
let transition=null
const swings=Object.keys(hinges).map(id=>{
 const assembly=doorAssembly(id)
 assembly.pivot.rotation.y=doorRotation(id,$('doors').value)
 scene.add(assembly.pivot)
 return assembly
})
function setDoors(next){
 $('doors').value=next
 clearMeasure()
 const rotations=swings.map(({id,pivot})=>({
  pivot,from:pivot.rotation.y,to:doorRotation(id,next)
 }))
 transition={start:performance.now(),rotations,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:650}
}
$('doors').onchange=()=>setDoors($('doors').value)
function animateDoors(){
 if(!transition)return
 const {start,rotations,duration}=transition
 const t=duration?Math.min(1,(performance.now()-start)/duration):1
 for(const {pivot,from,to} of rotations)pivot.rotation.y=T.MathUtils.lerp(from,to,t*t*(3-2*t))
 ink.trace(cap.visible)
 dirty=true
 if(t===1)transition=null
}
const cupboardDoors=[]
function cupboardPivot({origin,sign,tier}){
 const pivot=new T.Group(),contents=new T.Group()
 pivot.position.fromArray(origin)
 contents.position.copy(pivot.position).negate()
 pivot.add(contents)
 scene.add(pivot)
 cupboardDoors.push({pivot,sign,tier})
 return contents
}
const drawerMeshes=[]
function animateCupboard(dt){
 if($('bedroomDesk').checked){
  const target=$('deskOpen').checked?.34:0
  for(const mesh of drawerMeshes){
   if(mesh.position.z===target)continue
   mesh.position.z=matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(target-mesh.position.z)<.001
    ?target:T.MathUtils.damp(mesh.position.z,target,10,dt)
   dirty=true
  }
 }
 if(!$('hallCabinet').checked)return
 for(const {pivot,sign,tier} of cupboardDoors){
  const target=$(tier+'Doors').checked?sign*Math.PI/2:0
  if(pivot.rotation.y===target)continue
  pivot.rotation.y=matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(target-pivot.rotation.y)<.001
   ?target:T.MathUtils.damp(pivot.rotation.y,target,10,dt)
  dirty=true
 }
}
async function load(){
 const model=await fetchModel()
 // Preserve the source name as a stable key across layer splits and exports.
 scene.userData.objects=model.catalog
 scene.userData.units='m'
 scene.userData.dimensions={
  ...levels,
  plan:{width:10.19,depth:9.36,height:2.43,source:'floor plan'},
  'Table | eased edge':{width:1.8,depth:.9,source:'owner confirmed'},
  'HOVET | mirror':{width:.78,height:1.96,depth:.06,source:'IKEA overall'},
  'VARMBLIXT | orange ring':{diameter:.30,depth:.11,source:'IKEA overall'}
 }
 blocked=wallTest(model.wall01)
 const groups=batches(model)
 let lastPaint=performance.now()
 for(const [index,batch] of groups.entries()){
  if(performance.now()-lastPaint>35){
   progress(74+20*index/groups.length)
   await paint()
   lastPaint=performance.now()
  }
  const {key,data:values,ids,layer}=batch
  batch.colors=blenderColors(model,batch)
  if(values.indices){addFurniture(model,values,batch);continue}
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(values,3))
  mapPlywood(geo,batch)
  mapFinishes(geo,model,batch)
  const material=surface()
  // Keep the second row of windows behind the balcony faintly visible.
  if(batch.glazing)Object.assign(material,{transparent:true,opacity:layer==='equipment' ? .23 : .68,depthWrite:false,side:T.FrontSide})
  // The slope bias used for edge visibility can exceed a 6 mm rug at a
  // distance. Keep the floor joints depth-tested behind the rug instead.
  if(ids.some(id=>/^(TIDTABELL|TESAMMANS|STOCKHOLM)/.test(id)))material.polygonOffsetFactor=0
  const mesh=new T.Mesh(geo,material)
  if(layer==='deskDrawers')drawerMeshes.push(mesh)
  const hinge=model.catalog[ids[0]].hinge
  const parent=hinge?cupboardPivot(hinge):swings.find(s=>s.id===batch.door)?.contents||scene
  mesh.userData={ids,layer,facadeSide:batch.facadeSide,item:batch.item,portable:batch.portable,frame:batch.frame,glazing:batch.glazing,floorPart:batch.floorPart,handle:batch.handle,door:batch.door,textile:model.catalog[ids[0]].textile,wool:model.catalog[ids[0]].wool}
  if(mesh.userData.textile){
   const tones=model.catalog[ids[0]].ink
   geo.setAttribute('color',new T.Float32BufferAttribute(tones.flatMap(t=>Array(9).fill(1-t)),3))
   material.vertexColors=true
   // The textile stores paper coverage. Only the drawing mixes it with ink.
   const inkColor=mesh.userData.textileInk=new T.Color()
   material.onBeforeCompile=shader=>{
    shader.uniforms.textileInk={value:inkColor}
    shader.fragmentShader='uniform vec3 textileInk;\n'+shader.fragmentShader.replace(
     '#include <color_fragment>','diffuseColor.rgb=mix(textileInk,diffuseColor.rgb,vColor.r);')
   }
  }
  mesh.userData.group=key.slice(0,-2)
  if(key==='wall01'&&ids.includes('Walls | unified shell')){
   const {positions,cuts}=wallEnds()
   geo.userData.ends=cuts
   geo.setAttribute('position',new T.Float32BufferAttribute([...values,...positions],3))
   const colors=new Float32Array(batch.colors.length+positions.length)
   colors.set(batch.colors)
   for(let i=batch.colors.length;i<colors.length;i+=3)colors.set([.87962,.87137,.82279],i)
   batch.colors=colors
   applyBrickwork(geo,material,colors)
   mesh.userData.facade=true
  }
  const isWall=mesh.userData.group==='wall'
  if(isWall){
   material.clippingPlanes=clipping
   mesh.userData.cutMasks=[]
   for(const pass of stencilMaterials){
    const mask=new T.Mesh(geo,pass)
    mask.renderOrder=-2
    mesh.userData.cutMasks.push(mask)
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
  // The WC substrate is grout. Use the tile finish across it when joints are hidden.
  if(ids[0]==='WC & services | floor'){
   const [,r,g,b]=model.catalog['WC & services | floor tile'].tints[key][0]
   const plain=geo.attributes.color.clone()
   for(let i=0;i<plain.count;i++)plain.setXYZ(i,r,g,b)
   mesh.userData.wcFinish={plain,grout:geo.attributes.color}
  }
  weatherDetails(mesh,batch,model)
  parent.add(mesh)
  parts.push(mesh)
 }
 tick()
 classify(parts)
 progress(94)
 await paint()
 layerList.populate(parts)
 lights.prepare(parts)
 reflect=setupMirrors(scene,model,parts,plane)
 applyStyle()
 updateLayers()
}
const street=new T.Group()
scene.add(street)
let streetRequest
const streetView=()=>inside()||scope.mode==='outside'
function showStreet(active){
 street.visible=active
 if(!active||streetRequest)return
 streetRequest=streetMeshes(ink).then(meshes=>{
  street.add(...meshes)
  lights.prepare(meshes)
  applyStyle()
 }).catch(error=>{
  streetRequest=null
  $('message').textContent='Street unavailable. Select FPS or Outside to retry.'
  $('prompt').hidden=false
  console.error(error)
 })
}
const presets={outside:2430,iso:2430,plan:1180,fps:2430}
function resetSection(spacing=0){
 $('autoCut').value='dollhouse'
 $('follow').checked=isOrbit(scope.mode)
 $('slice').value=''
 $('depth').value=50
 $('explode').value=spacing
 $('height').value=presets[scope.mode]??2430
 $('tilt').value=0
 $('bearing').value=0
 $('roof').checked=inside()||scope.mode==='outside'
 $('section').hidden=inside()
}
// Project the view direction onto the floor so orbit elevation never tilts the cut.
const viewNormal=vec(0,0,-1)
function followView(){
 return !$('slice').value && isOrbit(scope.mode) && $('follow').checked && !$('roof').checked
}
function cutDirection(){
 const dx=controls.target.x-camera.position.x,dz=controls.target.z-camera.position.z
 if(Math.hypot(dx,dz)>1e-7)viewNormal.set(dx,0,dz).normalize()
 return viewNormal
}
let hiddenFacades=0,wasDoll=false
function dollhouseActive(){
 return followView()&&!scope.room&&!scope.only&&$('autoCut').value==='dollhouse'
}
function cutChanged(){
 if(flight||!followView())return false
 const direction=cutDirection()
 return dollhouseActive()?nearFacades(direction,hiddenFacades)!==hiddenFacades:plane.normal.distanceToSquared(direction)>1e-14
}
let lastGap=0
let openStudy=false,detailLevel=0
let furnished=true
function updateLayers(){
 furnished=$('furniture').checked
 detailLevel=abstractionLevel()
 const height=Number($('height').value)
 const tilt=T.MathUtils.degToRad(Number($('tilt').value))
 const bearing=T.MathUtils.degToRad(Number($('bearing').value))
 const roof=$('roof').checked
 openStudy=$('lightStyle').value==='study'&&!roof
 const doll=dollhouseActive()
 const nextFacades=doll?nearFacades(cutDirection(),hiddenFacades):0
 if(wasDoll&&doll&&!arrival&&!exporting&&!loading&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  facadeTransition.change(hiddenFacades,nextFacades,performance.now())
 else facadeTransition.clear()
 wasDoll=doll
 hiddenFacades=nextFacades
 const auto=followView()&&!doll
 const slice=$('slice').value
 const gap=separation()
 lastGap=gap
 const full=!slice&&!auto && (doll||roof||(height===2430&&!tilt))
 const room=selectedRoom()
 const x=room?(room.x0+room.x1)/2:5.095
 const z=room?-(room.d0+room.d1)/2:-4.68
 center.y=height/1000
 const normal=auto?cutDirection():vec(Math.sin(tilt)*Math.cos(bearing),-Math.cos(tilt),Math.sin(tilt)*Math.sin(bearing))
 if(slice){
  const outward=elevations[slice]||vec(0,1,0)
  const t=+$('depth').value/100
  center.set(x,1.135,z)
  const extent=outward.x?(room?(room.x1-room.x0)/2:5.105):outward.z?(room?(room.d1-room.d0)/2:5.95):1.31+2*gap
  center.addScaledVector(outward,extent*(1-2*t))
  plane.setFromNormalAndCoplanarPoint(outward.clone().negate(),center)
 }else{
  center.x=x
  center.z=z
  if(auto&&room)center.addScaledVector(normal,-room.cutOffset*(Math.abs(normal.x)*(room.x1-room.x0)+Math.abs(normal.z)*(room.d1-room.d0)))
  plane.setFromNormalAndCoplanarPoint(normal,center)
 }
 if(full)plane.set(vec(0,-1,0),3)
 cap.position.copy(center)
 cap.quaternion.setFromUnitVectors(planeAxis,plane.normal)
 const floors=$('floors').checked
 const only=designsAlone()
 const allowed=scope.focus?designLayers(designs[scope.focus]):allDesignLayers
 const walls=$('walls').checked&&!only
 cap.visible=walls&&!full&&(!!slice||height>0||tilt>0)
 if(floorJoints)floorJoints.visible=floors&&$('joints').checked
 for(const mesh of stencilMeshes)mesh.visible=cap.visible
 for(const mesh of parts){
  spread(mesh,gap)
  if(mesh.userData.layer==='architecture')mesh.visible=true
  if(mesh.userData.group==='roof')mesh.visible=roof
  if(mesh.userData.group==='wall')mesh.visible=walls&&(full||cap.visible)
 }
 for(const mesh of parts){
  const {layer,wcFinish}=mesh.userData
  if(wcFinish)mesh.geometry.setAttribute('color',$('joints').checked?wcFinish.grout:wcFinish.plain)
  if(layer==='lighting'&&equipmentLamp(mesh.userData.ids[0]))mesh.visible=$('lighting').checked&&$('equipment').checked
  else if(mesh.userData.portable)mesh.visible=$('lighting').checked&&furnished
  else if(layer==='deskDrawers'||layer==='deskAccessories'){
   mesh.visible=$('bedroomDesk').checked&&(layer==='deskDrawers'||$('deskAccessories').checked)
  }else if(layer!=='architecture')mesh.visible=$(layer).checked&&(layer!=='hallAccessories'||$('hallCabinet').checked)
  if(layer==='barWine')mesh.visible=mesh.visible&&$('breakfastBar').checked
  if(mesh.userData.floorPart)mesh.visible=floors&&(layer!=='joints'||$('joints').checked)
  if(mesh.userData.item&&itemHidden(layerList.hidden,mesh.userData.item))mesh.visible=false
  // Gallery supports belong to the soffit in the open Sun Study drawing.
  // The worker still includes their full height as wall geometry.
  const support=openStudy&&mesh.userData.ids[0].startsWith('Gallery | post')
  mesh.userData.filterShell?.(hiddenFacades)
  if(support||only&&!allowed.includes(layer)||!only&&detailLevel>=mesh.userData.detailLimit){
   mesh.visible=false
   for(const mask of mesh.userData.cutMasks??[])mask.visible=false
  }
  if(mesh.userData.facadeSide){
   mesh.userData.eligible=mesh.visible
   if(hiddenFacades&mesh.userData.facadeSide)mesh.visible=false
  }
  for(const child of mesh.children){
   if(child.isLineSegments2)child.visible=(only||detailLevel<mesh.userData.lineLimit)&&(child!==floorJoints||$('joints').checked)
  }
 }
 sync()
 ink.trace(cap.visible)
 dirty=true
}
function frameSpread(){
 // Keep the midpoint of the four levels in frame without disturbing pan.
 const dy=(lastGap-separation())/2
 camera.position.y+=dy
 controls.target.y+=dy
 resize()
}
function editPlane(){
 $('roof').checked=false
 clearMeasure()
 updateLayers()
}
$('section').oninput=e=>{
 if(e.target.type==='number')return
 if(e.target.id==='explode'){
  clearMeasure()
  frameSpread()
  updateLayers()
  return
 }
 if(e.target===$('follow')||e.target===$('autoCut')){
  $('slice').value=''
  if($('follow').checked){
   $('height').value=2430
   $('tilt').value=$('bearing').value=0
  }
 }
 else $('follow').checked=false
 editPlane()
}
$('reset').onclick=()=>{if(scope.focus||scope.only)return exitFocus();resetSection();frameSpread();editPlane()}
function label(text,cls=''){
 const el=document.createElement('div')
 el.textContent=text
 el.className='annotation '+cls
 $('labels').append(el)
 return el
}
const stage=$('stage')
let widthPx, heightPx
function project(p,width=widthPx,height=heightPx){
 const v=p.clone().project(camera)
 return new T.Vector2((v.x+1)*width/2,(1-v.y)*height/2)
}
function place(el,p,angle=0){
 el.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) rotate('+angle+'rad)'
}
// Interior floor edges in plan coordinates. Leave partition thickness out of clear spans.
const across=(depth,x0,x1)=>[vec(x0,0,-depth),vec(x1,0,-depth)]
const along=(x,d0,d1)=>[vec(x,0,-d0),vec(x,0,-d1)]
const dimensions=[
 across(-2.23,0,10.19),along(-1.12,0,9.36),
 across(-1.56,0,2.73),across(-1.56,2.86,4.85),across(-1.56,7.6,10.19),
 along(-.48,0,4.31),along(-.48,4.41,9.36),
 along(10.68,0,3.7038),along(10.68,3.7038,9.36)
].map(([a,b])=>{
 const outward=a.x===b.x?vec(Math.sign(a.x),0,0):vec(0,0,Math.sign(a.z))
 return {a,b,outward,mm:a.distanceTo(b)*1000}
})
const rooms=[['Living room',8,6.55],['Master bedroom',2.4,6.5],['Bedroom',1.38,2.1],['Bath',3.88,1.9],['Kitchen',8.7,2.1],['Hall',6.6,2.9],['Balcony',4.42,9.12],['Storage',3.86,.43],['WC',5.63,.63],['Boiler room',5.64,1.82]].map(([text,x,y])=>{
 const el=label(text,'room')
 el.dataset.roomId=text.toLowerCase().replaceAll(' ','-')
 return [el,vec(x,.18,-y)]
})
function applyStyle(){
 const paper=$('paper').value
 const color=$('ink').value
 document.documentElement.style.setProperty('--paper',paper)
 document.documentElement.style.setProperty('--ink',color)
 if(grid)grid.material.uniforms.guideInk.value.set(color)
 $('paperCode').value=paper.toUpperCase()
 $('inkCode').value=color.toUpperCase()
 sync()
 paperColor.set(paper)
 for(const mesh of parts){
  mesh.userData.textileInk?.set(color)
  const baseColor=mesh.userData.paperColor??mesh.material.color
  baseColor.set(mesh.userData.handle||mesh.userData.cord||mesh.userData.ids[0]==='Gallery | lettering 65B'?color:paper)
  if(mesh.userData.weave==='dark')baseColor.lerp(new T.Color(color),.59)
 }
 for(const mesh of street.children){
  const id=mesh.userData.street
  const tone={Leaves:.55,Tips:.33,Glass:.46,Sky:.28,Bark:.76,Brick:.13,Graphite:.52,Petrol:.38,
   Rail:.63,Aqua:.22,Road:.19,Iron:.64,Paving:.08,Tile:.18,Zinc:.15}[id]??0
  mesh.userData.paperColor.set(paper).lerp(new T.Color(color),tone)
 }
 if(!timedStyle(get('lightStyle'))&&!$(get('lightStyle')+'Abstraction'))ink.setStyle(color,+$('stroke').value,get('lightStyle')==='study'?'#405384':paper)
 dirty=true
}
$('appearance').oninput=applyStyle
$('resetStyle').onclick=resetLinework
function resetLinework(){
 for(const id of ['toneStroke','flatStroke'])$(id).value=$(id).defaultValue
 $('wallTint').checked=$('wallTint').defaultChecked
 for(const id of ['paper','ink','stroke']) $(id).value=$(id).defaultValue
 applyStyle()
}
function layoutAnnotations(width,height,labels){
 const anchorAt=p=>project(p,width,height)
 for(const [id,design] of Object.entries(designs)){
  const visible=includesDesign(scope,id)
  dimensionDrawers[id](visible&&$(design.layer).checked&&$(design.dims).checked,camera,width,height,separation())
 }
 const placed=[]
 const size=+$('labelSize').value
 const direction=camera.getWorldDirection(vec())
 let drawing=''
 if(!designsAlone()&&!scope.room&&!flight&&!elevations[scope.mode]&&!separation()&&$('dims').checked&&!inside()&&scope.mode!=='outside'){
  for(const d of dimensions){
   const lift=isOrbit(scope.mode)?2.43*T.MathUtils.smoothstep(direction.dot(d.outward),0,.18):0
   const a=anchorAt(d.a.clone().setY(lift)),b=anchorAt(d.b.clone().setY(lift))
   const halfWidth=dimensionText(d.mm,true).length*size*.32+3
   if(a.distanceTo(b)<halfWidth*2+9)continue
   const x=(a.x+b.x)/2,y=(a.y+b.y)/2
   if(placed.some(r=>Math.abs(x-r.x)<halfWidth+r.halfWidth&&Math.abs(y-r.y)<size+4))continue
   placed.push({x,y,halfWidth})
   drawing+=dimension(a,b,null,d.mm,true)
  }
 }
 if(points.length===1){
  const {x,y}=anchorAt(points[0])
  drawing+=`<circle cx="${x}" cy="${y}" r="2" fill="currentColor"/>`
 }else if(points.length===2){
  const mm=points[0].distanceTo(points[1])*1000
  drawing+=dimension(anchorAt(points[0]),anchorAt(points[1]),null,mm)
  $('message').textContent=dimensionText(mm)+' · '+(scope.mode==='plan'?'Plan':'3D')
 }
 if(drawing||sceneDimensions.firstChild)sceneDimensions.innerHTML=drawing
 for(const [el,p] of rooms){
  el.hidden=designsAlone()||!inRoom(p)||!!flight||!!elevations[scope.mode]||!!separation()||!$('names').checked||$('roof').checked||inside()
  if(el.hidden)continue
  const anchor=anchorAt(p)
  // Stack nearby labels on narrow views. IBM Plex Mono is 0.6 em per glyph.
  const halfWidth=2+el.textContent.length*size*.34
  let y=anchor.y
  for(let i=1;placed.some(r=>Math.abs(anchor.x-r.x)<halfWidth+r.halfWidth+2&&Math.abs(y-r.y)<size+4);i++){
   y=anchor.y+(i%2?-1:1)*Math.ceil(i/2)*(size+4)
  }
  anchor.y=y
  placed.push({x:anchor.x,y,halfWidth})
  if(labels)labels.push({text:el.textContent.toUpperCase(),x:anchor.x,y,halfWidth})
  else place(el,anchor)
 }
}
function exportAnnotations(width,height){
 const labels=[]
 layoutAnnotations(width,height,labels)
 return annotationImage(width,height,labels,+$('labelSize').value)
}
// Share the depth pass with ambient occlusion and all samples of a still trace.
let frameDepth
const finishFrame=cinematicPass(renderer,id=>get(id),()=>{
 const stored=get('focusPoint').split(',').map(Number)
 const focus=stored.length===3&&stored.every(Number.isFinite)
  ?vec(...stored).applyMatrix4(camera.matrixWorldInverse)
  :inside()?vec(0,0,-3):controls.target.clone().applyMatrix4(camera.matrixWorldInverse)
 if(frameDepth)return {focus,depths:frameDepth,camera}
 const room=selectedRoom()
 const previous=renderer.clippingPlanes
 renderer.clippingPlanes=[...(room?.planes??[]),...($('slice').value?sectionPlanes:[])]
 try{
  frameDepth=occlusion.depth(street.visible?parts.concat(street.children.filter(m=>m.isMesh)):parts,camera)
  return {focus,depths:frameDepth,camera}
 }finally{renderer.clippingPlanes=previous}
})
let exporting=false
let tracer,traceModule,traceLoading=false,traceAt=0,traceStarted=false,traceFailed=false
function previewPath(){
 const enabled=get('lightStyle')==='path'&&!onSheet()
 traceStarted=false
 $('savePath').disabled=true
 if(!enabled){
  tracer?.dispose()
  tracer=null
  traceFailed=false
  return
 }
 if(traceFailed)return
 $('pathStatus').textContent='Shaded preview'
 traceAt=performance.now()+400
}
function refinePath(now){
 if(now<traceAt||traceLoading||traceFailed||get('lightStyle')!=='path'||onSheet())return
 const status=$('pathStatus')
 const fail=error=>{
  console.warn('Path tracing unavailable',error)
  traceFailed=true
  status.textContent='Tracing unavailable · Shaded preview'
  dirty=true
 }
 try{
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('Float targets required')
  if(!traceModule){
   status.textContent='Loading renderer…'
   traceLoading=true
   import('./pathTrace.js').then(m=>{traceModule=m}).catch(fail).finally(()=>{traceLoading=false})
   return
  }
  tracer??=traceModule.createTracer(renderer,finishFrame,()=>+get('pathDenoise')/100)
  if(!traceStarted){
   status.textContent='Preparing light paths…'
   tracer.start(scene,camera,selectedRoom(),$('slice').value?sectionPlanes:[],plane,+get('pathBounces'))
   traceStarted=true
  }
  const n=tracer.sample(),limit=+get('pathSamples')
  if(n)status.textContent=n+' / '+limit+' samples'
  $('savePath').disabled=!n
  if(n>=limit)traceAt=Infinity
 }catch(error){fail(error)}
}
$('savePath').onclick=()=>{
 tracer.present()
 downloadPhoto(canvas,exportAnnotations(widthPx,heightPx))
}
function draw(tileOrigin){
 previewPath()
 dirty=false
 if(onSheet()){
  const panel=$('controls').getBoundingClientRect()
  const portrait=narrow.matches&&heightPx>=widthPx
  const w=panel.width&&!portrait?panel.left:widthPx
  const h=panel.height&&portrait?panel.top:heightPx
  drawSheet(designs[scope.focus],widthPx,heightPx,w,h)
  return
 }
 camera.updateMatrixWorld()
 if(openStudy!==($('lightStyle').value==='study'&&!$('roof').checked)||detailLevel!==abstractionLevel()||cutChanged()){
  updateLayers()
  dirty=false
 }
 const room=selectedRoom()
 for(const refresh of contours)refresh(camera)
 if(!tileOrigin)layoutAnnotations(widthPx,heightPx)
 const perspective=camera.isPerspectiveCamera
 document.querySelector('.scale').hidden=perspective
 const focalPixels=heightPx*camera.zoom/(2*Math.tan(T.MathUtils.degToRad(camera.fov??interior.fov)/2))
 const ppm=perspective?focalPixels/camera.position.distanceTo(controls.target):widthPx*camera.zoom/(camera.right-camera.left)
 const scale=[5,2,1,.5,.2,.1,.05,.02,.01].find(k=>k*ppm<=110)||.01
 $('scale').style.width=scale*ppm+'px'
 $('scaleValue').textContent=scale>=1?scale:scale*1000
 $('units').textContent=scale>=1?'m':'mm'
 instruments()
 if(grid?.visible){
  // Keep the grid below the slab underside (-180 mm), including when exploded.
  grid.position.set(Math.round(controls.target.x),-.20-2*separation(),Math.round(controls.target.z))
  grid.material.uniforms.ratio.value=renderer.getPixelRatio()
 }
 if(exporting||tileOrigin)facadeTransition.clear()
 else if(facadeTransition.paint(performance.now(),()=>renderScene(room)))dirty=true
 renderScene(room,tileOrigin)
}
function renderScene(room,tileOrigin){
 frameDepth=null
 renderBase(room,tileOrigin)
 finishFrame(tileOrigin)
}
function renderBase(room,tileOrigin){
 const thermal=get('lightStyle')==='thermal'
 ink.showInk(!thermal)
 lights.update(paperColor,separation(),furnished,camera,designsAlone()?'design':scope.mode)
 lights.tintSection(cap.material.color,paperColor,plane.normal)
 const slicing=!!$('slice').value
 const xray=$('lightStyle').value==='xray'
 const shaded=['shaded','path'].includes(get('lightStyle'))
 reflect?.(renderer,camera,shaded&&!designsAlone()&&!room&&!slicing&&!separation()&&!flight&&(isOrbit(scope.mode)||inside()),shaded)
 // Leave the stencil cap and its traced border just inside the retained half.
 if(slicing){
  sectionPlanes[0].copy(plane)
  sectionPlanes[0].constant+=.0001
 }
 // Lower the remaining partitions after furniture has gone. Preserve any
 // camera cut and keep this extra plane out of the saved section controls.
 const reduceWalls=!designsAlone()&&detailLevel>83&&isOrbit(scope.mode)&&!room&&!slicing&&!$('roof').checked
 if(reduceWalls)sectionPlanes[0].set(vec(0,-1,0),2.43-2.29*T.MathUtils.smoothstep(detailLevel,83,100))
 const guideVisible=grid?.visible
 if(thermal&&grid)grid.visible=false
 renderer.clippingPlanes=room?(slicing?[...room.planes,...sectionPlanes]:room.planes):(slicing||reduceWalls)?sectionPlanes:[]
 try{
  const printed=['riso','water','pencil','card','crayon'].includes($('lightStyle').value)
  if(thermal){
   const sheet=narrow.matches&&$('controls').getBoundingClientRect()
   const w=sheet?.width&&widthPx>heightPx?sheet.left:widthPx
   const h=sheet?.height&&heightPx>=widthPx?sheet.top:heightPx
   $('heatHUD').style.width=w+'px'
   $('heatHUD').style.height=h+'px'
   lights.thermal.render(scene,camera,cap,w/widthPx,h/heightPx)
   return
  }
  if(printed)printPass(scene,camera,tileOrigin?()=>{}:layerList.highlight,tileOrigin)
  else if(xray)drawXray(renderer,scene,camera,cap,paperColor,$('ink').value)
  else renderer.render(scene,camera)
  if(!printed&&!tileOrigin)layerList.highlight(renderer,camera)
  if(xray||printed)return
  if(!flight&&scope.mode!=='outside'&&!['flat','study'].includes($('lightStyle').value)){
   const tonal=$('lightStyle').value==='tonal'
   frameDepth=occlusion.shade(parts,camera,+$(tonal?'toneAO':'ao').value/100,!tonal&&!shaded,shaded?0x000000:$('ink').value)
  }
 }finally{renderer.clippingPlanes=[];if(grid)grid.visible=guideVisible}
}
function updateLens(){
 const level=$('verticals').checked
 $('photoTools').hidden=!level
 $('walkFov').hidden=level
 $('hint').hidden=level
 interior.position.y=+$('eye').value/1000
 if(level){
  interior.rotation.x=0
  photoProjection(interior,widthPx,heightPx,+$('lens').value,+$('shift').value)
 }else{
  interior.clearViewOffset()
  interior.aspect=widthPx/heightPx
  interior.fov=+$('fov').value
  interior.updateProjectionMatrix()
 }
}
function resize(){
 if(exporting)return
 // Safari can report an empty layout while a tab is being restored.
 if(!stage.clientWidth||!stage.clientHeight)return
 endFlight()
 if(widthPx!==stage.clientWidth||heightPx!==stage.clientHeight){
  widthPx=stage.clientWidth
  heightPx=stage.clientHeight
  renderer.setSize(widthPx,heightPx)
 }
 if(camera===interior){
  updateLens()
  dirty=true
  return
 }
 frameViewport()
}
// Match both projections to the visible viewport. The target stays put
// when the mobile panel opens or a different focal length is selected.
let orbitDistance=0,orbitRise=0
function frameViewport(){
 if(!widthPx||camera===interior)return
 if(stage.clientWidth!==widthPx||stage.clientHeight!==heightPx)return resize()
 const panel=(narrow.matches||scope.focus||scope.only)&&$('controls').getBoundingClientRect()
 const portrait=narrow.matches&&heightPx>=widthPx
 const w=panel?.width&&!portrait?panel.left:widthPx
 const h=panel?.height&&portrait?panel.top:heightPx
 if(w<=0||h<=0)return
 const ratio=w/h
 const gap=separation()
 let width=Math.max(18.2,(14.5+gap*3.25)*ratio)
 if(elevations[scope.mode])width=Math.max(13.6,(4.2+gap*4.2)*ratio)
 if(scope.mode==='outside')width=Math.max(38,21*ratio)
 if(scope.mode==='plan')width=Math.max(13.6,15.5*ratio)
 width*=widthPx/w
 const previous=orbitDistance
 const x=(widthPx-w)/2,y=(heightPx-h)/2
 axonometric.left=-width/2
 axonometric.right=width/2
 axonometric.top=width*heightPx/widthPx/2
 axonometric.bottom=-axonometric.top
 axonometric.setViewOffset(widthPx,heightPx,x,y,widthPx,heightPx)
 dollhouse.setViewOffset(widthPx,heightPx,x,y,widthPx,heightPx)
 const lens=+$('orbitLens').value
 dollhouse.setFocalLength(lens)
 // Match the width on the orbit plane. Leave headroom for the near corners.
 const flat=!scope.focus&&!selectedRoom()
 const wide=Math.max(0,24/lens-1)
 const padding=(flat?1.05+3.6/lens:1.12)+.38*wide
 orbitDistance=.5*width*dollhouse.projectionMatrix.elements[0]*padding
 // Near floor corners extend further down the page than the far walls
 // extend up. Centre the whole model without moving the orbit pivot.
 orbitRise=flat?2*Math.min(w,h)*.06*Math.min(1.6,Math.pow(25/orbitDistance,1.25))/heightPx:0
 centreOrbit()
 if(camera===dollhouse&&previous)moveOrbit(camera.position.distanceTo(controls.target)*orbitDistance/previous)
 dirty=true
}
function centreOrbit(){
 // A level or overhead view needs no diagonal framing correction.
 const view=dollhouse.view
 if(!view)return
 const shift=-2*view.offsetY/view.fullHeight-orbitRise*Math.sin(2*controls.getPolarAngle())
 if(dollhouse.projectionMatrix.elements[9]===shift)return
 dollhouse.projectionMatrix.elements[9]=shift
 dollhouse.projectionMatrixInverse.copy(dollhouse.projectionMatrix).invert()
}
function moveOrbit(distance){
 camera.position.sub(controls.target).setLength(T.MathUtils.clamp(distance,controls.minDistance,controls.maxDistance)).add(controls.target)
 controls.update()
 dirty=true
}
function switchProjection(next){
 const toPerspective=next==='perspective'
 const distance=camera.position.distanceTo(controls.target)
 const zoom=toPerspective?camera.zoom:orbitDistance/distance
 const direction=camera.position.clone().sub(controls.target)
 camera=controls.object=toPerspective?dollhouse:axonometric
 camera.zoom=toPerspective?1:T.MathUtils.clamp(zoom,controls.minZoom,controls.maxZoom)
 camera.position.copy(controls.target).add(direction.setLength(toPerspective?orbitDistance/zoom:24))
 if(!toPerspective)camera.updateProjectionMatrix()
 controls.update()
}
let flight=null
const movingCamera=new T.PerspectiveCamera()
function endFlight(){
 if(!flight)return
 flight=null
 street.visible=streetView()
 updateLayers()
 updateGrid()
}
function flyTo(next){
 const start=flight?.current??pose(camera,controls.target)
 const hadStreet=street.visible,wasOutside=scope.mode==='outside'
 const oldPlane=plane.clone(), cut=cap.visible
 const animate=!onSheet()&&scope.mode!==next&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 const projectionOnly=isOrbit(next)&&isOrbit(scope.mode)&&next!==scope.mode&&!onSheet()
 if(projectionOnly){
  stop()
  scope={...scope,mode:next}
  switchProjection(next)
  syncCamera()
  dirty=true
 }else setView(next)
 if(!animate)return
 flight={projectionOnly,start,current:start,end:pose(camera,controls.target),oldPlane,cut,hadStreet,wasOutside,
  newPlane:plane.clone(),newCut:cap.visible,time:performance.now()}
}

function animateView(now){
 const f=flight
 const t=T.MathUtils.clamp((now-f.time)/(f.projectionOnly?650:1550),0,1)
 if(t===1){endFlight();return}
 const p=f.current=flightPose(f.start,f.end,t)
 const destination=camera
 const target=controls.target.clone()
 camera=movingCamera
 frameCamera(camera,p,widthPx/heightPx)
 controls.target.copy(p.focus)
 if(!f.projectionOnly){
  // Withdraw the old section before bringing in the destination section.
  const entering=t>=.5
  const section=entering?f.newPlane:f.oldPlane
  const amount=T.MathUtils.smoothstep(entering?1-t:t,0,.48)
  plane.copy(section)
  plane.constant+=amount*16
  cap.visible=$('walls').checked&&(entering?f.newCut:f.cut)&&amount<1
  if(cap.visible){
   plane.projectPoint(center,cap.position)
   cap.quaternion.setFromUnitVectors(planeAxis,plane.normal)
  }
  for(const mesh of stencilMeshes)mesh.visible=cap.visible
  ink.trace(cap.visible)
  street.visible=entering?streetView():f.hadStreet
  for(const mesh of parts)if(mesh.userData.group==='roof'){
   mesh.visible=(entering?scope.mode==='outside':f.wasOutside)||p.fps&&p.radius<2
  }
  if(grid)grid.visible=false
 }
 dirty=true
 try{draw()}finally{
  camera=destination
  controls.target.copy(target)
 }
}

function frameRoom({view,x0,x1,d0,d1}){
 const gap=separation()
 const direction=camera.position.clone().sub(controls.target)
 if(isOrbit(scope.mode)&&view)direction.fromArray(view)
 controls.target.set((x0+x1)/2,1.15-gap/2,-(d0+d1)/2)
 camera.position.copy(controls.target).add(direction)
 controls.update()
 camera.updateMatrixWorld()
 // Fit all eight corners in the visible area above the mobile sheet.
 const bounds=new T.Box3()
 for(const x of [x0,x1])for(const d of [d0,d1])for(const y of [-.16-2*gap,2.55+gap]){
  bounds.expandByPoint(vec(x,y,-d).applyMatrix4(camera.matrixWorldInverse))
 }
 const size=bounds.getSize(vec())
 const w=widthPx-2*camera.view.offsetX,h=heightPx-2*camera.view.offsetY
 camera.zoom=Math.min(controls.maxZoom,.82*(camera.right-camera.left)/widthPx*Math.min(w/size.x,h/size.y))
 camera.updateProjectionMatrix()
}
function setView(next,options){
 stop()
 if(measuring)toggleMeasure()
 const changed=scope.mode!==next
 const leavingFocus=!!scope.focus||scope.only
 scope=nextView(scope,next,options)
 const fps=inside(),iso=isOrbit(scope.mode),outside=scope.mode==='outside'
 const design=designs[scope.focus]
 isolate.value=scope.room
 const sheet=onSheet()
 document.body.classList.toggle('drawingSheet',sheet)
 $('drawingMarks').toggleAttribute('hidden',!sheet)
 $('designsOnly').checked=!!scope.only
 $('leaveDesign').hidden=!design&&!scope.only
 if(design||scope.only){
  const title=design?$(scope.focus).closest('.designModes').dataset.title:'Designs only'
  $('leaveDesign').textContent='← Flat · '+title
 }
 for(const button of document.querySelectorAll('.designModes button')){
  const active=button.parentElement.dataset.design===scope.focus&&button.dataset.mode===scope.presentation
  button.setAttribute('aria-pressed',String(active))
 }
 showStreet(streetView())
 $('elevation').value=elevations[scope.mode]?scope.mode:'iso'
 controls.maxPolarAngle=outside?Math.PI*.55:Math.PI/2
 controls.minAzimuthAngle=outside?Math.PI-.96:-Infinity
 controls.maxAzimuthAngle=outside?Math.PI+.96:Infinity
 document.body.classList.toggle('fps',fps)
 for(const id of ['walk','stick'])$(id).hidden=!fps
 for(const id of ['orbit','snap'])$(id).hidden=!iso
 for(const id of ['minus','plus'])$(id).hidden=fps
 $('roof').parentElement.hidden=fps||outside
 $('gridOptions').hidden=fps||outside||!!elevations[scope.mode]
 for(const id of ['dims','names'])$(id).parentElement.hidden=fps||outside||!!elevations[scope.mode]
 if(design){
  resetSection()
  $('follow').checked=false
  $('slice').value=scope.presentation==='focus'?design.slice:''
  $('depth').value=design.depth
  $(design.layer).checked=true
 }else if(leavingFocus||scope.only){
  resetSection()
 }else if(changed||fps){
  resetSection(iso||elevations[scope.mode]?$('explode').value:0)
 }
 camera=fps?interior:axonometric
 controls.enabled=!fps&&!sheet
 controls.object=camera
 // Centre the projected silhouette, including the balcony and gallery posts.
 controls.target.set(iso?5.01:5.095,1.22-separation()/2,iso?-4.035:-4.98)
 controls.enableRotate=iso||outside
 controls.mouseButtons.LEFT=iso||outside?T.MOUSE.ROTATE:T.MOUSE.PAN
 controls.touches.ONE=iso||outside?T.TOUCH.ROTATE:T.TOUCH.PAN
 camera.zoom=1
 if(elevations[scope.mode]){
  controls.target.set(5.095,1.15-separation()/2,-4.68)
  camera.position.copy(controls.target).addScaledVector(elevations[scope.mode],22)
  controls.update()
 }else if(outside){
  controls.target.set(5.05,.48,-10.3)
  camera.position.copy(controls.target).add(vec(-6,5,-32))
  controls.update()
 }else if(fps){
  camera.rotation.order='YXZ'
  camera.position.set(8.185,+$('eye').value/1000,-5.91)
  camera.lookAt(9.25,1.115,-3.53)
 }else{
  camera.position.copy(controls.target).add(iso?vec(-12,12*Math.sqrt(2/3),-12):vec(0,22,.0001))
  controls.update()
 }
 resize()
 if(scope.presentation==='isolate'){
  frameDesign({...design,target:design.isolateTarget??design.target})
 }else if(design)frameDesign(design)
 else if(selectedRoom())frameRoom(selectedRoom())
 if(scope.mode==='perspective')switchProjection(scope.mode)
 updateLayers()
 updateGrid()
 syncCamera()
}
function syncCamera(){
 $('orbitLens').parentElement.hidden=scope.mode!=='perspective'
 document.querySelectorAll('[data-view]').forEach(b=>{
  b.classList.toggle('active',b.dataset.view===scope.mode)
  b.setAttribute('aria-pressed',b.dataset.view===scope.mode)
 })
}
const ray=new T.Raycaster()
function clearMeasure(){
 points=[]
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
function focusAt(point){
 $('focusPoint').value=point?point.toArray().join(','):''
 refreshEffects()
 persist()
}
$('focusAuto').onclick=()=>focusAt(null)
let down
$('view').addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null})
$('view').addEventListener('pointercancel',()=>{down=null})
$('view').addEventListener('pointermove',e=>{
 if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)down=null
})
$('view').addEventListener('pointerup',e=>{
 if((!measuring&&(!+get('focusBlur')||onSheet()))||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
 const rect=stage.getBoundingClientRect()
 const pointer=new T.Vector2(e.clientX-rect.left,e.clientY-rect.top)
 ray.setFromCamera({x:pointer.x/widthPx*2-1,y:1-pointer.y/heightPx*2},camera)
 const hits=ray.intersectObjects(parts.filter(o=>o.visible).concat(street.visible?street.children:[]),false)
 const wall=h=>h.object.userData.group==='wall'
 const hit=hits.find(h=>(measuring||!h.object.material.transparent)&&inRoom(h.point)&&((!wall(h)&&!$('slice').value)||plane.distanceToPoint(h.point)>=0))
 // A cut face has no triangles. Detect a solid at the plane by counting
 // wall entries and exits before the ray crosses the section.
 const cutPoint=cap.visible&&ray.ray.intersectPlane(plane,vec())
 if(cutPoint&&inRoom(cutPoint)){
  const limit=cutPoint.distanceTo(ray.ray.origin)
  let winding=0
  for(const h of hits){
   if(h.distance>=limit)break
   if(wall(h))winding+=Math.sign(h.face.normal.dot(ray.ray.direction))
  }
  if(winding&&(!hit||limit<hit.distance)){
   if(measuring)pick(cutPoint)
   else focusAt(cutPoint)
   return
  }
 }
 if(!hit)return
 if(!measuring)return focusAt(hit.point)
 const p=hit.point.clone()
 const vertices=hit.object.geometry.attributes.position
 let nearest=9
 for(const i of [hit.face.a,hit.face.b,hit.face.c]){
  const corner=vec().fromBufferAttribute(vertices,i).applyMatrix4(hit.object.matrixWorld)
  const d=project(corner).distanceTo(pointer)
  if(!inRoom(corner))continue
  if((wall(hit)||$('slice').value)&&plane.distanceToPoint(corner)<0)continue
  if(d<nearest){nearest=d;p.copy(corner)}
 }
 pick(p)
})
function pick(p){
 if(points.length===2)clearMeasure()
 if(scope.mode==='plan')p.y=1.19
 points.push(p)
 $('message').textContent='Pick the end point'
 dirty=true
}
const narrow=matchMedia('(max-width:800px), (pointer:coarse)')
const canvas=$('view'),keys=new Set(),stick=$('stick')
const facadeTransition=facadeFade(canvas,parts)
let drag=null,joy=[0,0],snap=null,grid=null
function panel(open){
 document.body.classList.toggle('open',open)
 $('openPanel').setAttribute('aria-expanded',open)
 frameViewport()
}
canvas.ondblclick=()=>{if(document.body.classList.contains('clean'))clean()}
canvas.addEventListener('pointerdown',()=>{
 if(document.body.classList.contains('clean')&&narrow.matches)clean()
})
function clean(){
 document.body.classList.toggle('clean')
 frameViewport()
 dirty=true
 if(document.body.classList.contains('clean')&&measuring)toggleMeasure()
}
$('clean').onclick=clean
$('openPanel').onclick=()=>panel(true)
$('hidePanel').onclick=()=>panel(false)
narrow.onchange=()=>panel(!narrow.matches)
panel(false)
const closeGroup=setupGroups(narrow)
const rows=setupRanges()
const layerList=setupLayerList(()=>{dirty=true})
let previousStyle='default'
function sync(){
 const style=$('lightStyle').value
 const study=style==='study'
 $('studyControls').hidden=$('studyScale').hidden=!study
 const cumulative=study&&get('studyMode')==='total'
 $('studyResults').hidden=$('studyRange').parentElement.hidden=$('studyWindow').parentElement.hidden=!cumulative
 $('studyCustom').hidden=!cumulative||get('studyWindow')!=='custom'
 tick()
 $('weatherControls').hidden=study
 $('weatherForecast').hidden=get('weatherMode')!=='forecast'
 $('sunTime').parentElement.hidden=$('minutes').parentElement.hidden=$('solar').hidden=cumulative
 const thermal=style==='thermal'
 $('heatControls').hidden=$('heatHUD').hidden=!thermal
 $('appearance').hidden=thermal
 $('stage').classList.toggle('thermal',thermal)
 $('stage').classList.toggle('inverted',thermal&&get('heatPalette')==='black')
 const pencil=style==='pencil'
 const card=style==='card'
 const crayon=style==='crayon'
 $('crayonControls').hidden=!crayon
 $('cardControls').hidden=!card
 $('pencilControls').hidden=!pencil
 for(const id of ['paper','ink'])$(id).closest('label').hidden=pencil||(card||crayon)&&id==='ink'
 $('labels').style.color=pencil?'#303030':''
 $('labels').style.setProperty('--paper',pencil?'#fafafa':$('paper').value)
 $('timeSpent').hidden=!timedStyle(style)
 const time=$('sketchTime')
 const duration=durationLabel(minutesAt(time.value))
 $('duration').value=duration
 time.setAttribute('aria-valuetext',duration)
 time.style.setProperty('--fill',time.value/10+'%')
 $('risoControls').hidden=style!=='riso'
 $('waterControls').hidden=style!=='water'
 $('ink3').closest('label').hidden=!$('thirdInk').checked
 for(const id of ['ink1','ink2','ink3']){
  $(id+'Code').value=$(id).value.toUpperCase()
  $(id).parentElement.style.setProperty('--sample',$(id).value)
 }
 const flat=['flat','riso','water','pencil','card','crayon'].includes(style), wire=style==='xray', tonal=style==='tonal'
 $('wallTint').parentElement.hidden=style!=='default'&&style!=='diagram'
 $('toneControls').hidden=!tonal
 $('toneAO').parentElement.hidden=scope.mode==='outside'
 $('toneLampRow').hidden=!tonal
 $('lamps').parentElement.hidden=tonal
 $('artControls').hidden=style!=='flat'
 $('dayControls').hidden=wire||tonal&&$('toneLight').value!=='sun'||flat&&(style!=='flat'||!$('flatShadows').checked)
 $('sunlight').parentElement.hidden=flat||tonal||study
 $('interiorControls').hidden=wire||flat||study
 const stroke=$('stroke')
 $('focusAuto').disabled=!get('focusPoint')
 $('pathControls').hidden=style!=='path'
 $('squareRender').parentElement.hidden=style==='path'
 $('capture').parentElement.hidden=style==='path'
 stroke.parentElement.hidden=flat||tonal||style==='path'
 $('toneStroke').parentElement.hidden=!tonal
 $('flatStroke').parentElement.hidden=!flat
 if(flat||tonal){
  stroke.value=$(tonal?'toneStroke':'flatStroke').value
 }else if(style!==previousStyle&&(['path','shaded'].includes(style)||['path','shaded'].includes(previousStyle)||['flat','riso','water','pencil','card','crayon'].includes(previousStyle)||previousStyle==='tonal'||style==='default')){
  stroke.value=['shaded','path'].includes(style)?0:stroke.defaultValue
 }
 const abstraction=abstractionLevel()
 if(flat||tonal||style!==previousStyle)ink.setStyle(pencil||card||crayon?'#000000':$('ink').value,+stroke.value*Math.max(0,1-abstraction/94),pencil?'#ffffff':study?'#405384':$('paper').value)
 previousStyle=style
 $('labels').style.setProperty('--type',$('labelSize').value+'px')
 $('gridDetails').hidden=!+$('grid').value
 $('rotationOptions').hidden=!$('spin').checked
 $('joints').disabled=!$('floors').checked
 $('doors').disabled=!$('walls').checked
 $('showFixtures').checked=$('lighting').checked
 $('lampList').hidden=!$(tonal?'toneLamps':'lamps').checked
 if($('settings').open)layerList.sync()
 // The elevation shortcut shares the section plane and saved-view fields.
 const aligned=!!elevations[scope.mode]&&$('slice').value===scope.mode
 $('elevationCut').parentElement.hidden=!elevations[scope.mode]
 $('elevationCut').value=aligned?$('depth').value:0
 for(const row of rows){
  const [s,n]=row.querySelectorAll('input')
  s.style.setProperty('--fill',(s.value-s.min)/(s.max-s.min)*100+'%')
  if(document.activeElement!==n)n.value=(+s.value).toFixed(s.step.split('.')[1]?.length||0)
 }
 const covered=$('roof').checked
 $('section').hidden=scope.mode==='outside'||inside()||(covered&&scope.mode==='plan')
 $('cutRow').hidden=covered||!isOrbit(scope.mode)
 $('autoRow').hidden=!followView()||!!scope.room||!!scope.only
 $('slice').parentElement.hidden=covered||dollhouseActive()
 $('depth').parentElement.hidden=aligned||!$('slice').value
 $('explode').parentElement.hidden=scope.mode==='plan'
 for(const id of ['height','tilt','bearing'])$(id).parentElement.hidden=covered||dollhouseActive()||!!$('slice').value
 $('ao').parentElement.hidden=style==='path'||scope.mode==='outside'||flat||wire||tonal||thermal||study
 if($('section').hidden&&$('section').open)closeGroup()
}
// Inspection overlays belong to the current session and explicit saved views.
const overlays=['dims','names','walls','floors']
$('randomPalette').onclick=()=>{
 $('washPalette').value='auto'
 $('paletteSeed').value=String((+get('paletteSeed')+.21+Math.random()*.58)%1)
 dirty=true
 persist()
}
const abstractionFields=['riso','card'].map(style=>style+'Abstraction')
const artFields=[...cinematicFields,'focusPoint','pathSamples','pathBounces','pathDenoise',...studyFields,...abstractionFields,...thermalFields,'waxWidth','waxFill','waxLines','scribble','waxWobble','waxBrightness','waxPaper','waxAge','cardColour','foldInk','facets','cardSoft','penWeight','inkDepth','warmth','graphite','hatching','smudge','pencilWobble','pencilPaper','ink1','ink2','thirdInk','ink3','register','grain','wash','bleed','texture','softness','mottle','speckle','wobble','licence','washPalette','paletteSeed',
 'toneLight','toneSteps','toneDepth','toneContrast','toneShadow','toneAO','toneStroke','toneArt','toneLamps',
 'saturation','paperMix','contrast','flatStroke','artwork','flatShadows']
const guideFields=['grid','gridStyle','gridMajor','gridOpacity','endMark','dimUnits','labelSize']
const prefs=['orbitLens',...artFields,...guideFields,'lens','verticals','shift','wallTint','ao','lightStyle','eye','pace','fov','speed','reverse','stroke','paper','ink','joints','lighting','equipment','furniture']
const get=id=>$(id).type==='checkbox'?$(id).checked:$(id).value
const snapshot=ids=>Object.fromEntries(ids.map(id=>[id,get(id)]))
function restore(ids,state){
 for(const id of ids){
  if(!Object.hasOwn(state,id))continue
  const input=$(id)
  if(input.type==='checkbox'){
   if(typeof state[id]==='boolean')input.checked=state[id]
  }else input.value=state[id]
 }
}
const initial=snapshot([...prefs,...overlays])
if(narrow.matches)$('hint').textContent='Pad to walk · Drag to look'
$('remember').checked=read('rememberOptIn',false)===true
if(get('remember')){
 const stored=read('preferences',{})
 const saved=typeof stored==='object'?stored:{}
 if(!('joints' in saved)&&String(saved.paper).toLowerCase()==='#e6e5d5')delete saved.paper
 if(saved.dots===true)saved.gridStyle='1'
 if(!('dots' in saved)&&!('gridStyle' in saved)){
  if(Number(saved.stroke)===.7)delete saved.stroke
 }
 // Restore fixtures once for preferences saved before the lighting sync fix.
 if(!('wallTint' in saved))delete saved.lighting
 // Older snapshots stored the previous tint default even without user input.
 if(!saved.twoToneDefault)delete saved.wallTint
 if(['path','shaded'].includes(saved.lightStyle))delete saved.stroke
 restore(prefs,saved)
}
function persist(){
 if(openingLink)return
 write('rememberOptIn',get('remember'))
 const settings=snapshot(prefs)
 settings.twoToneDefault=true
 if(['path','shaded','flat','tonal','riso','water','pencil','card','crayon'].includes(settings.lightStyle))settings.stroke=$('stroke').defaultValue
 if(settings.lightStyle==='xray')settings.lightStyle='default'
 write('preferences',get('remember')?settings:{})
}
function updateGrid(){
 const step=+$('grid').value
 if(!grid){
  // Sample an aligned floor lattice analytically, without allocating points at every intersection.
  // Use a single background depth so near/far clipping never cuts the projected lattice.
  const material=new T.ShaderMaterial({
   uniforms:{spacing:{value:1},pattern:{value:0},major:{value:5},strength:{value:.18},guideInk:{value:new T.Color($('ink').value)},ratio:{value:stillRatio}},
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec2 world;
    void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     world=p.xz;
     gl_Position=projectionMatrix*viewMatrix*p;
     gl_Position.z=gl_Position.w;
    }`,
   fragmentShader:`
    varying vec2 world;
    uniform float spacing,ratio,major,strength;
    uniform int pattern;
    uniform vec3 guideInk;
    void main(){
     vec2 uv=world/spacing;
     vec2 scale=max(fwidth(uv),vec2(.000001));
     vec2 delta=fract(uv+.5)-.5;
     vec2 lines=abs(delta)/scale;
     vec2 stroke=1.-smoothstep(vec2(0.),vec2(1.+.15*ratio),lines);
     float mask=max(stroke.x,stroke.y);
     if(pattern==1 || pattern==2){
      mat2 grad=mat2(dFdx(uv),dFdy(uv));
      if(abs(determinant(grad))<1.e-12)discard;
      float radius=length(inverse(grad)*delta);
      if(pattern==1)mask=1.-smoothstep(.45*ratio,.95*ratio,radius);
      else mask*=1.-smoothstep(2.*ratio,3.*ratio,radius);
     }else if(pattern==3){
      vec2 dash=1.-smoothstep(vec2(.23),vec2(.34),abs(fract(uv*4.+.5)-.5));
      mask=max(stroke.x*dash.y,stroke.y*dash.x);
     }
     float density=max(scale.x,scale.y)*ratio;
     mask*=1.-smoothstep(.12,.32,density);
     if(major>0.){
      vec2 d=abs(fract(uv/major+.5)-.5)*major/scale;
      float axis=1.-smoothstep(.18*ratio,1.+.3*ratio,min(d.x,d.y));
      mask=max(mask,axis*1.55*(1.-smoothstep(.12,.32,density/major)));
     }
     gl_FragColor=vec4(guideInk,mask*strength);
     #include <colorspace_fragment>
    }`
  })
  grid=new T.Mesh(new T.PlaneGeometry(16384,16384),material)
  grid.rotation.x=-Math.PI/2
  grid.frustumCulled=false
  scene.add(grid)
 }
 grid.material.uniforms.spacing.value=step||1
 grid.material.uniforms.pattern.value=+get('gridStyle')
 grid.material.uniforms.major.value=+get('gridMajor')
 grid.material.uniforms.strength.value=+get('gridOpacity')/100
 grid.visible=step>0&&!elevations[scope.mode]&&!inside()&&scope.mode!=='outside'
 dirty=true
}
function refreshEffects(){
 sync()
 if(traceStarted&&!dirty&&!$('savePath').disabled)tracer.present()
 else if(!traceStarted)dirty=true
}
$('resetCinema').onclick=()=>{
 restore([...cinematicFields,'focusPoint'],initial)
 refreshEffects()
 persist()
}
$('controls').oninput=e=>{
 if(e.target.id==='pathDenoise'||cinematicFields.includes(e.target.id))return refreshEffects()
 endFlight()
 if(e.target.type==='number')return
 sync()
 if(inside())updateLens()
 dirty=true
}
$('controls').onchange=persist
$('resetStyle').addEventListener('click',persist)
$('showFixtures').oninput=e=>{
 $('lighting').checked=e.target.checked
 $('lighting').dispatchEvent(new Event('change',{bubbles:true}))
}
$('squareRender').onclick=async()=>{
 if(exporting||loading)return
 endFlight()
 const dialog=$('renderProgress')
 dialog.oncancel=e=>e.preventDefault()
 dialog.showModal()
 exporting=true
 try{
  const blob=await squareRender(renderer,camera,draw,exportAnnotations,(i,n)=>dialog.textContent='Rendering 8K · '+i+' / '+n)
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='huis-8k.png'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }catch(error){
  console.error(error)
  alert('8K render failed. Please try again.')
 }finally{
  exporting=false
  dialog.close()
  refreshFrame()
  draw()
 }
}
$('capture').onclick=()=>{
 stop()
 if(measuring)toggleMeasure()
 draw()
 downloadPhoto(canvas,exportAnnotations(widthPx,heightPx))
}
$('settings').onchange=e=>{
 if(e.target.id==='findItem')return
 const id=e.target.id
 function change(){
  if(id==='designsOnly')return setView(orbitMode(),{room:'',only:e.target.checked})
  if(scope.focus&&id===designs[scope.focus].layer&&!e.target.checked)return exitFocus()
  if(id==='roof'&&get('roof'))$('slice').value=''
  updateLayers()
 }
 endFlight()
 clearMeasure()
 if(e.target.type==='checkbox'&&!onSheet()&&!id.endsWith('Dims')&&!['lowerDoors','upperDoors','deskOpen'].includes(id)){
  fadeLayer(canvas,draw,change)
 }else change()
}
const guideToggle=$('guides').querySelector('.branch')
guideToggle.onclick=()=>{
 const list=$('guideList')
 list.hidden=!list.hidden
 guideToggle.setAttribute('aria-expanded',String(!list.hidden))
}
$('guides').oninput=()=>{updateGrid();dirty=true}
$('guides').onchange=()=>{updateLayers();updateGrid()}
const designFields=['breakfastBar','barDims','barWine','hallCabinet','lowerDoors','upperDoors','designDims','hallAccessories','bedroomDesk','deskOpen','deskDims','deskAccessories','bookshelf','bookDims','kitchenWorktop','worktopDims']
function resetDesign(){
 for(const id of designFields)$(id).checked=$(id).defaultChecked
 for(const mesh of drawerMeshes)mesh.position.z=0
 for(const {pivot} of cupboardDoors)pivot.rotation.y=0
 clearMeasure()
 updateLayers()
}
function exitFocus(){
 if(scope.focus||scope.only)setView(orbitMode(),{room:''})
}
$('resetDesign').onclick=()=>{exitFocus();resetDesign()}
$('leaveDesign').onclick=exitFocus
for(const group of document.querySelectorAll('.designModes')){
 const focus=group.dataset.design
 group.dataset.title=group.parentElement.previousElementSibling.textContent.trim()
 for(const button of group.children){
  button.onclick=()=>{
   const presentation=button.dataset.mode
   if(scope.focus===focus&&scope.presentation===presentation)return exitFocus()
   if(presentation==='sheet'&&narrow.matches)panel(false)
   setView(orbitMode(),{focus,presentation})
  }
 }
}
function frameDesign({target,offset,size}){
 controls.target.set(...target)
 camera.position.copy(controls.target).add(vec(...offset))
 const w=widthPx-2*camera.view.offsetX,h=heightPx-2*camera.view.offsetY
 camera.zoom=Math.min(controls.maxZoom,(camera.right-camera.left)/widthPx*Math.min(w/size[0],h/size[1]))
 camera.updateProjectionMatrix()
 controls.update()
}
$('defaults').onclick=()=>{
 if(sharedHash())history.replaceState(null,'','/')
 nameView('')
 layerList.restore()
 resetDesign()
 $('sketchTime').value=$('sketchTime').defaultValue
 lights.reset();restore([...prefs,...overlays],initial);setDoors('open')
 $('remember').checked=false
 setView('iso',{room:''});resetSection();frameSpread()
 applyStyle();updateGrid();updateLayers();persist()
}
$('measure').onclick=$('close').onclick=toggleMeasure
$('clear').onclick=clearMeasure
for(const button of document.querySelectorAll('.localReset')){
 button.addEventListener('click',event=>event.preventDefault())
}
$('elevationCut').oninput=e=>{
 const depth=+e.target.value
 endFlight()
 $('slice').value=depth?scope.mode:''
 $('depth').value=depth||50
 $('height').value=2430
 $('tilt').value=0
 editPlane()
}
$('orbitLens').oninput=()=>{stop();frameViewport()}
$('elevation').onchange=()=>flyTo($('elevation').value)
$('fit').onclick=()=>{
 restore(['orbitLens','speed','eye','pace','fov','reverse','lens','verticals','shift'],initial)
 setView(scope.mode,{room:''})
 persist()
}
$('resetLayers').onclick=()=>{
 exitFocus()
 layerList.restore()
 resetDesign()
 setDoors('open')
 restore(['walls','floors','joints','furniture','lighting','equipment'],initial)
 $('roof').checked=inside()||scope.mode==='outside'
 updateLayers()
 persist()
}
$('resetGuides').onclick=resetGuides
function resetGuides(){
 if(measuring)toggleMeasure()
 restore(['dims',...guideFields],initial)
 $('names').checked=false
 updateLayers()
 updateGrid()
 persist()
}
$('resetSettings').onclick=()=>{
 $('title').value=''
 $('remember').checked=false
 resetGuides()
}
$('resetDraft').onclick=()=>{ $('title').value='' }
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
 if(narrow.matches&&b.dataset.view!=='perspective'||b.dataset.view==='outside')panel(false)
 flyTo(b.dataset.view)
 if(b.dataset.view!=='perspective')canvas.focus()
})
function stop(){
 if(arrival)approach(1)
 endFlight()
 snap=null
 keys.clear()
 drag=null
 releaseStick()
}
function spin(next){
 if(!isOrbit(scope.mode))return
 if(measuring)toggleMeasure()
 stop()
 $('spin').checked=next
 $('rotationOptions').hidden=!next
}
$('spin').onchange=()=>spin(get('spin'))
const alignToggle=$('camera').querySelector('.branch')
alignToggle.onclick=()=>{
 $('alignment').hidden=!$('alignment').hidden
 alignToggle.setAttribute('aria-expanded',String(!$('alignment').hidden))
}
function alignCamera(action,height=controls.target.y){
 if(!isOrbit(scope.mode)||onSheet())return
 stop()
 const a=controls.getAzimuthalAngle(),p=controls.getPolarAngle(),q=Math.PI/4
 const square=Math.round(a/(2*q))*2*q
 const diagonal=(Math.round((a-q)/(2*q))*2+1)*q
 let az=a,polar=p
 switch(action){
  case 'top':az=0;polar=1e-6;break
  case 'level':az=square;polar=2*q;break
  case 'square':az=square;break
  case 'diagonal':az=diagonal;break
  case 'snap':az=diagonal;polar=q;break
  case 'left':az+=2*q;break
  case 'right':az-=2*q;break
  case 'height':break
  default:polar=T.MathUtils.degToRad(90-Number(action))
 }
 const delta=Math.atan2(Math.sin(az-a),Math.cos(az-a))
 snap={a,p,delta,polar,height,y:controls.target.y,start:performance.now(),radius:camera.position.distanceTo(controls.target)}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)applySnap(1)
}
function applySnap(t){
 controls.target.y=T.MathUtils.lerp(snap.y,snap.height,t)
 camera.position.setFromSphericalCoords(snap.radius,T.MathUtils.lerp(snap.p,snap.polar,t),snap.a+snap.delta*t).add(controls.target)
 controls.update()
 if(t===1)snap=null
}
$('snap').onclick=()=>alignCamera('snap')
for(const button of document.querySelectorAll('[data-align]'))button.onclick=()=>alignCamera(button.dataset.align)
$('aimHeight').onchange=e=>{
 if(e.target.value!=='')alignCamera('height',Number(e.target.value))
 e.target.value=''
}
for(const [key,factor] of [['plus',1.24],['minus',1/1.24]])$(key).onclick=()=>{
 stop()
 if(camera===dollhouse)return moveOrbit(camera.position.distanceTo(controls.target)/factor)
 camera.zoom=T.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom)
 camera.updateProjectionMatrix()
 dirty=true
}
controls.addEventListener('start',stop)
controls.addEventListener('change',()=>{
 if(camera===dollhouse)centreOrbit()
 dirty=true
})
addEventListener('resize',resize)
new ResizeObserver(()=>{
 if(stage.clientWidth!==widthPx||stage.clientHeight!==heightPx)resize()
}).observe(stage)
// An idle canvas can lose its composited frame during a fade or page restore.
// Request a new frame without resetting a user's zoom, room or saved camera.
function refreshFrame(){
 if(document.hidden||context.isContextLost())return
 if(stage.clientWidth!==widthPx||stage.clientHeight!==heightPx)resize()
 dirty=true
}
canvas.addEventListener('transitionend',refreshFrame)
canvas.addEventListener('webglcontextrestored',refreshFrame)
addEventListener('pageshow',refreshFrame)
addEventListener('focus',refreshFrame)
const balconyBearing=164
$('latitude').textContent=site.latitude.toFixed(5)+'°'
$('longitude').textContent=site.longitude.toFixed(5)+'°'
const lights=setupLighting(scene,renderer,balconyBearing,()=>{dirty=true},layerList.hidden,progress)
$('resetLighting').onclick=()=>{$('sketchTime').value=$('sketchTime').defaultValue;restore(artFields,initial);lights.reset();resetLinework();updateLayers();persist()}
const directions=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
$('ticks').innerHTML=Array.from({length:72},(_,i)=>i?'<path stroke="currentColor" stroke-width="'+(i%18?1:2)+'" transform="rotate('+5*i+')" d="M0 -33v'+(i%18?i%3?2:5:8)+'"/>':'').join('')
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Amsterdam',hour:'2-digit',minute:'2-digit',second:'2-digit'})
function tick(){
 const forecast=get('weatherMode')==='forecast'&&get('lightStyle')!=='study'
 const time=forecast?$('sunTime').value:clock.format(new Date())
 $('clock').textContent=forecast?time+'  +'+get('weatherOffset')+' h':time
 if(wallClock.update(time)&&get('lightStyle')!=='path')dirty=true
}
tick();setInterval(tick,1000)
function instruments(){
 const v=camera.getWorldDirection(vec())
 const angle=scope.mode==='plan'?0:T.MathUtils.radToDeg(isOrbit(scope.mode)&&!flight?-controls.getAzimuthalAngle():Math.atan2(v.x,-v.z))
 const bearing=(angle+balconyBearing+360)%360
 const deg=n=>String(Math.round(n+360)%360).padStart(3,'0')+'°'
 $('degrees').textContent=deg(bearing)
 $('direction').textContent=directions[Math.round(bearing/22.5)%16]
 $('rose').setAttribute('transform','rotate('+(-bearing)+')')
 $('az').textContent=deg(angle)
 $('el').textContent=Math.round(-T.MathUtils.radToDeg(Math.asin(T.MathUtils.clamp(v.y,-1,1))))+'°'
}
$('controls').addEventListener('change',e=>{
 if(inside()&&e.target.tagName==='SELECT')e.target.blur()
})
const moves=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']
addEventListener('keydown',e=>{
 if(exporting)return
 if(loading)return
 const k=e.key.toLowerCase()
 if(k==='escape'){
  stop()
  if(measuring)toggleMeasure()
  else if(document.body.classList.contains('clean'))clean()
  else if(scope.focus||scope.only)exitFocus()
  else if(!closeGroup())panel(false)
  document.activeElement.blur()
  return
 }
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input:not([type=checkbox]),select,textarea'))return
 if(inside()&&moves.includes(k)){
  e.preventDefault()
  endFlight()
  if(!measuring)keys.add(k)
  return
 }
 if(e.repeat)return
 if(k==='h')clean()
 if(k==='r')setView(scope.mode)
 if(k==='a'&&!get('spin'))spin(true)
 if(k==='s')$('snap').click()
 if(k==='m'){document.body.classList.remove('clean');toggleMeasure()}
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>document.hidden?stop():refreshFrame())
canvas.addEventListener('pointerdown',e=>{
 canvas.focus()
 endFlight()
 if(!inside()||measuring)return
 canvas.setPointerCapture(e.pointerId)
 drag={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,shift:+$('shift').value}
})
canvas.addEventListener('pointermove',e=>{
 if(e.pointerId!==drag?.pointerId)return
 camera.rotation.y-=(e.clientX-drag.clientX)*.004
 if($('verticals').checked){
  const shift=$('shift')
  shift.value=drag.shift+(e.clientY-drag.clientY)*100/heightPx
  updateLens()
  sync()
 }else camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-(e.clientY-drag.clientY)*.004,-1.48,1.48)
 drag.clientX=e.clientX
 if(!$('verticals').checked)drag.clientY=e.clientY
 dirty=true
})
canvas.onlostpointercapture=()=>{
 if(drag&&$('verticals').checked&&drag.shift!==+$('shift').value)persist()
 drag=null
}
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
for(const view of bookmarks){
 if(view.fields.xray)view.fields.lightStyle='xray'
 if(view.fields.isolate==='Balcony bedroom')view.fields.isolate='Master bedroom'
 if(view.mode==='photo'){
  view.mode='fps'
  view.fields.verticals=true
  view.fields.eye=view.fields.tripod??Math.round(view.position[1]*1000)
 }else if(view.mode==='fps')view.fields.verticals??=false
}
const fields=[...prefs,'sketchTime','weatherMode','weatherOffset',...designFields,...overlays,'slice','depth','explode','height','tilt','bearing','follow','autoCut','roof','spin','sunlight','lamps','power']
const baseTitle=document.title
let viewName=''
function nameView(name){
 viewName=name
 document.title=name?name+' · '+baseTitle:baseTitle
 $('viewLink').hidden=true
}
function sharedHash(){
 if(location.hash.startsWith('#view/'))return location.hash
 if(location.search.startsWith('?view='))return '#view/'+location.search.slice(6)
 return ''
}
function viewURL(v){
 return new URL('/s?view='+viewHash(v).slice(6),location.href).href
}
function bookmarkURL(v){
 const url=viewURL(v)
 if(location.href!==url)history.pushState(null,'',url)
 nameView(v.name)
}
function currentView(name){
 endFlight()
 return {name,
  mode:scope.mode,focus:scope.focus,presentation:scope.presentation,only:scope.only,position:camera.position.toArray(),
  orbitZoom:camera===dollhouse?orbitDistance/camera.position.distanceTo(controls.target):undefined,
  target:controls.target.toArray(),orientation:camera.quaternion.toArray(),zoom:camera.zoom,
  light:lights.snapshot(),hiddenItems:[...layerList.hidden],doors:get('doors'),
  measuring,points:points.map(p=>p.toArray()),fields:{...snapshot(fields),isolate:scope.room}
 }
}
let copySequence=0
async function copyLink(button,v){
 const url=viewURL(v)
 // Start the CDN render while the sender switches to their messaging app.
 const sequence=++copySequence
 const status=$('previewStatus')
 const preview=location.hostname==='mijnhuis.vercel.app'
  ?fetch(url.replace('/s?view=','/api/preview?preview=')).then(async response=>{
    if(!response.ok||response.headers.get('content-type')!=='image/jpeg')return false
    return (await response.blob()).size>0
   }).catch(()=>false)
  :null
 status.textContent=preview?'Preparing preview…':''
 const input=$('viewLink')
 input.hidden=true
 try{
  await navigator.clipboard.writeText(url)
  const label=button.textContent
  button.disabled=true
  button.textContent='Copied'
  setTimeout(()=>{button.textContent=label;button.disabled=false},1600)
 }catch{
  input.value=url
  input.hidden=false
  input.select()
 }
 if(preview){
  const ready=await preview
  if(sequence!==copySequence)return
  status.textContent=ready?'Preview ready':'Preview unavailable · Link still works'
  setTimeout(()=>{if(sequence===copySequence)status.textContent=''},10000)
 }
}
$('copyView').onclick=e=>copyLink(e.currentTarget,currentView($('title').value.trim()||viewName||'Huis'))
function openView(v){
 endFlight()
 stop()
 $('orbitLens').value=v.fields.orbitLens??38
 setView(v.mode,{room:v.fields.isolate??'',focus:v.focus,presentation:v.presentation,only:v.only});setDoors(v.doors??(v.closed?'closed':'open'))
 resetDesign()
 layerList.restore(v.hiddenItems)
 restore(overlays,initial)
 restore([...cinematicFields,'focusPoint','pathDenoise',...abstractionFields,'studyRange'],initial)
 $('weatherMode').value='off'
 $('weatherOffset').value=0
 $('autoCut').value='section'
 restore(fields,v.fields)
 // Applying a style interactively picks defaults for sunlight and stroke.
 // A complete bookmark already supplies both, including intentional zeros.
 if(v.light){
  lights.restore(v.light)
  previousStyle=get('lightStyle')
 }else if(v.fields.lightStyle)$('lightStyle').oninput()
 applyStyle()
 if(v.measuring)toggleMeasure()
 points=(v.points??[]).map(p=>vec(...p))
 camera.position.fromArray(v.position)
 camera.zoom=v.zoom
 if(inside())camera.quaternion.fromArray(v.orientation)
 else{controls.target.fromArray(v.target);controls.update()}
 resize()
 if(camera===dollhouse&&v.orbitZoom)moveOrbit(orbitDistance/v.orbitZoom)
 updateLayers();updateGrid()
 if(narrow.matches)panel(false)
 canvas.focus()
}
function showViews(){
 $('list').replaceChildren()
 bookmarks.forEach((v,i)=>{
  const row=document.createElement('div'),go=document.createElement('button'),remove=document.createElement('button')
  go.textContent=v.name
  go.onclick=()=>{openView(v);bookmarkURL(v)}
  const copy=document.createElement('button')
  copy.textContent='Copy link'
  copy.setAttribute('aria-label','Copy link to '+v.name)
  copy.onclick=()=>copyLink(copy,v)
  remove.textContent='×'
  remove.setAttribute('aria-label','Delete '+v.name)
  remove.onclick=()=>{bookmarks.splice(i,1);write('views',bookmarks);showViews()}
  row.append(go,copy,remove);$('list').append(row)
 })
}
$('save').onsubmit=e=>{
 e.preventDefault()
 const v=currentView($('title').value.trim()||'View '+(bookmarks.length+1))
 bookmarks.push(v)
 bookmarkURL(v)
 $('title').value=''
 write('views',bookmarks);showViews()
}
showViews()
applyStyle()
clearMeasure()
resetSection()
setView('iso')
function focusBalcony(){
 if(location.hash==='#outside'){setView('outside');panel(false);return}
 const entrance=location.hash==='#entrance'
 if(!entrance&&location.hash!=='#balcony')return
 setView('iso',{room:''})
 resetSection()
 $('follow').checked=false
 if(entrance)controls.target.set(6.16,1.17,.25)
 else controls.target.set(4.25,1.17,-9.82)
 if(entrance)camera.position.set(12.5,7,15)
 else camera.position.set(-6,8,-29)
 camera.zoom=(camera.right-camera.left)/Math.max(6.3,4.65*widthPx/heightPx)
 camera.updateProjectionMatrix()
 controls.update()
 updateLayers()
 panel(false)
}
focusBalcony()
function routeView(){
 if(!sharedHash()){
  nameView('')
  if(!location.hash)setView('iso',{room:''})
  else focusBalcony()
  return
 }
 openingLink=true
 try{
  const v=parseView(sharedHash())
  for(const id of fields){
   const input=$(id)
   if(input.options&&Object.hasOwn(v.fields,id)&&!Array.from(input.options).some(o=>o.value===String(v.fields[id])))throw Error('Unknown option '+id)
  }
  openView(v)
  nameView(v.name)
 }catch(error){
  console.warn('Invalid view link',error)
  nameView('')
  history.replaceState(null,'','/')
 }finally{openingLink=false}
}
addEventListener('popstate',()=>{if(!loading)routeView()})
function approach(t){
 const eased=1-(1-t)**4
 const rise=Math.max(.001,eased)
 for(const mesh of arrival.walls)mesh.scale.y=rise
 dirty=true
 // World heading is measured clockwise from -Z, offset by the balcony bearing.
 const heading=T.MathUtils.degToRad(-balconyBearing+(135+balconyBearing-360)*eased)
 const polar=T.MathUtils.lerp(.0001,Math.PI/3,eased)
 camera.position.setFromSphericalCoords(arrival.radius,polar,-heading).add(controls.target)
 if(t===1){
  camera.position.copy(arrival.end)
  arrival=null
 }
 controls.update()
}
async function start(){
 await load()
 resize()
 if(sharedHash())routeView()
 if(scope.mode==='iso'&&!sharedHash()&&!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const walls=parts.filter(({userData:d})=>d.group==='wall'||d.frame||d.glazing||d.door)
  arrival={walls,end:camera.position.clone(),radius:camera.position.distanceTo(controls.target)}
  approach(0)
 }
 progress(98)
 draw()
 await paint()
 await reveal()
 loading=false
 refreshFrame()
 if(arrival)arrival.start=performance.now()
}
start().catch(failed)
let last=performance.now()
renderer.setAnimationLoop(now=>{
 if(exporting)return
 if(loading||context.isContextLost()||!widthPx||!heightPx)return
 if(onSheet()){if(dirty)draw();return}
 if(arrival)approach(T.MathUtils.clamp((now-arrival.start)/1350,0,1))
 animateDoors()
 const dt=T.MathUtils.clamp((now-last)/1000,0,.15)
 last=now
 animateCupboard(dt)
 if(flight){
  animateView(performance.now())
  if(flight)return
 }
 if(inside())walk(dt)
 else if(snap){
  let t=T.MathUtils.clamp((performance.now()-snap.start)/300,0,1)
  t=t*t*(3-2*t)
  applySnap(t)
 }else if(isOrbit(scope.mode)&&!measuring&&get('spin')){
  controls.autoRotate=true
  controls.autoRotateSpeed=get('speed')*(get('reverse')?-1:1)
  controls.update(dt)
  controls.autoRotate=false
 }
 const movingWeather=lights.animate(now)
 if(dirty)draw()
 else if(get('lightStyle')==='path')refinePath(performance.now())
 else if(movingWeather){
  // Falling drops neither cast shadows nor move the building.
  renderer.shadowMap.autoUpdate=false
  try{draw()}finally{renderer.shadowMap.autoUpdate=true}
 }
})
