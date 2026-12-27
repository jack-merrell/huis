import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {wallTest,batches} from '../src/twin.js'

const model=JSON.parse(readFileSync('public/model.json'))
const parts=batches(model)
for(const [key,data] of Object.entries(model)){
 if(key==='catalog')continue
 const size=x=>(x.indices||x).length
 const total=parts.filter(p=>p.key===key).reduce((sum,p)=>sum+size(p.data),0)
 assert.equal(total,size(data),key)
}
const blocked=wallTest(model.wall01)
for(const [x,y,expected] of [[5.15,6,true],[3.3,4.36,false],[1,4.36,true],[8.185,5.91,false],[10.1,6,true],[7.54,2,true],[7.18,4.04,false]]){
 assert.equal(blocked(x,-y),expected,'Wall clearance at '+x+', '+y)
}
console.log('Layer batches and wall clearances passed')
const bays=parts.find(p=>p.glazing&&!p.door)
assert.equal(bays.ids.filter(id=>id.startsWith('Loggia |')).length,4)
assert.equal(bays.ids.filter(id=>/window/i.test(id)).length,13)
assert.equal(bays.ids.length,18)
assert(bays.ids.includes('B03  Screen glazing'))
assert(parts.some(p=>p.key==='wall12'&&p.door==='D07'&&p.glazing&&p.ids.length===1&&p.ids[0]==='D07  Balcony | door glass'))
assert.equal(bays.key,'wall12')
for(const t of [.125,.375,.625,.875]){
 const x=2.97288+t*3.04935,y=10.14478-t*.45938
 assert(blocked(x,-y),'Panel at '+x)
 assert(!blocked(x,-y+.35),'Walkable balcony at '+x)
}
assert(!blocked(5.97,-8.58),'Balcony doorway')
assert(!Object.keys(model.catalog).some(id=>id.startsWith('Balcony guard |')))
