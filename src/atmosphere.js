import * as T from 'three'

// Use the exported pane bounds and sill contours, including the angled loggia.
export function weatherDetails(mesh,batch,model){
 const {ids,runs,key,data}=batch
 if(!Array.isArray(data)||!ids.some(id=>/window .*sill|Loggia .*sill|Balcony \| Balkon|glass \d|upper glass|door glass/i.test(id)))return
 const pos=mesh.geometry.attributes.position
 const corners=new Float32Array(pos.count*2),snow=[]
 let offset=0
 for(let j=0;j<ids.length;j++){
  const [start,count]=runs[j]
  const a=data===model[key]?start:offset,end=a+count
  offset+=count
  if(/glass \d|upper glass|door glass/i.test(ids[j])){
   const bounds=new T.Box3(),v=new T.Vector3()
   for(let i=a;i<end;i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i))

   // Interpolate coordinates across the pane before measuring edge distance.
   const size=bounds.getSize(v)
   for(let i=a;i<end;i++){
    corners[2*i]=(pos.getX(i)-bounds.min.x)/size.x
    corners[2*i+1]=(pos.getY(i)-bounds.min.y)/size.y
   }
  }else if(/window .*sill|Loggia .*sill|Balcony \| Balkon/i.test(ids[j])){
   let top=-Infinity
   for(let i=a;i<end;i++)top=Math.max(top,pos.getY(i))
   for(let i=a;i<end;i+=3)if([0,1,2].every(k=>pos.getY(i+k)>top-.001)){
    for(let k=i;k<i+3;k++)snow.push(pos.getX(k),top+.003,pos.getZ(k))
   }
  }
 }
 if(batch.glazing)mesh.geometry.setAttribute('paneUV',new T.BufferAttribute(corners,2))
 if(snow.length){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(snow,3))
  const layer=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xe4edf6,transparent:true,depthWrite:false,side:T.DoubleSide,clippingPlanes:mesh.material.clippingPlanes}))
  layer.visible=false
  mesh.userData.snow=layer
  mesh.add(layer)
 }
}

// World Z at the gallery soffit and the furthest point of the curved loggia.
// Reserve a full streak length so even a headwind keeps both ends outside.
export function precipitationZ(gallery,depth,length){
 const distance=depth+length+.035
 return gallery?1.70+distance:-10.19-distance
}

