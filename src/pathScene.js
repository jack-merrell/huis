import * as T from 'three'

// Raster clipping is invisible to the ray accelerator. Clip crossing triangles
// in world space and interpolate UVs and Blender colours along the cut.
export function clippedGeometry(mesh,room,planes){
 const geometry=mesh.geometry
 const attrs=['position','normal','color','uv'].filter(k=>geometry.hasAttribute(k))
 const box=new T.Box3().setFromBufferAttribute(geometry.attributes.position).applyMatrix4(mesh.matrixWorld)
 const cuts=[...(room?.planes.slice(0,4)??[]),...planes]
 const corners=room?.planes.slice(4)??[]
 const crosses=p=>box.intersectsPlane(p)
 const outside=p=>!crosses(p)&&p.distanceToPoint(box.getCenter(new T.Vector3()))<0
 if(cuts.some(outside))return null
 const rules=cuts.filter(crosses).map(p=>[p])
 for(let i=0;i<corners.length;i+=2){
  const pair=corners.slice(i,i+2)
  if(pair[0]===pair[1])continue
  if(pair.every(outside))return null
  if(pair.every(p=>outside(p)||crosses(p)))rules.push(pair)
 }
 const result=new T.BufferGeometry()
 for(const key of attrs)result.setAttribute(key,geometry.attributes[key].clone())
 if(geometry.index)result.setIndex(geometry.index.clone())
 result.applyMatrix4(mesh.matrixWorld)
 if(!rules.length)return result
 const output=Object.fromEntries(attrs.map(k=>[k,[]]))
 const count=result.index?.count??result.attributes.position.count
 function vertex(i){
  const j=result.index?result.index.getX(i):i
  const v={}
  for(const k of attrs)v[k]=(k==='uv'?new T.Vector2():new T.Vector3()).fromBufferAttribute(result.attributes[k],j)
  return v
 }
 function clip(poly,plane,sign=1){
  const kept=[]
  let a=poly.at(-1)
  for(const b of poly){
   const da=sign*plane.distanceToPoint(a.position),db=sign*plane.distanceToPoint(b.position)
   if((da<0)!==(db<0)){
    const edge={}
    for(const k of attrs)edge[k]=a[k].clone().lerp(b[k],da/(da-db))
    kept.push(edge)
   }
   if(db>=0)kept.push(b)
   a=b
  }
  return kept
 }
 for(let i=0;i<count;i+=3){
  let polygons=[[vertex(i),vertex(i+1),vertex(i+2)]]
  // Each concave room corner retains A or B. Split into disjoint pieces.
  for(const [a,b] of rules){
   polygons=polygons.flatMap(poly=>b?[clip(poly,a),clip(clip(poly,a,-1),b)]:[clip(poly,a)]).filter(p=>p.length>=3)
   if(!polygons.length)break
  }
  for(const poly of polygons)for(let j=2;j<poly.length;j++){
   for(const v of [poly[0],poly[j-1],poly[j]])for(const k of attrs)v[k].toArray(output[k],output[k].length)
  }
 }
 if(!output.position.length)return null
 result.setIndex(null)
 for(const k of attrs)result.setAttribute(k,new T.Float32BufferAttribute(output[k],k==='uv'?2:3))
 return result
}

export function buildScene(source,room,planes,wallPlane,environment){
 const scene=new T.Scene()
 scene.environment=environment
 scene.background=environment
 source.updateMatrixWorld(true)
 source.traverseVisible(mesh=>{
  if(mesh.isHemisphereLight){
   environment.topColor.copy(mesh.color).multiplyScalar(mesh.intensity*.45)
   environment.bottomColor.copy(mesh.groundColor).multiplyScalar(mesh.intensity*.25)
   environment.update()
  }
  if((mesh.isPointLight||mesh.isDirectionalLight)&&mesh.intensity>0){
   const light=mesh.clone()
   light.position.setFromMatrixPosition(mesh.matrixWorld)
   scene.add(light)
  }
  if(!mesh.isMesh||!mesh.userData.ids||mesh.material.transparent)return
  const m=mesh.material
  const geometry=clippedGeometry(mesh,room,mesh.userData.group==='wall'?[...planes,wallPlane]:planes)
  if(!geometry)return
  const mirror=mesh.userData.ids.some(id=>/^(HOVET \| mirror|Vanity \| mirror|PS mirror|VÄRSNÄS \| glass)$/.test(id))
  const material=new T.MeshStandardMaterial({
   color:mirror?0xfafafa:m.color,vertexColors:!mirror&&m.vertexColors,
   roughness:mirror ? .025 : .78,metalness:mirror?1:0,side:T.DoubleSide,
   emissive:m.emissive??0,emissiveIntensity:m.emissiveIntensity??0,
   map:m.map?.image?m.map:null,alphaMap:m.alphaMap,alphaTest:m.alphaTest
  })
  scene.add(new T.Mesh(geometry,material))
 })
 return scene
}
