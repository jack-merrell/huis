import assert from 'node:assert/strict'
import * as T from 'three'
import {pose,flightPose,frameCamera} from '../src/cameraFlight.js'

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
