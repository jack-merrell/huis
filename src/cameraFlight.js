import * as T from 'three'

const {lerp,degToRad}=T.MathUtils
export function pose(camera,target){
 const fps=camera.isPerspectiveCamera
 const radius=fps?1.6:camera.position.distanceTo(target)
 const back=new T.Vector3(0,0,1).applyQuaternion(camera.quaternion)
 const focus=camera.position.clone().addScaledVector(back,-radius)
 // For an offset orthographic view the screen centre differs from the orbit target.
 if(!fps&&camera.view?.enabled){
  const v=camera.view
  const shift=new T.Vector3(v.offsetX*(camera.right-camera.left)/v.fullWidth,
   -v.offsetY*(camera.top-camera.bottom)/v.fullHeight,0)
  focus.add(shift.divideScalar(camera.zoom).applyQuaternion(camera.quaternion))
 }
 const height=fps?2*radius*Math.tan(degToRad(camera.fov)/2):camera.top-camera.bottom
 return {focus,radius,shift:fps?camera.projectionMatrix.elements[9]:0,yaw:Math.atan2(back.x,back.z),pitch:Math.asin(T.MathUtils.clamp(back.y,-1,1)),
  height:height/camera.zoom,perspective:fps?1:0}
}

export function flightPose(a,b,t){
 // Quintic ease with zero velocity and acceleration at both ends.
 const u=t*t*t*(10+t*(6*t-15))
 const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
 const perspective=lerp(a.perspective,b.perspective,u)
 // Rise over the walls on the way to and from eye height.
 const lift=4*u*(1-u)*Math.abs(b.perspective-a.perspective)
 const pitch=lerp(a.pitch,b.pitch,u)
 return {
  shift:lerp(a.shift,b.shift,u),
  focus:a.focus.clone().lerp(b.focus,u),
  radius:lerp(a.radius,b.radius,u),
  yaw:a.yaw+turn*u,
  pitch:lerp(pitch,1.38,lift*.85),
  height:Math.exp(lerp(Math.log(a.height),Math.log(b.height),u)),
  perspective
 }
}

export function frameCamera(camera,p,aspect){
 const {focus,radius,yaw,pitch,height,perspective}=p
 camera.rotation.set(-pitch,yaw,0,'YXZ')
 camera.position.set(0,0,radius).applyQuaternion(camera.quaternion).add(focus)
 // Blend the two projections at the focus plane. At depth d the
 // homogeneous divisor is (1-perspective) + perspective*d/radius.
 const a=1-perspective,b=perspective/radius
 const near=.04,far=150
 const slope=(2*a+b*(far+near))/(far-near)
 camera.projectionMatrix.set(
  2/(height*aspect),0,0,0,
  0,2/height,p.shift*b,-p.shift*a,
  0,0,-slope,-a-near*(slope+b),
  0,0,-b,a)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
}
