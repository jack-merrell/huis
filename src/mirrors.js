import {windowBanks,faceWindow} from './windows.js'
import * as T from 'three'

// Keep the exact
// exported front triangles, including the asymmetric outline of the WC glass.
export function paneGeometry(model,id,side,axis=0){
 const [key,start,count]=model.catalog[id].ranges[0]
 const {indices,positions}=model[key]
 const pane=indices.slice(start,start+count)
 const front=side*Math.max(...pane.map(i=>side*positions[3*i+axis]))
 const points=[]
 for(let i=0;i<pane.length;i+=3){
  const tri=pane.slice(i,i+3)
  if(tri.every(j=>positions[3*j+axis]===front)){
   for(const j of tri){
    points.push(positions[3*j],positions[3*j+1],positions[3*j+2])
    points[points.length-3+axis]+=side*.0005
   }
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.computeBoundingBox()
 return geometry
}

export function setupMirrors(scene,model,parts,cut){
 const panes=[]
 const windows=windowBanks(model,parts)
 // Bound memory and extra scene renders on mobile.
 const targets=[0,1].map(()=>new T.WebGLRenderTarget(128,128))
 const walls=parts.filter(p=>p.userData.ids.includes('Walls | unified shell'))
 for(const [id,side,axis=0] of [['VÄRSNÄS | glass',-1,2],['HOVET | mirror',-1],['Vanity | mirror',1],['PS mirror',1],['K12  Stainless splashback',-1]]){
  const geometry=paneGeometry(model,id,side,axis)
  const center=geometry.boundingBox.getCenter(new T.Vector3())
  const brushed=id==='K12  Stainless splashback'
  const material=new T.ShaderMaterial({
   defines:brushed?{BRUSHED:1}:{},
   side:T.DoubleSide,
   uniforms:{reflection:{value:null},projection:{value:new T.Matrix4()}},
   vertexShader:`
    uniform mat4 projection;
    varying vec4 projected;
    void main(){
      projected=projection*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform sampler2D reflection;
    varying vec4 projected;
    void main(){
      vec2 uv=projected.xy/projected.w*.5+.5;
      #ifdef BRUSHED
      vec3 blurred=texture2D(reflection,uv,4.).rgb;
      gl_FragColor=vec4(blurred,0.36);
      #else
      vec3 reflected=texture2D(reflection,uv).rgb;
      gl_FragColor=vec4(mix(reflected,vec3(.64,.69,.72),.065),1.);
      #endif
      #include <colorspace_fragment>
    }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name=id+' reflection'
  mesh.visible=false
  scene.add(mesh)
  const normal=new T.Vector3().setComponent(axis,side)
  const target=new T.WebGLRenderTarget(128,128,{samples:2,stencilBuffer:true})
  if(brushed){
   material.transparent=true
   material.depthWrite=false
   target.texture.generateMipmaps=true
   target.texture.minFilter=T.LinearMipmapLinearFilter
  }
  material.uniforms.reflection.value=target.texture
  panes.push({mesh,normal,center,target,host:parts.find(p=>p.userData.ids.includes(id))})
 }

 const ray=new T.Raycaster()
 function visible(camera,{mesh,normal,center,host,box=mesh.geometry.boundingBox,local}){
  if(!host.visible)return false
  const direction=camera.getWorldDirection(new T.Vector3())
  if(camera.isPerspectiveCamera?normal.dot(camera.position.clone().sub(center))<=0:normal.dot(direction)>=0)return false
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(!frustum.intersectsBox(box))return false
  // Skip panes behind uncut partitions. Sample the centre and four corners.
  if(local&&!box.intersectsPlane(cut)&&cut.distanceToPoint(center)<0)return false
  const size=box.getSize(new T.Vector3())
  const tangent=new T.Vector3(normal.z,0,-normal.x).multiplyScalar(Math.hypot(size.x,size.z))
  return [[0,0],[-1,-1],[1,1],[1,-1],[-1,1]].some(([y,z])=>{
   const p=center.clone().add(new T.Vector3(0,y*size.y*.46,0).addScaledVector(tangent,z*.46))
   const origin=camera.isPerspectiveCamera?camera.position:p.clone().addScaledVector(direction,-camera.position.distanceTo(p))
   ray.set(origin,p.clone().sub(origin).normalize())
   ray.far=p.distanceTo(origin)-.002
   return !ray.intersectObjects(walls,false).some(h=>cut.distanceToPoint(h.point)>=0)
  })
 }

 function capture(renderer,camera,{mesh,normal,center,target,local,box:bounds=mesh.geometry.boundingBox}){
  const reflected=camera.clone()
  reflected.position.sub(center).reflect(normal).add(center)
  reflected.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
  reflected.lookAt(reflected.position.clone().add(camera.getWorldDirection(new T.Vector3()).reflect(normal)))
  reflected.updateMatrixWorld()
  // Crop the virtual camera to the glass, so even a small target stays sharp.
  const box=bounds.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse))
  if(![box.min.x,box.max.x,box.min.y,box.max.y].every(Number.isFinite))return
  const w=Math.max(.001,box.max.x-box.min.x), h=Math.max(.001,box.max.y-box.min.y)
  reflected.projectionMatrix.premultiply(new T.Matrix4().set(
   2/w,0,0,-(box.max.x+box.min.x)/w,
   0,2/h,0,-(box.max.y+box.min.y)/h,
   0,0,1,0, 0,0,0,1))
  reflected.projectionMatrixInverse.copy(reflected.projectionMatrix).invert()
  mesh.material.uniforms.projection.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
  const close=camera.isPerspectiveCamera&&camera.position.distanceTo(center)<3
  const limit=local?512:close?1024:512
  const size=v=>T.MathUtils.clamp(T.MathUtils.ceilPowerOfTwo(v),128,limit)
  target.setSize(size(w*renderer.domElement.width/2),size(h*renderer.domElement.height/2))
  renderer.clippingPlanes=[new T.Plane().setFromNormalAndCoplanarPoint(normal,center)]
  renderer.setRenderTarget(target)
  renderer.render(scene,reflected)
  return true
 }
 return (renderer,camera,enabled,shaded)=>{
  for(const bank of windows){
   bank.host.material.visible=!shaded
   bank.mesh.visible=false
   bank.mesh.material.uniforms.hasReflection.value=false
  }
  if(shaded){
   scene.updateMatrixWorld()
   for(const bank of windows){
    faceWindow(bank,camera)
    bank.mesh.visible=!enabled
   }
  }
  for(const {mesh} of panes)mesh.visible=false
  if(!enabled)return
  const active=panes.filter(p=>visible(camera,p))
  const visibleWindows=windows.filter(p=>visible(camera,p))
   .sort((a,b)=>a.box.distanceToPoint(camera.position)-b.box.distanceToPoint(camera.position))
   .slice(0,targets.length)
  const planes=renderer.clippingPlanes, target=renderer.getRenderTarget()
  const shadows=renderer.shadowMap.autoUpdate
  try{
   renderer.shadowMap.autoUpdate=false
   for(const pane of active)capture(renderer,camera,pane)
   for(const [i,bank] of visibleWindows.entries()){
    bank.target=targets[i]
    const uniforms=bank.mesh.material.uniforms
    uniforms.reflection.value=bank.target.texture
    uniforms.hasReflection.value=!!capture(renderer,camera,bank)
   }
  }finally{
   renderer.setRenderTarget(target)
   renderer.clippingPlanes=planes
   renderer.shadowMap.autoUpdate=shadows
  }
  for(const {mesh} of [...active,...windows])mesh.visible=true
 }
}
