import {createAtmosphere} from './atmosphere.js'
import {weatherFeed} from './weather.js'
import {createSunStudy} from './sunStudy.js'
import {abstractionLevel} from './sketchTime.js'
import {createThermal} from './thermal.js'
import {fixtureItem,itemHidden} from './layerItems.js'
import {createTonal} from './tonal.js'
import {createFlatColour} from './flatColour.js'
import {finishShader} from './finishes.js'
import {equipmentLamp,portableLamp} from './twin.js'
import {plywoodShader} from './plywood.js'
import {mountPrint} from './prints.js'
import {skyGradient,createSkyTexture} from "./sky.js"
import {diagramShader} from './diagram.js'
import * as T from 'three'
import SunCalc from 'suncalc'
import { DateTime } from 'luxon'

const zone='Europe/Amsterdam'
export const site={latitude:52.36079,longitude:4.92784}
const $=id=>document.getElementById(id)
const rad=Math.PI/180

export function solarPosition(time,bearing){
 // SunCalc measures west from south. Plan up is world -Z.
 const {altitude,azimuth}=SunCalc.getPosition(time.toJSDate(),site.latitude,site.longitude)
 const heading=(180+azimuth/rad+360)%360
 const angle=(heading-bearing)*rad
 return {heading,altitude:altitude/rad,direction:new T.Vector3(
  Math.sin(angle)*Math.cos(altitude),Math.sin(altitude),-Math.cos(angle)*Math.cos(altitude))}
}

// Light origins offset from the shades to illuminate the adjacent surfaces.
const fixtures={
 'Portable PS | Light blue':[9.995,1.496,-5.499,0xffeee0,.36],
 'FADO | White glass':[8.0185,2.07,-.1535,0xffdeb0,.78],
 'DEJSA | Opal shade':[.175,.81,-5.398,0xffdaab,.67],
 'WC downlight | lens':[5.64347,2.365,-.775215,0xffdbb6,1.35],
 'Bathroom downlight | lens':[3.855,2.365,-2.005,0xffdbb6,1.89],
 'Hall 1 downlight | lens':[6.86,2.365,-1.175,0xffdbb6,1.89],
 'Hall 2 downlight | lens':[6.56,2.365,-3.435,0xffdbb6,1.89],
 'Hall 3 downlight | lens':[4.3,2.365,-3.735,0xffdbb6,1.89],
 'PS lamp | diffuser':[.22,1.6,-3.72,0xffda96,1.05],
 'Compass 260 | bulb':[9.504,1.36,-6.553,0xffda9b,1.05],
 'Opal bulb':[6.29,1.47,-6.64,0xffda9b,1.65],
 'GULLSUDARE | paper small':[1.365,2.06,-2.155,0xffdfad,1.9],
 'GULLSUDARE | paper':[1.1,1.91,-6.535,0xffdfad,2.4],
 'Cogumelo | dome':[6.028,1.23,-4.635,0xffac87,1.1],
 'Kitchen downlight | lens':[8.895,2.365,-1.8519,0xffdbb6,2.7],
 'Wardrobe downlight | lens':[3.65,2.365,-6.535,0xffdbb6,2.25],
 'VARMBLIXT | orange ring':[9.98,1.73,-4.055,0xff891e,.85]
}
// Each switch controls both the visible diffuser and its light samples.
export const lampNames={
 'Portable PS | Light blue':'Speaker · IKEA PS 2026',
 'FADO | White glass':'Kitchen shelf · FADO',
 'Opal bulb':'Dining pendant',
 'Compass 260 | bulb':'Sofa pendant',
 'Cogumelo | dome':'Cogumelo table lamp',
 'Corner | gradient diffuser':'Hue light bar',
 'VARMBLIXT | orange ring':'VARMBLIXT wall lamp',
 'Kitchen downlight | lens':'Kitchen',
 'GULLSUDARE | paper':'Bedroom globe',
 'PS lamp | diffuser':'Small bedroom uplighter',
 'DEJSA | Opal shade':'Master bedroom · DEJSA',
 'Wardrobe downlight | lens':'Wardrobe',
 'GULLSUDARE | paper small':'Small bedroom globe',
 'Bathroom downlight | lens':'Bathroom',
 'WC downlight | lens':'WC',
 'Hall 1 downlight | lens':'Hall 1',
 'Hall 2 downlight | lens':'Hall 2',
 'Hall 3 downlight | lens':'Hall 3'
}
// A small repeating weave with mipmaps keeps the yarn from shimmering at plan scale.
function flatweave(geometry, tint){
 const size=256
 const pixels=new Uint8Array(size*size*4)
 let seed=50561852
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296-.5
 }
 for(let y=0;y<size;y++){
  const yarn=1+.13*random()
  for(let x=0;x<size;x++){
   const k=4*(y*size+x)
   const fiber=yarn+.095*random()+((x+y)%2 ? .06 : -.06)
   for(let c=0;c<3;c++)pixels[k+c]=Math.round(255*fiber*tint[c])
   pixels[k+3]=255
  }
 }
 const tex=new T.DataTexture(pixels,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 const uv=[],pos=geometry.getAttribute('position')
 for(let i=0;i<pos.count;i++){
  uv.push(pos.getX(i)*2,pos.getZ(i)*2)
 }
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return tex
}

