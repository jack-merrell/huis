import assert from 'node:assert/strict'
import * as T from 'three'
import {pose,flightPose,frameCamera} from '../src/cameraFlight.js'
import {photoProjection} from '../src/photography.js'

const aspect=1.6
const focus=new T.Vector3(5,.8,-5)
const views=[
 [-9,16,17,17],[0,22,.0001,22],[-6,5,-32,38],[1,.4,-2,0],
 [0,0,-22,13.6],[0,0,22,13.6],[22,0,0,13.6],[-22,0,0,13.6]
].map(([x,y,z,w])=>{
 const camera=w?new T.OrthographicCamera(-w/2,w/2,w/2/aspect,-w/2/aspect):new T.PerspectiveCamera(70,aspect)
 camera.position.copy(focus).add(new T.Vector3(x,y,z))
 camera.lookAt(focus)
 camera.zoom=w===17?1.8:1
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld()
 return camera
})
const photo=new T.PerspectiveCamera()
photo.position.copy(focus).add(new T.Vector3(1,.65,3))
photo.rotation.set(0,.32,0,'YXZ')
photo.updateMatrixWorld()
for(const [width,height] of [[390,844],[1440,900]]){
 for(const lens of [14,24,70]){
  for(const shift of [-45,0,27,45]){
   photoProjection(photo,width,height,lens,shift)
   const foot=focus.clone().setY(0).project(photo)
   const top=focus.clone().setY(2.43).project(photo)
   assert(Math.abs(top.x-foot.x)<1e-8)
   const horizon=focus.clone().setY(photo.position.y).project(photo)
   assert(Math.abs(horizon.y+2*shift/100)<1e-8)
   assert(Math.abs(photo.getFocalLength()-lens)<1e-8)
  }
 }
}
views.push(photo)
for(const lens of [8,16,24,38,70,120]){
 const orbit=new T.PerspectiveCamera()
 orbit.userData.orbit=true
 orbit.setViewOffset(1440,900,110,60,1440,900)
 orbit.setFocalLength(lens)
 orbit.position.copy(focus).add(new T.Vector3(-1,1,-1).setLength(lens*.6))
 orbit.lookAt(focus)
 orbit.updateMatrixWorld()
 assert(Math.abs(orbit.getFocalLength()-lens)<1e-8)
 const p=pose(orbit,focus)
 assert(p.focus.distanceTo(focus)<1e-7)
 assert(!p.fps)
 const halfway=flightPose(p,{...p,perspective:0},.5)
 assert.equal(halfway.pitch,p.pitch)
 assert.equal(halfway.perspective,.5)
 views.push(orbit)
}
const moving=new T.PerspectiveCamera()
for(const from of views)for(const to of views){
 if(from===to)continue
 const a=pose(from,focus),b=pose(to,focus)
 for(const t of [0,.05,.5,.95,1]){
  const p=flightPose(a,b,t)
  frameCamera(moving,p,aspect)
  assert(moving.projectionMatrixInverse.elements.every(Number.isFinite))
  if(t!==0&&t!==1)continue
  const end=t===0?from:to
  assert(moving.position.distanceTo(end.position)<1e-6)
  for(const v of [focus,new T.Vector3(4,1,-6)]){
   const actual=v.clone().project(moving),expected=v.clone().project(end)
   assert(Math.hypot(actual.x-expected.x,actual.y-expected.y)<1e-6)
  }
 }
}
console.log(`All ${views.length*(views.length-1)} camera transitions match their endpoint framing`)

// Mobile controls move the screen centre, but leave the orbit pivot intact.
for(const [width,height,x,y] of [[390,844,0,214],[812,375,199,0]]){
 const view=views[0].clone()
 view.top=view.right*height/width
 view.bottom=-view.top
 view.setViewOffset(width,height,x,y,width,height)
 frameCamera(moving,pose(view,focus),width/height)
 for(const point of [focus,new T.Vector3(4,1,-6)]){
  const a=point.clone().project(moving),b=point.clone().project(view)
  assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-6)
 }
}
console.log('Mobile panel framing matches in portrait and landscape')

const {designs,nextView,includesDesign}=await import('../src/viewState.js')
const flat=nextView({},'iso')
let current=flat
assert.equal(Object.keys(designs).length,5)
const only=nextView(flat,'iso',{only:true})
assert.equal(only.only,true)
assert.deepEqual(nextView(only,'iso'),flat)
for(const [focus,design] of Object.entries(designs)){
 for(const presentation of ['focus','isolate','sheet']){
  const orbit=nextView(only,'perspective',{focus,presentation})
  assert.deepEqual(orbit,{mode:'perspective',room:design.room,focus,presentation})
  assert.deepEqual(nextView(flat,'perspective',orbit),orbit)
  const state=nextView(only,'iso',{focus,presentation})
  assert.deepEqual(state,{mode:'iso',room:design.room,focus,presentation})
  assert.deepEqual(nextView(flat,'iso',state),state)
  assert.deepEqual(nextView(state,'iso'),flat)
  assert.deepEqual(nextView(state,'plan'),{...flat,mode:'plan'})
 }
 current=nextView(current,'iso',{focus})
 assert.equal(current.room,design.room)
 assert.deepEqual(Object.keys(designs).filter(id=>includesDesign(current,id)),[focus])
 assert.deepEqual(nextView(current,'iso'),flat)
 assert.deepEqual(nextView(flat,'iso',current),current)
 const hall=nextView(current,'iso',{room:'Hall'})
 assert.equal(hall.focus,null)
 assert.equal(nextView(hall,'plan').room,'Hall')
 for(const mode of ['fps','outside'])assert.deepEqual(nextView(current,mode),{...flat,mode})
}
console.log('Design focus and room transitions passed')