export function createAtmosphere(scene,bearing){
 const frost={value:0}
 function mist(mesh,mat){
  if(!mesh.geometry.attributes.paneUV)return
  mat.onBeforeCompile=s=>{
   s.uniforms.mist=frost
   s.vertexShader='attribute vec2 paneUV; varying vec2 glassUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nglassUV=paneUV;')
   s.fragmentShader='uniform float mist; varying vec2 glassUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 corner=min(glassUV,1.-glassUV);
    float ice=mist*(1.-smoothstep(.0,.32,length(corner)));
    diffuseColor.a=mix(diffuseColor.a,.94,ice);
    outgoingLight=mix(outgoingLight,vec3(.84,.91,1.),ice);
    #include <opaque_fragment>`)
  }
 }
 const sun=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,fog:false}))
 scene.add(sun)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')
 sun.material.map=new T.CanvasTexture(canvas)
 sun.material.map.colorSpace=T.SRGBColorSpace
 let lastDisc
 function disc(style,ink,paper){
  const key=[style,ink,paper].join()
  if(lastDisc===key)return
  lastDisc=key
  ctx.clearRect(0,0,128,128)
  const line=['default','diagram','xray','pencil','tonal'].includes(style)
  if(style==='shaded'){
   const glow=ctx.createRadialGradient(64,64,28,64,64,64)
   glow.addColorStop(0,'#fff3bdd9')
   glow.addColorStop(1,'#ffe79400')
   ctx.fillStyle=glow
   ctx.fillRect(0,0,128,128)
  }
  ctx.fillStyle=line?paper:style==='thermal'?'#ffffff':style==='shaded'?'#fffde9':'#ffb13a'
  ctx.strokeStyle=style==='pencil'?'#444':ink
  ctx.lineWidth=3
  ctx.beginPath()
  ctx.arc(64,64,30,0,Math.PI*2)
  ctx.fill()
  if(line){
   ctx.stroke()
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    ctx.beginPath()
    ctx.moveTo(64+39*Math.cos(a),64+39*Math.sin(a))
    ctx.lineTo(64+51*Math.cos(a),64+51*Math.sin(a))
    ctx.stroke()
   }
  }
  sun.material.map.needsUpdate=true
 }
 // One dynamic draw call for wind-blown streaks. Keep both ends outside.
 const capacity=1400
 const seeds=Float32Array.from({length:capacity*3},()=>Math.random())
 const vertices=new T.BufferAttribute(new Float32Array(capacity*6),3).setUsage(T.DynamicDrawUsage)
 const drops=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({transparent:true,depthWrite:false}))
 drops.geometry.setAttribute('position',vertices)
 drops.frustumCulled=false
 scene.add(drops)
 const view=new T.Vector3()
 const fog=new T.FogExp2(0xcbd1d3)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let last=0,storm=false,flash=false,requested=0,slow=0
 function animate(now){
  // On slow GPUs keep the streaks on normal camera frames and let the
  // scene sleep between interactions instead of queueing expensive redraws.
  if(requested)slow=now-requested>160?slow+1:0
  requested=0
  if(reduced.matches||now-last<50)return false
  last=now
  if(slow>=3){const settle=flash;flash=false;return settle}
  const next=storm&&now%14500<220
  const changed=next!==flash
  flash=next
  if(drops.visible||changed)requested=now
  return drops.visible||changed
 }
 function update(w,solar,camera,mode,style,parts){
  const skyView=mode==='fps'||mode==='outside'
  const heat=style==='thermal'||mode==='design'
  const cloud=(w?.cloud_cover??0)/100
  sun.visible=skyView&&solar.altitude>0
  if(sun.visible){
   disc(style,document.getElementById('ink').value,document.getElementById('paper').value)
   sun.material.opacity=1-.83*cloud
   sun.quaternion.copy(camera.quaternion)
   if(camera.isPerspectiveCamera){
    sun.position.copy(camera.position).addScaledVector(solar.direction,110)
    sun.scale.setScalar(8)
   }else{
    // Keep the orthographic symbol behind the building.
    camera.getWorldDirection(view)
    sun.position.set(5,1,-5).addScaledVector(solar.direction,18).addScaledVector(view,45)
    sun.scale.setScalar(2.6)
   }
  }
  scene.fog=null
  if(w&&skyView&&!heat&&(w.weather_code===45||w.weather_code===48||w.visibility>0&&w.visibility<1500)){
   fog.density=Math.min(.065,1.6/Math.max(25,w.visibility||80))
   scene.fog=fog
  }
  frost.value=w&&!heat?T.MathUtils.smoothstep(w.relative_humidity_2m,75,98)*(1-T.MathUtils.smoothstep(w.temperature_2m,-3,7)):0
  const cover=w&&!heat?Math.min(.96,w.snow_depth*80+w.snowfall*.18):0
  for(const mesh of parts){
   const snow=mesh.userData.snow
   if(!snow)continue
   snow.visible=cover>0
   snow.material.opacity=cover
  }
  storm=!!w&&w.weather_code>=95&&!heat
  const flakes=w?.snowfall>0
  const rate=w?(flakes?w.snowfall:w.rain+w.showers):0
  drops.visible=rate>0&&!heat&&mode!=='plan'
  if(!drops.visible){slow=0;return}
  const n=Math.min(capacity,Math.ceil(380*Math.sqrt(rate)))
  const angle=(w.wind_direction_10m-bearing)*Math.PI/180
  const drift=Math.min(1,w.wind_speed_10m/45)
  const dx=-Math.sin(angle)*drift,dz=Math.cos(angle)*drift
  const t=reduced.matches?0:last*.001*(flakes ? .95 : 5.8)
  const len=flakes ? .025 : .145
  drops.material.color.set(flakes?0xffffff:style==='shaded'?0xabc8df:0x56769b)
  drops.material.opacity=flakes ? .9 : .52
  drops.geometry.setDrawRange(0,n*2)
  for(let i=0;i<n;i++){
   const f=seeds[3*i],gallery=i%2===0
   const h=(seeds[3*i+1]*4+t*(.85+.3*f))%4
   const x=-.6+((f*11.8+dx*h+12)%11.8)
   const depth=(seeds[3*i+2]*2+(gallery?dz:-dz)*h+4)%2
   const z=precipitationZ(gallery,depth,len)
   vertices.setXYZ(2*i,x,4-h,z)
   vertices.setXYZ(2*i+1,x-dx*len,4-h+len,z-dz*len)
  }
  vertices.needsUpdate=true
 }
 return {animate,update,mist,get flash(){return storm&&flash}}
}
