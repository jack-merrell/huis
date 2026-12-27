import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
for (const path of [...process.argv.slice(2),'public/model.json']){
 const m=JSON.parse(fs.readFileSync(path))
 const hits=[0,0,0]
 for(const k of ['wall01','wall02']){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(m[k],3))
 const p=new T.EdgesGeometry(g,30).attributes.position
 for(let i=0;i<p.count;i+=2){
 const [a,b]=[i,i+1].map(j=>new T.Vector3().fromBufferAttribute(p,j))
 if(Math.min(a.y,b.y)<2.429)continue
 const mid=a.lerp(b,.5)
 ;[[3.74717,4.36],[6.80608,4.36],[5.075,4.41]].forEach(([x,y],j)=>{if(Math.hypot(mid.x-x,mid.z+y)<.0001)hits[j]++})
 }
 }
 console.log(path,hits)
 if(path==='public/model.json')assert.deepEqual(hits,[0,0,0])
}