export function setupLighting(scene,renderer,bearing,redraw,hiddenItems,progress){
 const thermal=createThermal(renderer,redraw)
 const atmosphere=createAtmosphere(scene,bearing)
 const study=createSunStudy(redraw,progress)
 let studyParts,studying=false
 const sky=new T.HemisphereLight(0xfff9ef,0xbdb8b2,0)
 const sun=new T.DirectionalLight(0xfff4df,0)
 sun.target.position.set(5,1,-5)
 Object.assign(sun.shadow.camera,{left:-8,right:8,bottom:-8,top:8,near:1,far:36})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.009
 sun.shadow.bias=-.00008
 sun.castShadow=true
 scene.add(sun,sun.target,sky)
 renderer.shadowMap.type=T.PCFShadowMap
 // Three evenly spaced samples approximate the 1.21 m Signe strip.
 const strip=[0xffad69,0xffce99,0xffeac4]
 const samples=strip.map((color,i)=>[10.098,.905+i*.403,-9.235,color,.24])
 const switches=new Map()
 for(const [id,name] of Object.entries(lampNames)){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox'
  input.autocomplete='off'
  input.checked=true
  label.append(name,input)
  $('lampList').append(label)
  switches.set(id,input)
 }
 const sources=[...Object.entries(fixtures),...samples.map(sample=>['Corner | gradient diffuser',sample])]
 const bulbs=sources.map(([id,[x,y,z,color,power]])=>{
  const lamp=new T.PointLight(color,0,3.7,1.7)
  lamp.position.set(x,y,z)
  scene.add(lamp)
  return {lamp,power,y,item:fixtureItem(id),equipment:equipmentLamp(id),portable:portableLamp(id),control:switches.get(id)}
 })
 let live=true,time,solar,previous
 const uniforms={
  diagramInk:{value:new T.Color()},
  pixelRatioDiagram:{value:renderer.getPixelRatio()},
  diagramMode:{value:true}
 }
 const compile=diagramShader(uniforms)
 const plaster=new T.Color(), white=new T.Color()
 const illustration=createFlatColour()
 const faces=[]
 const tones=createTonal()
 const studioDirection=new T.Vector3(-.72,1,.43).normalize()
 const glass=[],covers=[],pendingPrints=[]
 function prepare(parts){
  studyParts??=parts
  for(const mesh of parts){
   const flat=mesh.material
   if(flat.transparent){
    const pane=flat.clone()
    pane.color.set(0xcadce0)
    pane.opacity=.32
    mesh.userData.paperColor=flat.color
    const wash=pane.clone()
    for(const material of [flat,pane,wash])atmosphere.mist(mesh,material)
    glass.push({mesh,flat,pane,wash})
    continue
   }
   mesh.geometry.computeVertexNormals()
   const lit=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true,
    polygonOffset:true,polygonOffsetFactor:flat.polygonOffsetFactor,polygonOffsetUnits:2,
    clippingPlanes:flat.clippingPlanes,shadowSide:T.DoubleSide})
   lit.onBeforeCompile=compile
   if(mesh.geometry.hasAttribute("grainCoord"))lit.onBeforeCompile=shader=>{compile(shader);finishShader(shader)}
   if(mesh.geometry.hasAttribute("ply"))lit.onBeforeCompile=shader=>{compile(shader);plywoodShader(shader)}
   // Only lit materials use the cutout. Blender pixels already start at the bottom.
   if(mesh.userData.perforations){
    const {size,alpha}=mesh.userData.perforations
    const pixels=new Uint8Array(alpha.length*4).fill(255)
    alpha.forEach((a,i)=>pixels[4*i+1]=a) // Three samples green for alphaMap.
    const mask=new T.DataTexture(pixels,...size)
    mask.wrapS=mask.wrapT=T.RepeatWrapping
    mask.generateMipmaps=true
    mask.minFilter=T.LinearMipmapLinearFilter
    mask.magFilter=T.LinearFilter
    mask.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    mask.needsUpdate=true
    lit.alphaMap=mask
    lit.alphaTest=.5
   }
   const loadPrint=mountPrint(mesh,lit,redraw)
   if(loadPrint)pendingPrints.push(loadPrint)
   if(mesh.userData.street||mesh.userData.facade){
    lit.map=flat.map
    lit.defines={...lit.defines,STREET:1}
   }
   // The drawing keeps the paper colour. Shaded uses linear Blender tints.
   if(mesh.userData.group==='floor')lit.vertexColors=true
   if(mesh.userData.upholstery){
    // Project the 160 mm repeat over seats and upright faces without UV seams.
    const pos=mesh.geometry.attributes.position,uv=[]
    for(let i=0;i<pos.count;i++){
     const rise=pos.getY(i)*Math.SQRT1_2
     uv.push((pos.getX(i)+rise)/.16,(pos.getZ(i)-rise)/.16)
    }
    mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const yarn=new T.TextureLoader().load('./'+mesh.userData.upholstery,redraw)
    yarn.colorSpace=T.SRGBColorSpace
    yarn.wrapS=yarn.wrapT=T.RepeatWrapping
    yarn.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    lit.flatShading=false
    lit.map=lit.bumpMap=yarn
    lit.bumpScale=.0003
   }
   if(mesh.userData.ids[0].startsWith('Dvu |')||mesh.userData.ids[0]==='HAY | Story Blue pouf')lit.flatShading=false
   if(mesh.userData.corduroy){
    lit.flatShading=false
    const pos=mesh.geometry.attributes.position
    const uv=new Float32Array(pos.count*2)
    for(const i of mesh.geometry.index.array)uv[2*i]=(pos.getX(i)+pos.getY(i))/.012
    mesh.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    const pixels=new Uint8Array(32*4)
    for(let i=0;i<32;i++){
     const v=225+30*Math.cos(i*Math.PI/16)
     pixels.set([v,v,v,255],4*i)
    }
    const ribs=new T.DataTexture(pixels,32,1)
    ribs.wrapS=T.RepeatWrapping
    ribs.generateMipmaps=true
    ribs.minFilter=T.LinearMipmapLinearFilter
    ribs.magFilter=T.LinearFilter
    ribs.needsUpdate=true
    lit.defines={...lit.defines,CORDUROY:1}
    lit.bumpMap=lit.map=ribs
    lit.bumpScale=.0008
   }
   if(mesh.userData.wool)lit.map=flatweave(mesh.geometry,mesh.userData.wool)
   if(mesh.userData.textile){
    lit.vertexColors=true
    const g=mesh.geometry, pos=g.getAttribute('position'), uv=[]
    g.computeBoundingBox()
    const {min,max}=g.boundingBox
    for(let i=0;i<pos.count;i++){
     uv.push((pos.getX(i)-min.x)/(max.x-min.x),(pos.getZ(i)-min.z)/(max.z-min.z))
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    lit.map=new T.TextureLoader().load('./'+mesh.userData.textile,redraw)
    lit.map.colorSpace=T.SRGBColorSpace
    lit.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
   }
   const tinted=mesh.geometry.hasAttribute('color')&&!mesh.userData.textile&&!mesh.userData.upholstery&&mesh.userData.group!=='floor'
   if(tinted){
    lit.vertexColors=true
    if(mesh.userData.ids.includes('Walls | unified shell'))plaster.fromBufferAttribute(mesh.geometry.attributes.color,0)
   }else if(!mesh.userData.upholstery)lit.color=flat.color
   const fixture=fixtures[mesh.userData.ids[0]]
   if(fixture)lit.emissive.set(fixture[3])
   const id=mesh.userData.ids[0]
   if(id==='Cogumelo | dome')lit.emissive.set(0xff629e).multiplyScalar(.66)
   if(id==='Cogumelo | base')lit.emissive.set(0xffba24).multiplyScalar(.25)
   if(id==='Corner | gradient diffuser'){
    const pixels=new Uint8Array(strip.flatMap(c=>[c>>16,(c>>8)&255,c&255,255]))
    const map=new T.DataTexture(pixels,1,strip.length)
    map.colorSpace=T.SRGBColorSpace
    map.magFilter=map.minFilter=T.LinearFilter
    map.needsUpdate=true
    const geometry=mesh.geometry, pos=geometry.attributes.position
    const uv=new Float32Array(pos.count*2)
    for(const i of geometry.index.array)uv[2*i+1]=(pos.getY(i)-.703)/1.209
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    lit.emissiveMap=map
    lit.emissive.set(0xffffff)
   }
   mesh.receiveShadow=true
   mesh.castShadow=mesh.userData.layer!=='lighting'
   const control=switches.get(id==='Cogumelo | base'?'Cogumelo | dome':id)
   mesh.userData.paperColor=flat.color
   faces.push({mesh,flat,lit,tinted,control,colors:mesh.geometry.attributes.color})
   // Keep a shadow caster when the ceiling is hidden for inspection.
   if(mesh.userData.group==='roof'){
    const cover=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}))
    cover.castShadow=true
    covers.push(cover)
    scene.add(cover)
   }
  }
  previous=null
  redraw()
 }
 let weather
 const source=$('weatherMode'),offset=$('weatherOffset')
 const weatherMode=()=>$('lightStyle').value==='study'?'off':source.value
 const feed=weatherFeed(refreshWeather)
 function refreshWeather(){
  weather=feed(weatherMode(),time)
  previous=null
  redraw()
 }
 function show(t){
  time=t
  solar=solarPosition(t,bearing)
  $('sunDate').value=t.toISODate()
  const season=$('studySeason')
  season.value=t.toFormat('MM-dd')
  if(season.selectedIndex<0)season.value=''
  $('sunTime').value=t.toFormat('HH:mm')
  $('minutes').value=t.hour*60+t.minute
  $('minutes').style.setProperty('--fill',100*$('minutes').value/1439+'%')
  $('now').setAttribute('aria-pressed',String(live))
  $('solar').textContent=solar.altitude>0?'AZ '+Math.round(solar.heading)+'°  ALT '+Math.round(solar.altitude)+'°':'Below horizon'
  refreshWeather()
 }
 function now(){
  live=true
  const t=DateTime.now().setZone(zone)
  clockMinute=t.startOf('minute').toMillis()
  show(weatherMode()==='forecast'?t.startOf('hour').plus({hours:+offset.value}):t)
 }
 source.oninput=offset.oninput=()=>{
  if(weatherMode()==='off'){live=false;show(time)}
  else now()
 }
 $('now').onclick=()=>{
  if(weatherMode()==='forecast'){
   source.value='live'
   source.dispatchEvent(new Event('input',{bubbles:true}))
  }else now()
 }
 $('studySeason').oninput=()=>{
  const preset=$('studySeason').value
  if(!preset){$('sunDate').focus();return}
  $('sunDate').value=DateTime.now().setZone(zone).year+'-'+preset
  $('sunDate').dispatchEvent(new Event('input',{bubbles:true}))
 }
 const style=$('lightStyle'), sunSwitch=$('sunlight'), lampSwitch=$('lamps')
 const unlit=()=>['study','flat','water','riso','pencil','card','crayon'].includes(style.value)||style.value==='tonal'||style.value==='xray'
 let lastStyle=['shaded','path'].includes(style.value)?style.value:'diagram'
 let resumeSun=true
 if(style.value==='path')sunSwitch.checked=true
 else if(!['study','flat','tonal','riso','water','pencil','card','crayon','thermal'].includes(style.value))style.value='default'
 function syncStyle(){
  if(unlit()||style.value==='thermal')return
  if(style.value!=='default')lastStyle=style.value
  resumeSun=null
  style.value=sunSwitch.checked||lampSwitch.checked?lastStyle:'default'
 }
 style.oninput=()=>{
  if(weatherMode()!=='off')now()
  else refreshWeather()
  if(style.value==='thermal'){
   sunSwitch.checked=resumeSun??sunSwitch.checked
   resumeSun=null
   redraw()
   return
  }
  if(unlit()){redraw();return}
  if(style.value==='default'){
   resumeSun=sunSwitch.checked
   sunSwitch.checked=false
  }else{
   lastStyle=style.value
   if(resumeSun!==null||(!sunSwitch.checked&&!lampSwitch.checked)){
    sunSwitch.checked=resumeSun??true
    if(lampSwitch.checked)showFixtures()
   }
   resumeSun=null
  }
  redraw()
 }
 sunSwitch.oninput=lampSwitch.oninput=syncStyle
 for(const id of ['sunDate','sunTime','minutes']){
  $(id).oninput=()=>{
   const m=+$('minutes').value
   const hhmm=id==='minutes'?String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'):$('sunTime').value
   const t=DateTime.fromISO($('sunDate').value+'T'+hhmm,{zone})
   if(!t.isValid||t.year<1900||t.year>2200)return
   live=false
   if(style.value!=='study')source.value='off'
   if(!unlit()&&style.value!=='thermal')$('sunlight').checked=true
   syncStyle()
   show(t)
  }
 }
 function showFixtures(){
  if($('lighting').checked)return
  $('lighting').checked=true
  $('lighting').dispatchEvent(new Event('change',{bubbles:true}))
 }
 $('toneLamps').onchange=()=>{if($('toneLamps').checked)showFixtures()}
 $('lighting').addEventListener('change',()=>{if(!$('lighting').checked)$('toneLamps').checked=false})
 lampSwitch.onchange=()=>{if(lampSwitch.checked)showFixtures()}
 $('lampList').oninput=()=>{previous=null;redraw()}
 $('lighting').addEventListener('change',()=>{if(!$('lighting').checked&&lampSwitch.checked){lampSwitch.checked=false;syncStyle()}})
 let clockMinute
 function defaultTime(){
  live=false
  show(DateTime.fromISO('2027-01-02T10:21',{zone}))
 }
 defaultTime()
 setInterval(()=>{if(live&&Date.now()-clockMinute>=60000)now()},10000)
 const renderSky=createSkyTexture()
 function update(paperColor,gap,furnished,camera,mode){
  atmosphere.update(weather,solar,camera,mode,style.value,studyParts)
  const cloud=(weather?.cloud_cover??0)/100
  uniforms.diagramInk.value.set($('ink').value)
  uniforms.diagramMode.value=$('lightStyle').value==='diagram'
  uniforms.pixelRatioDiagram.value=renderer.getPixelRatio()
  const painting=['riso','water','pencil','card','crayon'].includes(style.value)
  const solid=style.value==='flat'||painting
  if(solid)illustration.update(paperColor,uniforms.diagramInk.value,painting?{simplify:abstractionLevel(style.value)/100,card:style.value==='card',facets:+$('facets').value/100,pencil:style.value==='pencil',water:style.value==='water'||style.value==='crayon',saturation:1,paperMix:0,contrast:1,artwork:true}:{
   saturation:+$('saturation').value/100,paperMix:+$('paperMix').value/100,
   contrast:+$('contrast').value/100,artwork:$('artwork').checked
  })
  const tonal=style.value==='tonal'
  if(pendingPrints.length&&(style.value==='diagram'||['shaded','path'].includes(style.value)||(tonal&&$('toneArt').checked)||(solid&&(painting||$('artwork').checked)))){
   for(const load of pendingPrints.splice(0))load()
  }
  const studio=style.value==='pencil'||style.value==='card'||tonal&&$('toneLight').value==='studio'
  const daylight=tonal|| (solid?!painting&&$('flatShadows').checked:!unlit()&&$('sunlight').checked)
  const lamps=$('lighting').checked&&(tonal?$('toneLamps').checked:!unlit()&&style.value!=='default'&&$('lamps').checked)
  if(tonal){
   const ink=uniforms.diagramInk.value
   tones.update(paperColor,ink,{
    depthInk:+$('toneDepth').value/100,toneContrast:+$('toneContrast').value/100,
    shade:+$('toneShadow').value/100,stepsInk:+$('toneSteps').value,
    prints:$('toneArt').checked,lampFill:lamps
   })
   for(const {wash} of glass)wash.color.copy(paperColor).lerp(ink,.3)
  }
  const exposure=style.value==='study'
  if(exposure)study.update(studyParts,time,solar,t=>solarPosition(t,bearing))
  else if(studying)study.clear()
  studying=exposure
  const heat=style.value==='thermal'
  if(heat)thermal.update(hiddenItems,solar,daylight,gap)
  const power=+$('power').value/100
  for(const b of bulbs)b.lamp.position.y=b.y+gap
  const equipment=$('equipment').checked
  const key=[...hiddenItems,atmosphere.flash,studio,daylight,lamps,power,furnished,equipment,style.value,$('wallTint').checked].join()
  if(key===previous)return
  previous=key
  const active=!tonal&&!solid&&(daylight||lamps)
  const backdrop=active&&['shaded','path'].includes(style.value)?skyGradient(solar,daylight):null
  if(backdrop&&cloud){
   const grey=new T.Color(backdrop.stops[1]).multiplyScalar(.72)
   backdrop.stops=backdrop.stops.map(c=>'#'+new T.Color(c).lerp(grey,cloud*.76).getHexString())
   backdrop.glow*=1-cloud
  }
  scene.background=style.value==='pencil'?white:backdrop?renderSky(backdrop):paperColor
  $('instrument').style.setProperty('--compass',backdrop?.compass??'')
  $('stage').querySelector('.scale').style.setProperty('--scale-ink',backdrop?.scale??'')
  sun.position.copy(sun.target.position).addScaledVector(studio?studioDirection:solar.direction,18)
  const elevation=studio?50:daylight?solar.altitude:-90
  const high=T.MathUtils.smoothstep(elevation,-6,18)
  sky.intensity=active ? .29+high*1.55 : 0
  sun.intensity=4*T.MathUtils.smoothstep(elevation,0,14)
  sun.color.set(0xff9c54).lerp(new T.Color(0xfff6e5),high)
  if(daylight&&!studio){
   sun.intensity*=1-.96*cloud
   sun.shadow.radius=1+cloud*6
   sky.intensity*=1-.23*cloud
   if(atmosphere.flash)sky.intensity+=1.6
  }else sun.shadow.radius=1
  renderer.shadowMap.enabled=sun.visible=sun.intensity>0
  for(const b of bulbs)b.lamp.intensity=!itemHidden(hiddenItems,b.item)&&lamps&&b.control.checked&&(furnished||!b.portable)&&(equipment||!b.equipment)?b.power*power:0
  for(const cover of covers)cover.visible=!solid&&!tonal
  for(const face of glass){
   const {mesh,flat,pane,wash}=face
   mesh.material=exposure?pane:heat?(face.heat??=thermal.material(mesh,flat)):tonal?wash:solid?pane:flat
  }
  for(const face of faces){
   const {mesh,flat,lit,tinted,control,colors}=face
   if(mesh.userData.group==='roof')mesh.castShadow=!studio
   if(mesh.userData.solidFloor)mesh.geometry.setAttribute('color',solid?mesh.userData.solidFloor:colors)
   if(exposure){
    mesh.material=face.study??=study.material(lit,mesh)
    continue
   }
   if(heat){
    mesh.material=face.heat??=thermal.material(mesh,lit)
    continue
   }
   if(tonal){
    face.tonal??=tones.material(lit)
    mesh.material=face.tonal
    continue
   }
   if(solid){
    face.solid??=illustration.material(mesh,lit)
    mesh.material=face.solid
    continue
   }
   if(mesh.userData.facade)mesh.geometry.userData.tintWalls?.(['shaded','path'].includes(style.value)||$('wallTint').checked)
   if(tinted||mesh.userData.upholstery)lit.color=uniforms.diagramMode.value?flat.color:white
   mesh.material=active?lit:flat
   lit.emissiveIntensity=lamps&&control?.checked?power:0
  }
 }
 // A cut exposes solid wall. Match the Lambert ambient term on nearby
 // plaster without projecting direct sunlight onto the artificial face.
 function tintSection(color,paper,normal){
  if(style.value==='study'){color.set(0x334973);return}
  color.copy(paper)
  if(!sky.intensity||uniforms.diagramMode.value)return
  // The exposed face points opposite the clipping plane normal.
  const skyWeight=(1-normal.y)*.5
  color.copy(sky.groundColor).lerp(sky.color,skyWeight)
   .multiply(plaster).multiplyScalar(sky.intensity/Math.PI)
 }
 function snapshot(){
  return {instant:time.toMillis(),lastStyle,resumeSun,
   switches:Object.fromEntries(Array.from(switches,([id,input])=>[id,input.checked]))}
 }
 function restore(saved){
  // A bookmark represents an instant, even if the clock was live when saved.
  live=false
  thermal.settle()
  lastStyle=saved.lastStyle
  resumeSun=saved.resumeSun
  for(const [id,input] of switches)input.checked=saved.switches[id]??true
  if(weatherMode()==='off')show(DateTime.fromMillis(saved.instant,{zone}))
  else now()
 }
 return {animate:atmosphere.animate,prepare,update,thermal,tintSection,snapshot,restore,reset(){
  style.value='default'
  source.value='off'
  offset.value=0
  lastStyle='diagram'
  resumeSun=true
  $('sunlight').checked=false
  lampSwitch.checked=true
  $('ao').value=0
  $('lighting').checked=true
  for(const input of switches.values())input.checked=true
  $('power').value=100
  defaultTime()
 }}
}
