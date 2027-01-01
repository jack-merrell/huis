import {Group,MathUtils} from 'three'

// Blender's hands are modelled at 10:10:00 in apartment coordinates.
const rest=new Map([['Morrison | hour',305],['Morrison | minute',60],['Morrison | seconds',0]])
export const isClockHand=id=>rest.has(id)

export function createWallClock(){
 const hands=new Map()
 function attach(mesh){
  const id=mesh.userData.ids[0]
  if(!isClockHand(id))return mesh
  const axle=new Group(),offset=new Group()
  axle.position.set(8.3695,1.72,0)
  offset.position.copy(axle.position).negate()
  axle.add(offset)
  offset.add(mesh)
  hands.set(id,{axle,mesh})
  return axle
 }
 function update(time){
  const [h,m,s=0]=time.split(':').map(Number)
  if(![h,m,s].every(Number.isFinite))return false
  const minutes=m+s/60
  const angles=[(h%12+minutes/60)*30,minutes*6,s*6]
  let changed=false,index=0
  for(const [id,start] of rest){
   const angle=MathUtils.degToRad(start-angles[index++])
   const hand=hands.get(id)
   if(!hand||hand.axle.rotation.z===angle)continue
   hand.axle.rotation.z=angle
   changed ||= hand.mesh.visible
  }
  return changed
 }
 return {attach,update}
}
