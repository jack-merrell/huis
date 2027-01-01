import * as T from 'three'
import {front,side,levels,area,step,windows} from './sunGrid.js'

const $=id=>document.getElementById(id)
export const studyFields=['studyMode','studyRange','studyWindow','studyFrom','studyTo']
const colours=['#172c85','#087ec6','#16b783','#e3dd42','#ff9226','#cf2529']
const ramp=colours.map(c=>new T.Color(c))
const minutes=id=>{
 const [h,m]=$(id).value.split(':').map(Number)
 return h*60+m
}
function studyWindow(){
 return windows[$('studyWindow').value]??[minutes('studyFrom'),minutes('studyTo')]
}

// Sample only horizontal finish triangles at floor level, excluding the
// structural slab, wall footprints and openings outside the apartment.
function markFloor(floor,a,b,c){
 if(Math.abs(a.y)>.004||Math.abs(b.y)>.004||Math.abs(c.y)>.004)return
 const x=p=>(p.x+1)/step-.5,z=p=>(front-p.z)/step-.5
 const X=x(a),Z=z(a),u=x(b)-X,v=z(b)-Z,s=x(c)-X,t=z(c)-Z
 const det=u*t-s*v
 if(!det)return
 const left=Math.max(0,Math.ceil(X+Math.min(0,u,s))),right=Math.min(side-1,X+Math.max(0,u,s))
 const top=Math.max(0,Math.ceil(Z+Math.min(0,v,t))),bottom=Math.min(side-1,Z+Math.max(0,v,t))
 for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
  const r=((i-X)*t-(j-Z)*s)/det,l=((j-Z)*u-(i-X)*v)/det
  if(r>=0&&l>=0&&r+l<=1)floor[j*side+i]=1
 }
}

// Exploding the diagram moves the drawing only. Test the assembled building.
function separation(mesh){
 return mesh.position.y-(mesh.userData.baseY??mesh.position.y)
}

function collect(meshes){
 const floor=new Uint8Array(area)
 const count=mesh=>(mesh.geometry.index??mesh.geometry.attributes.position).count
 const geometry=new Float32Array(meshes.reduce((sum,m)=>sum+count(m)*3,0))
 const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
 let offset=0
 for(const mesh of meshes){
  mesh.updateWorldMatrix(true,false)
  const dy=separation(mesh)
  const {index,attributes}=mesh.geometry
  for(let i=0;i<count(mesh);i+=3){
   for(let j=0;j<3;j++){
    const p=points[j].fromBufferAttribute(attributes.position,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld)
    p.y-=dy
    geometry[offset++]=p.x-5
    geometry[offset++]=p.y-1.25
    geometry[offset++]=p.z+6-front
   }
   if(mesh.userData.floorPart)markFloor(floor,...points)
  }
 }
 return {geometry,floor}
}

