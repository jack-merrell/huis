import {BufferAttribute,Box3,Vector3} from 'three'

// Assign coordinates before the parts are transformed by their door hinges.
// Each thickness axis belongs to one board, even when dozens share a draw call.
export function mapPlywood(geometry,batch){
 if(batch.key!=='fixed08'||batch.layer==='equipment'||batch.layer==='hallAccessories')return
 const p=geometry.attributes.position
 const uvw=new Float32Array(p.count*4)
 const box=new Box3(),point=new Vector3(),a=new Vector3(),b=new Vector3()
 let first=0
 for(const [i,[,count]] of batch.runs.entries()){
  const end=first+count
  box.makeEmpty()
  for(let j=first;j<end;j++)box.expandByPoint(point.fromBufferAttribute(p,j))
  const size=box.getSize(point).toArray()
  const [thin,across,along]=[0,1,2].sort((u,v)=>size[u]-size[v])
  const offset=(batch.ids[i].split('').reduce((h,c)=>(31*h+c.charCodeAt(0))%997,0))/97
  for(let j=first;j<end;j+=3){
   point.fromBufferAttribute(p,j)
   a.fromBufferAttribute(p,j+1).sub(point)
   b.fromBufferAttribute(p,j+2).sub(point)
   const edge=Math.abs(a.cross(b).normalize().getComponent(thin))<.5
   for(let k=j;k<j+3;k++){
    point.fromBufferAttribute(p,k).sub(box.min)
    uvw[4*k]=point.getComponent(along)+offset
    uvw[4*k+1]=point.getComponent(across)+offset
    uvw[4*k+2]=point.getComponent(thin)
    uvw[4*k+3]=edge?Math.max(3,2*Math.round((size[thin]/.00165-1)/2)+1)/size[thin]:0
   }
  }
  first=end
 }
 geometry.setAttribute('ply',new BufferAttribute(uvw,4))
}

// Grain and veneer bands are in metres. Fade frequencies smaller than a
// screen pixel to avoid moiré when viewing the entire apartment.
export function plywoodShader(shader){
 shader.vertexShader='attribute vec4 ply; varying vec4 vPly;\n'+shader.vertexShader
  .replace('#include <begin_vertex>','#include <begin_vertex>\nvPly=ply;')
 shader.fragmentShader=`
 varying vec4 vPly;
 float woodWave(float phase){
  return sin(phase)*(1.-smoothstep(1.,3.5,fwidth(phase)));
 }
 `+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 if(!diagramMode){
  float u=vPly.x;
  float v=vPly.y+.002*sin(9.*u+12.*vPly.y)+.004*sin(4.*u-28.*vPly.y);
  float phase=440.*v+1.7*sin(117.*v+2.*u)+.8*sin(53.*v-4.*u);
  float grain=.039*woodWave(phase)+.024*woodWave(phase*2.37)+.028*woodWave(127.*v)
             +.022*woodWave(3850.*v+sin(u*34.))+.013*woodWave(7913.*v);
  float layer=vPly.z*vPly.w*PI;
  float edge=.84+.17*woodWave(layer)+.06*woodWave(2.*layer-1.57);
  diffuseColor.rgb*=vPly.w>0. ? vec3(1.,.94,.88)*edge : vec3(1.+grain,1.+grain*1.2,1.+grain*1.5);
 }
 `)
}
