import {shellSide} from './dollhouse.js'
import {hardClip} from './rooms.js'
import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

// Drawing faces hide occluded edges and use the same color as the sheet.
export function surface() {
  return new T.MeshBasicMaterial({
    side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:2
  })
}

function pen(planes=null) {
  return new LineMaterial({
    clippingPlanes:planes, alphaToCoverage:true, depthWrite:false
  })
}

function strokes(geometry, material) {
  const lines = new LineSegments2(geometry, material)
  lines.renderOrder = 2
  return lines
}

export function createLinework(plane) {
  const regular = pen()
  const clipped = pen([plane])
  const hardware = pen([plane])
  const joints = pen()
  function floorFinish(mesh, finishes) {
    const colors = [], solid = [], segments = []
    for (const {tones, palette, joints:lines} of finishes) {
      const mean = [0,1,2].map(i=>palette.reduce((sum,c)=>sum+c[i],0)/palette.length)
      for (const tone of tones) {
        solid.push(...mean,...mean,...mean)
        const rgb = palette[tone]
        colors.push(...rgb,...rgb,...rgb)
      }
      segments.push(...lines)
    }
    mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    mesh.userData.solidFloor=new T.Float32BufferAttribute(solid,3)
    const marks = strokes(new LineSegmentsGeometry().setPositions(segments),joints)
    mesh.add(marks)
    return marks
  }
  // Hard clip the segment, leaving alpha-to-coverage for the stroke itself.
  // Thin screen-space triangles can have undefined distance gradients.
  for(const pen of [clipped,regular,joints,hardware]){
    pen.fragmentShader=pen.fragmentShader.replace('#include <clipping_planes_fragment>',hardClip)
  }
  function setStyle(color, width, paper) {
    hardware.color.set(color)
    hardware.linewidth = Math.max(1.1,width*1.6)
    joints.color.set(color).lerp(new T.Color(paper),.48)
    joints.linewidth = width*.76
    for (const material of [regular, clipped]) {
      material.color.set(color)
      material.linewidth = width
    }
  }
  const walls = []
  const border = strokes(new LineSegmentsGeometry(),regular)
  border.frustumCulled = false
  border.visible = false

  // Only the two shell surfaces need new indices and ink when a side changes.
  // Retain the exported vertex attributes for shading and picking.
  function filterShell(mesh,line) {
    const geo=mesh.geometry
    const ends=geo.userData.ends??[]
    const sides=Array.from({length:geo.attributes.position.count/3-ends.length},(_,i)=>shellSide(geo.attributes.position,3*i))
    let last=ends.length?-1:0
    mesh.userData.filterShell=mask=>{
      if(mask===last)return
      last=mask
      const indices=[]
      sides.forEach((side,i)=>{
        if(!(mask&side))indices.push(3*i,3*i+1,3*i+2)
      })
      ends.forEach((cut,i)=>{
        const removed=mask&cut
        if(removed&&(removed&(removed-1))===0){
          const j=3*(sides.length+i)
          indices.push(j,j+1,j+2)
        }
      })
      geo.dispose()
      geo.setIndex(mask||ends.length?indices:null)
      line.geometry.dispose()
      line.geometry=outlineGeometry(geo)
    }
    mesh.userData.filterShell(0)
  }

  function outlineGeometry(geo){
    const edges=new T.EdgesGeometry(geo,30)
    const geometry=new LineSegmentsGeometry().fromEdgesGeometry(edges)
    edges.dispose()
    return geometry
  }

  function outline(mesh) {
    const isWall = mesh.userData.group==='wall'
    const line=strokes(outlineGeometry(mesh.geometry),mesh.userData.handle ? hardware : isWall ? clipped : regular)
    mesh.add(line)
    if(mesh.userData.ids?.includes('Walls | unified shell'))filterShell(mesh,line)
    if (isWall) walls.push(mesh)
  }

  // A stencil fill has no native Three.js edges. Trace each intersected
  // triangle into a single reusable line buffer when the plane moves.
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  const start = new T.Vector3(), end = new T.Vector3()
  let buffer
  function trace(active) {
    border.visible = false
    if (!active || !walls.length) return
    if (!buffer) {
      const capacity = walls.reduce((n,p)=>n+p.geometry.attributes.position.count/3,0)
      border.geometry.setPositions(new Float32Array(capacity*6))
      buffer = border.geometry.attributes.instanceStart.data
      buffer.setUsage(T.DynamicDrawUsage)
    }
    let offset = 0
    for (const mesh of walls) {
      if(!mesh.visible)continue
      const positions=mesh.geometry.attributes.position
      if(mesh.userData.door)mesh.updateWorldMatrix(true,false)
      const count=positions.count-3*(mesh.geometry.userData.ends?.length??0)
      for (let i=0; i<count; i+=3) {
        a.fromBufferAttribute(positions,i)
        b.fromBufferAttribute(positions,i+1)
        c.fromBufferAttribute(positions,i+2)
        if(mesh.userData.door){
          for(const point of [a,b,c])point.applyMatrix4(mesh.matrixWorld)
        }
        const da=plane.distanceToPoint(a), db=plane.distanceToPoint(b), dc=plane.distanceToPoint(c)
        const ab=(da<0)!==(db<0)
        const bc=(db<0)!==(dc<0)
        if (!ab && !bc) continue
        if (ab) start.lerpVectors(a,b,da/(da-db))
        else start.lerpVectors(a,c,da/(da-dc))
        if (bc) end.lerpVectors(b,c,db/(db-dc))
        else end.lerpVectors(a,c,da/(da-dc))
        if (start.distanceToSquared(end)<1e-12) continue
        start.toArray(buffer.array,offset)
        end.toArray(buffer.array,offset+3)
        offset+=6
      }
    }
    buffer.clearUpdateRanges()
    if (offset) buffer.addUpdateRange(0,offset)
    buffer.needsUpdate=true
    border.geometry.instanceCount=offset/6
    border.visible=offset>0
  }
  function guide(points) {
    const vertices = points.flatMap(point => point.toArray())
    return strokes(new LineSegmentsGeometry().setPositions(vertices), regular)
  }
  function showInk(visible){
    for(const material of [regular,clipped,hardware,joints])material.visible=visible&&regular.linewidth>0
  }
  return { border, outline, floorFinish, trace, setStyle, guide, showInk }
}

