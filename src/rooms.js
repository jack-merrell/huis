import {Plane,Vector3,ShaderChunk} from 'three'

// Plan coordinates (metres, depth towards the street). Cut through shared
// partitions so each room retains the inside face of its walls.
const left=x=>[1,0,-x],right=x=>[-1,0,x],start=d=>[0,1,-d],end=d=>[0,-1,d]
// Initial view from the entrance side of enclosed rooms.
const views={
 Kitchen:[-5,12,-17], Hall:[10,18,-11], Bath:[-3,14,-18],
 WC:[19,11,-3], 'Boiler room':[19,8,2], Storage:[2,9,-19], Balcony:[-2,16,18]
}
const rooms=[
 ['Living room',5.07,10.42,3.705,9.59,[[left(6.92),start(4.36)],[[1,1,-11.15],start(4.36)],[left(6.11),[-.159,-1,8.89]]]],
 ['Kitchen',7.55,10.42,-.23,4.14,[[left(8.58),end(3.705)]]],
 ['Hall',2.80,7.55,-.23,4.36,[[left(5.05),start(3.11)],[left(6.19),start(2.22)],[[-1,-1,11.27],end(3.74)]]],
 ['Bedroom',-.23,2.80,-.23,4.36],
 ['Balcony bedroom',-.23,5.07,4.36,9.59,[[right(2.85),[-.159,-1,8.93]]]],
 ['Bath',2.80,5.00,.905,3.11],
 ['WC',5.00,6.19,-.23,1.426],
 ['Boiler room',5.00,6.19,1.426,2.22],
 ['Storage',2.80,5.00,-.23,.905],
 ['Balcony',2.80,6.11,7.95,10.20,[],[[.159,1,-8.93],[1,.159,-4.15],[-1,-.159,7.46],[-.159,-1,10.65]]]
]
function plane([x,d,c]){
 return new Plane(new Vector3(x,0,-d),c).normalize()
}
export const footprints=new Map(rooms.map(([name,x0,x1,d0,d1,corners=[],boundary])=>{
 const planes=[...(boundary??[left(x0),right(x1),start(d0),end(d1)]),...corners.flat()].map(plane)
 // Keep the shader program stable when switching between room shapes.
 while(planes.length<10)planes.push(planes[0])
 const contains=p=>planes.every((v,i)=>v.distanceToPoint(p)>=0||
   (i>=4&&planes[i^1].distanceToPoint(p)>=0))
 return [name,{name,x0,x1,d0,d1,planes,contains,view:views[name],cutOffset:x1-x0 < 2.5 ? .06 : .23}]
}))

// Three projects global planes to view space before local cut planes. Each
// pair after the bounding box removes a corner only when BOTH tests fail.
const outside=i=>`(dot(vClipPosition,clippingPlanes[${i}].xyz)>clippingPlanes[${i}].w)`
const cuts=[4,6,8].map(i=>`if(${outside(i)} && ${outside(i+1)}) discard;`).join('\n')
export const hardClip=`
 #if NUM_CLIPPING_PLANES > 0
  #if NUM_CLIPPING_PLANES >= 10
   #ifndef WALL_WINDING
    for(int j=0;j<4;j++){if(${outside('j')}) discard;}
    ${cuts}
   #endif
   for(int j=10;j<NUM_CLIPPING_PLANES;j++){if(${outside('j')}) discard;}
  #else
   for(int j=0;j<NUM_CLIPPING_PLANES;j++){if(${outside('j')}) discard;}
  #endif
 #endif
`
// Keep normal Three clipping for the whole flat. Depth, ink and shaded passes
// must use the same boundary. Stencil winding needs the unbroken wall shell.
export function installRoomClipping(){
 ShaderChunk.clipping_planes_fragment=`
 #if NUM_CLIPPING_PLANES >= 10
 ${hardClip}
 #else
 ${ShaderChunk.clipping_planes_fragment}
 #endif
 `
}
