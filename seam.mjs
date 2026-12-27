import * as T from 'three'
import fs from 'node:fs'
const m=JSON.parse(fs.readFileSync(process.argv[2]||'public/model.json'))
const g=new T.BufferGeometry()
g.setAttribute('position',new T.Float32BufferAttribute(m.wall01,3))
const p=new T.EdgesGeometry(g,30).attributes.position
for(let i=0;i<p.count;i+=2){
 const [a,b]=[i,i+1].map(j=>new T.Vector3().fromBufferAttribute(p,j))
 if(Math.abs(a.y-2.43)<.001&&Math.abs(b.y-2.43)<.001&&Math.abs(a.z+4.31)<.001&&Math.abs(b.z+4.31)<.001&&Math.max(a.x,b.x)>3.8&&Math.min(a.x,b.x)<6.2)console.log(a.x,b.x)
}
