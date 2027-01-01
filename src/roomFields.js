import * as T from 'three'
import {footprints} from './rooms.js'

// Rasterise the measured plan once. Neighbouring rooms get different pigment
// indices, with room boundaries independent of furniture and floor finishes.
function roomMap(){
 const size=256,data=new Uint8Array(size*size)
 const point=new T.Vector3()
 const tones=[2,4,0,3,1,4,2,1,3,0]
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  point.set(x*12/size-1,0,1-y*12/size)
  let i=0
  for(const room of footprints.values()){
   if(room.contains(point)){data[y*size+x]=tones[i]*51;break}
   i++
  }
 }
 const map=new T.DataTexture(data,size,size,T.RedFormat)
 map.needsUpdate=true
 return map
}

// A low-resolution shell supplies the fields behind disappearing objects.
export function createRoomFields(parts){
 const scene=new T.Scene(),proxies=new Map()
 scene.background=new T.Color(0)
 const target=new T.WebGLRenderTarget(1,1)
 const map=roomMap()
 const stock=new T.MeshBasicMaterial({side:T.DoubleSide})
 stock.onBeforeCompile=shader=>{
  shader.uniforms.plan={value:map}
  shader.vertexShader='varying vec3 location3;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   location3=(modelMatrix*vec4(transformed,1.)).xyz;`)
  shader.fragmentShader='varying vec3 location3; uniform sampler2D plan;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float tone=texture2D(plan,(location3.xz*vec2(1.,-1.)+1.)/12.).r;
   gl_FragColor=vec4(1.,tone,wallFace,1.);`)
 }
 const wall=stock.clone()
 wall.onBeforeCompile=stock.onBeforeCompile
 stock.defines={wallFace:'0.'}
 wall.defines={wallFace:'1.'}
 return {texture:target.texture,render(renderer,camera,size){
  for(const mesh of parts){
   const {group,floorPart}=mesh.userData
   if(!floorPart&&group!=='wall'&&group!=='roof')continue
   if(!proxies.has(mesh)){
    const proxy=new T.Mesh(mesh.geometry,group==='wall'?wall:stock)
    proxy.matrixAutoUpdate=false
    proxies.set(mesh,proxy)
    scene.add(proxy)
   }
   if(group==='wall')wall.clippingPlanes=mesh.material.clippingPlanes
   const proxy=proxies.get(mesh)
   proxy.visible=mesh.visible
   proxy.matrix.copy(mesh.matrixWorld)
  }
  target.setSize(Math.ceil(size.x/3),Math.ceil(size.y/3))
  renderer.setRenderTarget(target)
  renderer.render(scene,camera)
 }}
}
