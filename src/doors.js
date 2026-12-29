import * as T from 'three'
// Plan hinge coordinates and signed Y rotations from the exported open leaves.
export const hinges={
 D02:[2.92841,-4.36,-34], D03:[2.795,-4.19818,32],
 D04:[3.59754,-3.11,-33], D05:[6.18474,-.21384,32],
 D06:[6.91786,-4.261405,-31], D07:[5.904675,-8.18617,-84], D08:[2.73,-.03,-81]
}

// Unit normals point into the swing, including the two angled frames.
const normals={
 D02:[0,-1],D03:[-1,0],D04:[0,-1],D05:[1,0],
 D06:[.66151,-.74994],D07:[-.98691,-.16126],D08:[-1,0]
}
// Wide swings need the pivot beyond the 42.5 mm frame face.
// The bathroom door first meets the bedroom jamb at 161 degrees.
const wideSwing=new Map([['D02',130],['D04',160],['D06',130]])
const openings={open:90,ajar:15,closed:0}
export function doorRotation(id,pose){
 const degrees=pose==='open'?(wideSwing.get(id)??openings.open):openings[pose]
 return -Math.sign(hinges[id][2])*T.MathUtils.degToRad(degrees)
}

export function doorAssembly(id){
 const [x,z,close]=hinges[id]
 const [nx,nz]=normals[id]
 const normal=new T.Vector3(nx,0,nz).normalize()
 const pivot=new T.Group(),contents=new T.Group()
 const axis=new T.Vector3(0,1,0)
 const origin=new T.Vector3(x,0,z)
 const balcony=id==='D07'
 // Rotate around the hinge barrel outside the leaf, not its centreline.
 const barrel=normal.clone().multiplyScalar(wideSwing.has(id) ? .046 : balcony ? .026 : .022)
 pivot.position.copy(origin).add(barrel)
 if(balcony){
  // Seat the leaf in the deep reveal and clear the casing at 2.020 m.
  pivot.position.addScaledVector(normal,.075)
  contents.scale.y=2.005/2.022
 }else if(id!=='D08'){
  // Allow a 2 mm reveal at the hinge jamb. The store already has one.
  pivot.position.addScaledVector(normal.applyAxisAngle(axis,Math.sign(close)*Math.PI/2),.002)
 }
 contents.rotation.y=T.MathUtils.degToRad(close)
 contents.position.copy(origin).applyQuaternion(contents.quaternion).negate().sub(barrel)
 contents.position.y=.013*(1-contents.scale.y)
 pivot.add(contents)
 return {id,pivot,contents}
}
