import * as T from 'three'

// Recover the mid-plane from the centre of the glass and the normal
// of its largest triangle, ignoring the narrow edges of the solid.
export function glassPlane(p){
 const tri=new T.Triangle(),normal=new T.Vector3()
 let area=0
 for(let i=0;i<p.count;i+=3){
  tri.setFromAttributeAndIndices(p,i,i+1,i+2)
  const size=tri.getArea()
  if(size>area){area=size;tri.getNormal(normal)}
 }
 const center=new T.Box3().setFromBufferAttribute(p).getCenter(new T.Vector3())
 return new T.Plane().setFromNormalAndCoplanarPoint(normal,center)
}

export function windowBanks(model,parts){
 const banks=[]
 for(const host of parts.filter(p=>p.userData.glazing)){
  const groups=new Map()
  for(const id of host.userData.ids){
   const [[key,start,count]]=model.catalog[id].ranges
   const name=id.split(' | ')[0].replace(/window [AB]$/,'window')
   if(!groups.has(name))groups.set(name,[])
   groups.get(name).push(...model[key].slice(3*start,3*(start+count)))
  }
  for(const [name,vertices] of groups){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   geometry.computeBoundingBox()
   const local=glassPlane(geometry.attributes.position)
   const material=new T.ShaderMaterial({
    clipping:true,clippingPlanes:host.material.clippingPlanes,
    transparent:true,depthWrite:false,side:T.FrontSide,
    uniforms:{reflection:{value:null},projection:{value:new T.Matrix4()},
     paneNormal:{value:new T.Vector3()},hasReflection:{value:false}},
    vertexShader:`
     #include <clipping_planes_pars_vertex>
     uniform mat4 projection;
     varying vec4 projected;
     varying vec3 eye;
     void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      vec4 mvPosition=viewMatrix*world;
      eye=cameraPosition-world.xyz;
      projected=projection*world;
      gl_Position=projectionMatrix*mvPosition;
      #include <clipping_planes_vertex>
     }`,
    fragmentShader:`
     #include <clipping_planes_pars_fragment>
     varying vec4 projected;
     varying vec3 eye;
     uniform sampler2D reflection;
     uniform vec3 paneNormal;
     uniform bool hasReflection;
     void main(){
      #include <clipping_planes_fragment>
      vec3 incident=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(eye);
      float cosine=clamp(abs(dot(incident,paneNormal)),0.,1.);
      float fresnel=.085+.69*pow(1.-cosine,5.);
      vec3 tint=vec3(.36,.45,.48);
      vec3 reflected=tint;
      if(hasReflection&&projected.w>0.){
       vec2 uv=projected.xy/projected.w*.5+.5;
       reflected=texture2D(reflection,uv).rgb;
      }else fresnel*=.4;
      gl_FragColor=vec4(mix(tint,reflected,.91),fresnel+.035);
      #include <colorspace_fragment>
     }`
   })
   const mesh=new T.Mesh(geometry,material)
   mesh.name=name+' reflection'
   mesh.visible=false
   host.add(mesh)
   banks.push({mesh,host,local,normal:new T.Vector3(),center:new T.Vector3(),box:new T.Box3()})
  }
 }
 return banks
}

export function faceWindow(bank,camera){
 const {mesh,normal,center,local,box}=bank
 box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
 box.getCenter(center)
 normal.copy(local.normal).transformDirection(mesh.matrixWorld)
 const view=camera.isPerspectiveCamera?camera.position.clone().sub(center):camera.getWorldDirection(new T.Vector3()).negate()
 if(normal.dot(view)<0)normal.negate()
 mesh.material.uniforms.paneNormal.value.copy(normal)
}
