import {Vector3} from 'three'
import {footprints} from './rooms.js'
import {front,side,levels,area,step,interval,statistics} from './sunGrid.js'

// Cast a parallel grid of rays towards the sun. In ray coordinates, triangle
// intersections are linear across each scanline. Keep only the sunniest hit
// (largest distance along the sun vector) on each ray.
const N=1024,scale=N/18
const hits=new Float32Array(N*N)
const count=area*levels
let triangles,rooms,day=[],totals=new Uint16Array(count),range=''
function exposure([x,y,z]){
 const h=Math.hypot(x,z)||1
 const u=z/h,v=-x/h,b=-x*y/h,c=-z*y/h
 const t=triangles
 hits.fill(-Infinity)
 for(let i=0;i<t.length;i+=9){
  const ax=t[i],ay=t[i+1],az=t[i+2]
  const bx=t[i+3]-ax,by=t[i+4]-ay,bz=t[i+5]-az
  const cx=t[i+6]-ax,cy=t[i+7]-ay,cz=t[i+8]-az
  const X=N/2+scale*(u*ax+v*az),Y=N/2+scale*(b*ax+h*ay+c*az)
  const U=scale*(u*bx+v*bz),V=scale*(b*bx+h*by+c*bz)
  const S=scale*(u*cx+v*cz),T=scale*(b*cx+h*cy+c*cz)
  const det=U*T-V*S
  if(Math.abs(det)<1e-7)continue
  const lo=Math.max(0,Math.ceil(X+Math.min(0,U,S))),hi=Math.min(N-1,Math.floor(X+Math.max(0,U,S)))
  const bottom=Math.max(0,Math.ceil(Y+Math.min(0,V,T))),top=Math.min(N-1,Math.floor(Y+Math.max(0,V,T)))
  const d=ax*x+ay*y+az*z,e=bx*x+by*y+bz*z,f=cx*x+cy*y+cz*z
  for(let j=bottom;j<=top;j++)for(let k=lo;k<=hi;k++){
   const r=((k-X)*T-(j-Y)*S)/det
   if(r<0||r>1)continue
   const s=((j-Y)*U-(k-X)*V)/det
   if(s<0||s+r>1)continue
   const a=j*N+k
   hits[a]=Math.max(hits[a],d+e*r+f*s)
  }
 }
 // One bit per sample per quarter-hour. The first slice sits on the floor.
 const bits=new Uint32Array(count/32)
 for(let j=0;j<levels;j++)for(let k=0;k<side;k++){
  const py=j*step+.006-1.25,pz=6-(k+.5)*step
  const base=j*area+k*side
  for(let i=0;i<side;i++){
   const px=(i+.5)*step-6
   const a=Math.round(N/2+scale*(u*px+v*pz)),l=Math.round(N/2+scale*(b*px+h*py+c*pz))
   const index=base+i
   if(px*x+py*y+pz*z+.012>=hits[l*N+a])bits[index>>5]|=1<<(index&31)
  }
 }
 return bits
}

function add(bits,weight){
 for(let i=0;i<bits.length;i++){
  let word=bits[i]
  while(word){
   totals[32*i+31-Math.clz32(word&-word)]+=weight
   word&=word-1
  }
 }
}
function roomSamples(floor){
 const groups=Array.from(footprints,([name,room])=>({name,room,indices:[]}))
 const p=new Vector3()
 for(let i=0;i<area;i++){
  if(!floor[i])continue
  p.set((i%side+.5)*step-1,0,front-(Math.floor(i/side)+.5)*step)
  groups.find(g=>g.room.contains(p))?.indices.push(i)
 }
 return groups
}
self.onmessage=({data})=>{
 const {id,geometry,floor,directions,start,end,instant}=data
 if(geometry){
  triangles=geometry
  rooms=roomSamples(floor)
 }
 if(directions){
  range=''
  day=directions.map(([minute,dir])=>({minute,dir}))
 }
 const active=day.filter(slot=>interval(start,end,slot.minute))
 const minutes=active.reduce((n,s)=>n+interval(start,end,s.minute),0)
 if(!instant&&range!==start+'-'+end){
  totals.fill(0)
  for(const [i,slot] of active.entries()){
   slot.bits??=exposure(slot.dir)
   add(slot.bits,interval(start,end,slot.minute))
   postMessage({id,progress:Math.floor(100*(i+1)/active.length)})
  }
  range=start+'-'+end
 }
 const scale=data.auto?minutes:480
 const stats=instant?[]:rooms.map(({name,indices})=>[name,...statistics(totals,indices)])
 const pixels=new Uint8Array(count)
 if(instant){
  if(instant.length){
   const bits=exposure(instant)
   for(let i=0;i<count;i++)pixels[i]=(bits[i>>5]>>>(i&31)&1)*255
  }
 }else if(minutes){
  for(let i=0;i<count;i++)pixels[i]=Math.min(255,Math.round(255*totals[i]/scale))
 }
 postMessage({id,minutes,scale,auto:data.auto,stats,pixels,instant:!!instant},[pixels.buffer])
}
