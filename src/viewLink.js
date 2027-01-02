import {strToU8,strFromU8,zlibSync,unzlibSync} from 'three/addons/libs/fflate.module.js'

// Keep the snapshot in the fragment, out of HTTP requests and server logs.
export function viewHash({name,...state}){
 const bytes=zlibSync(strToU8(JSON.stringify(state)))
 const data=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return '#view/'+encodeURIComponent(name)+'/1.'+data
}

const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e5)
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
export function parseView(hash){
 const match=/^#view\/([^/]{1,400})\/1\.([\w-]{1,65536})$/.exec(hash)
 if(!match)throw Error('Invalid view URL')
 const bytes=Uint8Array.from(atob(match[2].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 const raw=unzlibSync(bytes,{out:new Uint8Array(65536)})
 const v=JSON.parse(strFromU8(raw))
 if(!record(v)||!['iso','plan','perspective','fps','outside','front','rear','left','right'].includes(v.mode)
  ||!vector(v.position)||!vector(v.target)||!vector(v.orientation,4)||!Number.isFinite(v.zoom)||v.zoom<=0
  ||(v.orbitZoom!=null&&!(Number.isFinite(v.orbitZoom)&&v.orbitZoom>0))
  ||!record(v.fields)||!Object.values(v.fields).every(x=>typeof x==='string'||typeof x==='boolean'||Number.isFinite(x))
  ||(v.light&&(!Number.isFinite(v.light.instant)||!record(v.light.switches)))
  ||(v.points&&!v.points.every(p=>vector(p)))||(v.hiddenItems&&!v.hiddenItems.every(x=>typeof x==='string')))
  throw Error('Invalid view data')
 return {...v,name:decodeURIComponent(match[1])}
}
