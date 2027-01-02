import {strToU8,strFromU8,zlibSync,unzlibSync} from 'three/addons/libs/fflate.module.js'

// Frozen v2 compression dictionary. New settings work without changing it.
// Shorten public links without dropping fields or depending on local defaults.
const dictionary=strToU8(`orbitLens focusBlur rgbShift lensGlow vignette filmWarmth filmGrain focusPoint pathSamples
pathBounces pathDenoise studyMode studyRange studyWindow studyFrom studyTo risoAbstraction
cardAbstraction heatPalette outsideTemp thermostat heating heatRange heatNoise waxWidth
waxFill waxLines scribble waxWobble waxBrightness waxPaper waxAge cardColour foldInk
facets cardSoft penWeight inkDepth warmth graphite hatching smudge pencilWobble
pencilPaper ink1 ink2 thirdInk ink3 register grain wash bleed texture softness mottle
speckle wobble licence washPalette paletteSeed toneLight toneSteps toneDepth toneContrast
toneShadow toneAO toneStroke toneArt toneLamps saturation paperMix contrast flatStroke
artwork flatShadows grid gridStyle gridMajor gridOpacity endMark dimUnits labelSize lens
verticals shift wallTint ao lightStyle eye pace fov speed reverse stroke paper ink joints
lighting equipment furniture sketchTime weatherMode weatherOffset breakfastBar barDims
barWine hallCabinet lowerDoors upperDoors designDims hallAccessories bedroomDesk deskOpen
deskDims deskAccessories bookshelf bookDims kitchenWorktop worktopDims dims names walls
floors slice depth explode height tilt bearing follow autoCut roof spin sunlight lamps
power isolate`.split(/\s+/).map(k=>'"'+k+'":"').join(','))
export function viewHash({name,...state}){
 const bytes=zlibSync(strToU8(JSON.stringify(state)),{dictionary})
 const data=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return '#view/'+encodeURIComponent(name)+'/2.'+data
}

const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e5)
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
export function parseView(hash){
 const match=/^#view\/([^/]{1,400})\/[12]\.([\w-]{1,65536})$/.exec(hash)
 if(!match)throw Error('Invalid view URL')
 const bytes=Uint8Array.from(atob(match[2].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 const raw=unzlibSync(bytes,{dictionary:hash.includes('/2.')?dictionary:undefined,out:new Uint8Array(65536)})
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