export function createSunStudy(redraw,progress){
 const volume=new T.Data3DTexture(new Uint8Array(area*levels),side,side,levels)
 volume.format=T.RedFormat
 volume.minFilter=volume.magFilter=T.LinearFilter
 volume.needsUpdate=true
 function material(lit,mesh){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,clippingPlanes:lit.clippingPlanes,
   alphaMap:lit.alphaMap,alphaTest:lit.alphaTest,polygonOffset:true,polygonOffsetFactor:lit.polygonOffsetFactor,polygonOffsetUnits:2})
  const lift={value:0}
  mat.onBeforeRender=()=>{lift.value=separation(mesh)}
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{lift,exposureMap:{value:volume},ramp:{value:ramp}})
   shader.vertexShader='uniform float lift; varying vec3 sitePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    sitePoint=(modelMatrix*vec4(transformed,1.)).xyz;
    sitePoint.y-=lift;`)
   shader.fragmentShader='varying vec3 sitePoint; uniform highp sampler3D exposureMap; uniform vec3 ramp[6];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 normalSun=normalize(cross(dFdx(sitePoint),dFdy(sitePoint)));
    vec3 p=sitePoint+normalSun*.044;
    // Use the same floor slice as the room statistics.
    if(abs(sitePoint.y)<.004&&normalSun.y>.9)p.y=.006;
    vec3 grid=vec3((p.x+1.)/12.,(${front}-p.z)/12.,((p.y-.006)/${step}+.5)/${levels}.);
    float t=texture(exposureMap,grid).r*5.;
    int lo=min(4,int(t));
    outgoingLight=mix(ramp[lo],ramp[lo+1],t-float(lo));
    #include <opaque_fragment>`)
  }
  return mat
 }
 let worker,serial=0,modelKey,dateKey,lastKey,windowKey,pending,timer,busy=false
 const status=$('studyStatus')
 function working(active){
  $('instrument').classList.toggle('studying',active&&!document.body.classList.contains('loading'))
  $('squareRender').disabled=$('capture').disabled=active
 }
 function clear(){
  clearTimeout(timer)
  worker?.terminate()
  worker=null
  busy=false
  pending=null
  modelKey=dateKey=lastKey=windowKey=null
  working(false)
 }
 function send(){
  if(!pending||busy)return
  const job=pending
  pending=null
  if(!worker){
   worker=new Worker(new URL('./sunWorker.js',import.meta.url),{type:'module'})
   worker.onerror=e=>{
    console.error(e)
    const failed=lastKey
    clear()
    lastKey=failed
    status.textContent='Study failed. Change date to retry.'
   }
   worker.onmessage=({data})=>{
    if(data.progress!=null){
     if(data.id===serial)progress(data.progress)
     return
    }
    busy=false
    if(data.id!==serial){send();return}
    volume.image.data=data.pixels
    volume.needsUpdate=true
    const hours=data.scale/60
    const instant=data.instant
    $('studyHigh').textContent=instant?'Sun':(data.auto?hours.toFixed(2)+' h':'8 h+')
    $('studyLow').textContent=instant?'Shade':'0 h'
    $('studyMid').textContent=instant?'':(data.auto?(hours/2).toFixed(2)+' h':'4 h')
    $('studyTable').innerHTML=data.stats.map(([name,max,pct])=>
     '<tr><th>'+name+'</th><td>'+max.toFixed(2)+'</td><td>'+pct.toFixed(1)+'%</td></tr>').join('')
    status.textContent=data.minutes?(data.minutes/60).toFixed(2)+' daylight hours in window':'No daylight in window'
    working(false)
    redraw()
   }
  }
  const {id,start,end,instant}=job
  const message={id,start,end,instant,auto:job.auto}
  const transfers=[]
  if(modelKey!==job.model){
   Object.assign(message,collect(job.meshes))
   transfers.push(message.geometry.buffer,message.floor.buffer)
   modelKey=job.model
   dateKey=null
  }
  if(dateKey!==job.date){
   message.directions=[]
   const midnight=job.time.startOf('day')
   for(let minute=0;minute<1440;minute+=15){
    const t=midnight.set({hour:Math.floor(minute/60),minute:minute%60+7,second:30})
    const sun=job.position(t)
    if(sun.altitude>0)message.directions.push([minute,sun.direction.toArray()])
   }
   dateKey=job.date
  }
  busy=true
  worker.postMessage(message,transfers)
 }
 function update(parts,time,solar,position){
  const instant=$('studyMode').value==='instant'
  const auto=$('studyRange').value==='auto'
  const [start,end]=instant?[0,1440]:studyWindow()
  if(!(start<end)){
   if(lastKey==='invalid')return
   clear()
   lastKey='invalid'
   volume.image.data.fill(0)
   volume.needsUpdate=true
   $('studyLow').textContent=$('studyHigh').textContent=''
   $('studyMid').textContent='—'
   status.textContent='Choose an end after the start.'
   $('studyTable').replaceChildren()
   return
  }
  const date=time.toISODate()
  const meshes=[],keys=[]
  for(const mesh of parts){
   const {group,glazing}=mesh.userData
   if(glazing||!(mesh.visible||group==='roof'||group==='wall'&&$('walls').checked))continue
   meshes.push(mesh)
   keys.push(mesh.id)
   if(mesh.parent?.isGroup||mesh.userData.layer==='deskDrawers'){
    mesh.updateWorldMatrix(true,false)
    keys.push(mesh.matrixWorld.elements.map((v,i)=>(i===13?v-separation(mesh):v).toFixed(3)).join(','))
   }
  }
  const model=keys.join('|')
  const key=[model,date,auto,start,end,instant?time.toFormat('HH:mm'):'total'].join('/')
  if(key===lastKey)return
  lastKey=key
  clearTimeout(timer)
  const newDay=model!==modelKey||date!==dateKey
  if(newDay||windowKey!==start+'-'+end){
   if(newDay&&busy)clear()
   windowKey=start+'-'+end
   $('studyTable').replaceChildren()
   lastKey=key
   progress(0)
   working(true)
   status.textContent='Sampling direct sun…'
  }
  pending={id:++serial,auto,model,date,meshes,start,end,time,position,instant:instant?(solar.altitude>0?solar.direction.toArray():[]):null}
  timer=setTimeout(send,newDay?120:15)
 }
 return {material,update,clear}
}