// Smooth powder-coated legs and seat rims have few sharp edges. Track the
// visible contour where the adjacent triangles turn away from the camera.
export function furnitureContours(geometry, material, seams=[]) {
  const positions=geometry.getAttribute('position')
  const indices=geometry.index.array
  const faces=[]
  const edges=new Map()
  const vertices=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i))
  for(let i=0;i<indices.length;i+=3){
    const tri=new T.Triangle(vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]])
    const normal=tri.getNormal(new T.Vector3())
    if(!normal.lengthSq())continue
    const face={normal,offset:normal.dot(tri.a)}
    faces.push(face)
    for(let j=0;j<3;j++){
      const a=indices[i+j], b=indices[i+(j+1)%3]
      const key=Math.min(a,b)*positions.count+Math.max(a,b)
      const pair=edges.get(key)
      if(pair)pair.other=face
      else edges.set(key,{a:vertices[a],b:vertices[b],face})
    }
  }
  const segments=Array.from(edges.values())
  for(const edge of segments){
    edge.crease=!edge.other||edge.face.normal.dot(edge.other.normal)<Math.cos(Math.PI/4)
  }
  const eye=new T.Vector3()
  return mesh=>{
    const outline=new LineSegmentsGeometry()
    const coords=new Float32Array(segments.length*6+seams.length)
    coords.set(seams)
    outline.setPositions(coords)
    // The unused contour slots sit at zero. Keep bounds tied to the source mesh.
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    outline.boundingBox=geometry.boundingBox.clone()
    outline.boundingSphere=geometry.boundingSphere.clone()
    const buffer=outline.attributes.instanceStart.data
    buffer.setUsage(T.DynamicDrawUsage)
    const lines=strokes(outline,material)
    lines.frustumCulled=false
    mesh.add(lines)
    return camera=>{
      if(camera.isPerspectiveCamera)eye.copy(camera.position).sub(mesh.position)
      else eye.setFromMatrixColumn(camera.matrixWorld,2)
      for(const face of faces){
        face.front=face.normal.dot(eye)>(camera.isPerspectiveCamera?face.offset:0)
      }
      let offset=seams.length
      for(const edge of segments){
        if(!edge.crease&&edge.face.front===edge.other.front)continue
        edge.a.toArray(buffer.array,offset)
        edge.b.toArray(buffer.array,offset+3)
        offset+=6
      }
      outline.instanceCount=offset/6
      buffer.clearUpdateRanges()
      if(offset)buffer.addUpdateRange(0,offset)
      buffer.needsUpdate=true
    }
  }
}
