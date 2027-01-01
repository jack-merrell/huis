import * as T from 'three'
import {createLinework,surface} from './linework.js'
import {dimension} from './designDimensions.js'

const v=(...a)=>new T.Vector3(...a)
const point=(x,y)=>new T.Vector2(x,y)

// Draw the exported joinery at its closed position. Movable accessories
// and the live door/drawer poses stay in the interactive scene.
export function designDrawing(renderer,parts){
 const scene=new T.Scene(),lines=createLinework()
 const fill=surface()
 const copies=new Map()
 const lens=new T.OrthographicCamera(-1,1,1,-1,.01,80)
 return (design,width,height,w,h)=>{
  const bounds=new T.Box3()
  for(const copy of copies.values())copy.visible=false
  for(const part of parts){
   const {layer}=part.userData
   if(layer!==design.layer&&!(layer==='deskDrawers'&&design.layer==='bedroomDesk'))continue
   let copy=copies.get(part)
   if(!copy){
    copy=new T.Mesh(part.geometry,fill)
    lines.outline(copy)
    copies.set(part,copy)
    scene.add(copy)
   }
   copy.visible=true
   bounds.union(part.geometry.boundingBox)
  }
  const value=id=>document.getElementById(id).value
  fill.color.set(value('paper'))
  scene.background=fill.color
  lines.setStyle(value('ink'),Math.max(.5,+value('stroke')),value('paper'))
  const marks=document.getElementById('drawingMarks')
  marks.style.fontSize=value('labelSize')+'px'
  const size=bounds.getSize(v()),center=bounds.getCenter(v())
  const front=v(...design.offset)
  front.y=0
  if(Math.abs(front.x)>Math.abs(front.z))front.set(Math.sign(front.x),0,0)
  else front.set(0,0,Math.sign(front.z))
  const side=v().crossVectors(v(0,1,0),front)
  const length=Math.abs(size.dot(side)),depth=Math.abs(size.dot(front))
  const margin=w<500?12:30,top=54
  if(w===width&&h===height)h-=48 // reserve the Controls button
  const col=Math.min(.67,Math.max(.52,length/(length+depth)))*(w-2*margin)
  const row=(h-top-margin)/2
  const scale=Math.max(1,Math.min((col-72)/length,(w-2*margin-col-60)/depth,(row-86)/Math.max(size.y,depth)))
  const left=margin+col/2,right=margin+col+(w-2*margin-col)/2
  let svg=''
  const label=(x,y,text,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`
  const rule=(x,y,x2,y2)=>`<path d="M${x} ${y}L${x2} ${y2}"/>`
  function dim(x,y,span,vertical=false){
   return dimension(point(x,y),point(vertical?x:x+span*scale,vertical?y-span*scale:y),vertical?point(-1,0):point(0,1),Math.round(span*1000))
  }
  function projection(x,y,direction,up,k){
   lens.up.copy(up)
   lens.position.copy(center).addScaledVector(direction,12)
   lens.lookAt(center)
   lens.left=-x/k
   lens.right=(width-x)/k
   lens.top=y/k
   lens.bottom=(y-height)/k
   lens.updateProjectionMatrix()
   renderer.render(scene,lens)
  }
  // Lay the three orthographic views out at one scale, with a separate
  // axonometric study in the fourth quadrant.
  const y1=top+row/2+4,y2=y1+row
  const up=v(0,1,0)
  const wide=length*scale,high=size.y*scale
  for(const [x,y,title] of [[margin,top,'01   FRONT'],[margin+col,top,'02   SIDE'],[margin,top+row,'03   PLAN'],[margin+col,top+row,'04   AXONOMETRIC']]){
   svg+=label(x+3,y+14,title)
  }
  svg+=rule(margin,top,w-margin,top)+rule(margin,top+row,w-margin,top+row)+rule(margin,h-margin,w-margin,h-margin)
  svg+=rule(margin,y1+high/2,w-margin,y1+high/2)
  svg+=dim(left-wide/2,y1+high/2,length)
  svg+=dim(left-wide/2,y1+high/2,size.y,true)
  svg+=dim(right-depth*scale/2,y1+high/2,depth)
  svg+=dim(left-wide/2,y2+depth*scale/2,length)
  svg+=dim(left-wide/2,y2+depth*scale/2,depth,true)
  // Use the same joinery breaks as the in-scene dimensions. Omit chains
  // when there is too little space for the selected units and type size.
  const minSpan=+value('labelSize')*5+16
  if(design.layer==='hallCabinet'&&.66*scale>minSpan){
   const levels=[0,.9,1.56,2.43]
   for(let i=1;i<levels.length;i++){
    svg+=dim(right-depth*scale/2,y1+high/2-levels[i-1]*scale,levels[i]-levels[i-1],true)
   }
  }
  if(design.layer==='bedroomDesk'&&wide/2>minSpan){
   const y=y2-depth*scale/2
   for(const x of [left-wide/2,left]){
    svg+=dimension(point(x,y),point(x+wide/2,y),point(0,-1),length*500)
   }
  }
  marks.innerHTML=svg
  const auto=renderer.autoClear
  try{
   projection(left,y1,front,up,scale)
   scene.background=null
   renderer.autoClear=false
   projection(right,y1,side,up,scale)
   projection(left,y2,up,front.clone().negate(),scale)
   const iso=front.clone().addScaledVector(side,.65).addScaledVector(up,.58).normalize()
   const fit=Math.max(4,Math.min(w-margin-right,right-margin-col,row*.47)-13)
   projection(right,y2,iso,up,2*fit/size.length())
  }finally{renderer.autoClear=auto}
 }
}
