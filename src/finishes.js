import * as T from 'three'

// Coordinates stay with the part as the model moves. Floors already have
// individual UV origins in Blender. Other surfaces use metre-scale 3D grain.
export function mapFinishes(geometry,model,batch){
 const {key,ids,data,runs}=batch
 if(geometry.hasAttribute('ply')||!ids.some(id=>model.catalog[id].detail?.[key]||model.catalog[id].finish?.detail))return
 const pos=geometry.attributes.position
 const coords=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 const response=new T.BufferAttribute(new Float32Array(pos.count*2),2)
 let cursor=0
 ids.forEach((id,i)=>{
  const {detail,finish,tints}=model.catalog[id]
  const [start,count]=runs[i]
  let offset=data===model[key]?start:cursor
  cursor+=count
  const profiles=finish?[finish.detail]:detail?.[key]
  if(!profiles)return
  for(const [j,profile] of profiles.entries()){
   const end=offset+(finish?count:tints[key][j][0])
   if(!profile){offset=end;continue}
   const {scale:[x,y,z],height}=profile
   // Pine, mineral tile, directional wood, fabric, fine plaster.
   const kind=id==='HAY | Story Blue pouf'?6:finish?(x>y?1:2):x!==y?3:x>400?4:5
   // A rotated board can run along any of the three apartment axes.
   const axes=[0,1,2]
   if(kind===3){
    const bounds=new T.Box3(),point=new T.Vector3()
    for(let k=offset;k<end;k++){
     bounds.expandByPoint(point.fromBufferAttribute(pos,data.indices?.[k]??k))
    }
    const size=bounds.getSize(point).toArray()
    axes.sort((a,b)=>size[b]-size[a])
   }
   const [along,across,depth]=axes
   for(;offset<end;offset++){
    const v=data.indices?data.indices[offset]:offset
    if(finish){
     const u=(offset-start)*2
     coords.setXYZ(v,finish.uv[u]*x,finish.uv[u+1]*y,0)
    }else{
     coords.setXYZ(v,pos.getComponent(v,along)*x,pos.getComponent(v,across)*y,pos.getComponent(v,depth)*z)
    }
    response.setXY(v,kind,height)
   }
  }
 })
 geometry.setAttribute('grainCoord',coords)
 geometry.setAttribute('grainResponse',response)
}

// One repeatable scalar field for the Blender noise nodes. Mip filtering
// suppresses subpixel fibres in whole-flat views.
let volume
function noiseVolume(){
 if(volume)return volume
 const size=64,bytes=new Uint8Array(size**3)
 let seed=651
 for(let i=0;i<bytes.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  bytes[i]=seed>>>24
 }
 volume=new T.Data3DTexture(bytes,size,size,size)
 volume.format=T.RedFormat
 volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
 volume.magFilter=T.LinearFilter
 volume.minFilter=T.LinearMipmapLinearFilter
 volume.generateMipmaps=volume.needsUpdate=true
 return volume
}

export function finishShader(shader){
 shader.uniforms.grainField={value:noiseVolume()}
 const varyings='varying vec3 vGrainCoord; varying vec2 vGrainResponse;\n'
 shader.vertexShader=varyings+'attribute vec3 grainCoord; attribute vec2 grainResponse;\n'+shader.vertexShader
  .replace('#include <begin_vertex>',`#include <begin_vertex>
    vGrainCoord=grainCoord;
    vGrainResponse=grainResponse;`)
 shader.fragmentShader='#define SURFACE_DETAIL\n'+varyings+'uniform highp sampler3D grainField;\n'+shader.fragmentShader
  .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    vec3 q=vGrainCoord/64.;
    float coarse=texture(grainField,q).r-.5;
    float n=.63*coarse+.26*(texture(grainField,2.07*q+.29*coarse/64.).r-.5)
            +.11*(texture(grainField,4.19*q).r-.5);
    float kind=vGrainResponse.x;
    float grainTone=0.;
    if(kind>.5 && kind<2.5){
      // Blender floor ramp stops at .26, .45, .56 and .72.
      float f=.5+n;
      float ramp=mix(.59,.99,clamp((f-.26)/.19,0.,1.));
      ramp=mix(ramp,.88,clamp((f-.45)/.11,0.,1.));
      grainTone=mix(ramp,kind<1.5?1.14:1.72,clamp((f-.56)/.16,0.,1.))-1.;
    }else if(kind>5.5){
      // Speckled blue-grey cotton with pale loops and dark yarn.
      grainTone=.93*tanh(5.*n);
    }else if(kind>2.5){
      grainTone=n*(kind<3.5 ? .52 : kind<4.5 ? .64 : .18);
    }
    if(!diagramMode)diffuseColor.rgb*=1.+grainTone;
    // Surface gradient in view space, using Blender bump distance × strength.
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 rx=cross(dy,normal),ry=cross(normal,dx);
    float det=dot(dx,rx);
    vec3 grad=(rx*dFdx(n)+ry*dFdy(n))*vGrainResponse.y;
    normal=normalize(normal-sign(det)*grad/max(abs(det),1.e-10));
  `)
}
