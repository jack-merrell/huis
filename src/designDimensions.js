import {Vector2,Vector3} from 'three'

const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
svg.setAttribute('width','100%')
svg.setAttribute('height','100%')
svg.setAttribute('aria-label','Hall cupboard dimensions')
document.getElementById('labels').append(svg)
export const sceneDimensions=svg.cloneNode(false)
sceneDimensions.setAttribute('aria-label','Apartment dimensions')
svg.before(sceneDimensions)

const setting=id=>document.getElementById(id).value
export function dimensionText(mm,building=false){
 const units=setting('dimUnits')
 if(units==='m')return (mm/1000).toFixed(3)+' m'
 if(units==='auto'&&building)return (mm/1000).toFixed(2)+' m'
 return Math.round(mm)+' mm'
}
function caption(x,y,text){
 const size=+setting('labelSize'),w=text.length*size*.63+4,h=size+2
 return `<g transform="translate(${x} ${y})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="var(--paper)"/><text y="${size*.34}" text-anchor="middle" fill="currentColor">${text}</text></g>`
}

// All marks are in screen pixels. Only the measured endpoints follow model zoom.
export function dimension(a,b,normal,mm,building=false){
 const length=a.distanceTo(b)
 if(length<1)return ''
 if(b.x<a.x || (b.x===a.x&&b.y>a.y)) [a,b]=[b,a]
 const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
 const sign=normal&&normal.dot(new Vector2(a.y-b.y,b.x-a.x))<0?-1:1
 const offset=normal?sign*16:0
 const text=dimensionText(parseFloat(mm),building)
 const size=+setting('labelSize')
 const y=length<text.length*size*.63+15?sign*(size+3):0
 const start=normal?-sign*13:-4,end=normal?sign*4:4
 const mark=setting('endMark')
 const tips=mark==='arrow'
  ? `<path d="M0 0l4 -1.25v2.5Z M${length} 0l-4 -1.25v2.5Z" fill="currentColor"/>`
  :mark==='dot'
  ? `<g fill="currentColor"><circle r="1.3"/><circle cx="${length}" r="1.3"/></g>`
  : `<path d="M-2 2l4 -4 M${length-2} 2l4 -4" stroke="currentColor" stroke-width=".95"/>`
 return `<g transform="translate(${a.x} ${a.y}) rotate(${angle}) translate(0 ${offset})">
  <path d="M0 ${start}V${end} M${length} ${start}V${end}" stroke="currentColor" opacity=".65" stroke-width=".55"/>
  <path d="M0 0H${length}" stroke="currentColor" stroke-width=".65"/>
  ${tips}${caption(length/2,y,text)}</g>`
}

// Keep measurements readable when the actual cupboard is behind the viewer
// or only a few pixels across in the street view.
function detail(width,anchor){
 const x=Math.min(width-80,Math.max(86,(anchor?.x??0)+112))
 const y=Math.max(86,Math.min(165,anchor?.y??135))
 const v=(a,b)=>new Vector2(a,b)
 const leader=anchor?`<path d="M${anchor.x} ${anchor.y}L${x-68} ${y}" stroke="currentColor" stroke-dasharray="3 3"/>`:''
 svg.innerHTML=leader+`<g transform="translate(${x} ${y})">
  <rect x="-68" y="-78" width="136" height="168" fill="var(--paper)" opacity=".95"/>
  <path d="M-34 -60H2V49H-34Z M-34 -33H2 M-34 9H2 M-16 -60V-33 M-16 9V49" fill="none" stroke="currentColor"/>
  ${dimension(v(-34,49),v(2,49),v(0,1),'800')}
  ${dimension(v(2,-60),v(2,49),v(1,0),'2430 mm')}
  ${caption(0,-69,dimensionText(1000)+' top · '+dimensionText(790)+' deep')}
 </g>`
}

// Pick silhouette edges in screen space. Keep arrows and lettering at CSS pixel
// size while the anchors follow the cabinet through camera and exploded views.
export function drawDesign(enabled,camera,width,height,gap){
 if(!enabled){
  if(svg.firstChild)svg.replaceChildren()
  return
 }
 const corners=[],depths=[]
 for(let i=0;i<8;i++){
  const v=new Vector3(i&1?5.95:5.15,(i&2?2.43:0)-gap,i&4?-2.26822:-3.05822)
  v.applyMatrix4(camera.matrixWorldInverse)
  if(camera.isPerspectiveCamera&&v.z>=-camera.near){return detail(width)}
  depths.push(camera.isPerspectiveCamera?-v.z:1)
  v.applyMatrix4(camera.projectionMatrix)
  corners.push(new Vector2((1+v.x)*width/2,(1-v.y)*height/2))
 }
 const center=corners.reduce((sum,p)=>sum.add(p),new Vector2()).multiplyScalar(1/8)
 const span=bit=>corners[0].distanceTo(corners[bit])
 if(center.x<0||center.x>width||center.y<0||center.y>height)return detail(width)
 if(Math.max(span(1),span(4))<14)return detail(width,center)
 let markup=''
 for(const [bit,text] of [[1,'800'],[4,'790'],[2,'2430 mm']]){
  const edges=[]
  for(let i=0;i<8;i++){
   if(i&bit)continue
   const a=corners[i],b=corners[i+bit]
   if(a.distanceTo(b)<4)continue
   const n=new Vector2(a.y-b.y,b.x-a.x).normalize()
   if(a.clone().sub(center).dot(n)<0)n.negate()
   if(corners.some(p=>p.clone().sub(a).dot(n)>.1))continue
   edges.push({a,b,n,i,score:bit===2?n.x:n.y})
  }
  edges.sort((a,b)=>b.score-a.score)
  if(!edges.length)continue
  const {a,b,n}=edges[0]
  // In plan the top defines the footprint. In a closer elevation, dimension
  // its front edge independently of the 800 mm washer enclosure.
  if(bit===1&&(span(2)<4||a.distanceTo(b)>65)){
   const z=edges[0].i&4?-2.26822:-3.05822
   const top=[5.15,6.15].map(x=>{
    const p=new Vector3(x,.9-gap,z).project(camera)
    return new Vector2((1+p.x)*width/2,(1-p.y)*height/2)
   })
   markup+=dimension(top[0],top[1],n,'1000')
   if(span(2)<4)continue
  }
  markup+=dimension(a,b,n,text)
  if(bit===2&&edges.length>1&&a.distanceTo(b)>165){
   const other=edges.at(-1)
   const levels=[0,900,1560,2430]
   const points=levels.map(h=>{
    // Account for foreshortening when looking up or down in first person.
    const t=h*depths[other.i+2]
    return other.a.clone().lerp(other.b,t/(t+(2430-h)*depths[other.i]))
   })
   for(let j=1;j<4;j++)markup+=dimension(points[j-1],points[j],other.n,String(levels[j]-levels[j-1]))
  }
 }
 svg.innerHTML=markup
}

const deskSvg=svg.cloneNode(false)
deskSvg.setAttribute('aria-label','Bedroom desk dimensions')
svg.after(deskSvg)

export function drawDesk(enabled,camera,width,height,gap){
 if(!enabled){
  if(deskSvg.firstChild)deskSvg.replaceChildren()
  return
 }
 const project=(x,h,d)=>{
  const p=new Vector3(x,h-gap,d-9.36).project(camera)
  return new Vector2((1+p.x)*width/2,(1-p.y)*height/2)
 }
 const center=project(1.367,.443,.35)
 let markup=''
 function measure(a,b,text){
  if(a.distanceTo(b)<14)return
  const outward=a.clone().lerp(b,.5).sub(center)
  markup+=dimension(a,b,outward,text)
 }
 const left=project(0,0,.7),right=project(2.7339,0,.7)
 measure(left,right,'2734 mm')
 measure(right,project(2.7339,.877,.7),'877')
 measure(left,project(0,0,0),'700')
 if(left.distanceTo(right)>250&&left.distanceTo(project(0,.877,.7))>65)
  markup+=dimension(project(.96695,.862,.68),project(1.76695,.862,.68),new Vector2(0,1),'800')
 // The full-width dimension is at floor level. Mark the sheet joint on the top.
 const start=project(0,.877,.7),joint=project(2.7339/2,.877,.7),end=project(2.7339,.877,.7)
 if(start.distanceTo(end)>230){
  const up=new Vector2(0,-1)
  markup+=dimension(start,joint,up,'1367')
  markup+=dimension(joint,end,up,'1367')
 }
 deskSvg.innerHTML=markup
}

const bookSvg=svg.cloneNode(false)
bookSvg.setAttribute('aria-label','Dining bookshelf dimensions')
svg.after(bookSvg)
export function drawBooks(enabled,camera,width,height,gap){
 if(!enabled){bookSvg.replaceChildren();return}
 const project=(x,y,z)=>{
  const v=new Vector3(x,y-gap,z).project(camera)
  return new Vector2((1+v.x)*width/2,(1-v.y)*height/2)
 }
 const left=project(5.25,2.085,-4.41),right=project(5.25,2.085,-7.9645)
 const floor=project(5.25,0,-4.41),front=project(5.47,2.085,-7.9295)
 let lines=''
 if(left.distanceTo(right)>50)lines+=dimension(left,right,new Vector2(0,-1),'3555 mm')
 if(left.distanceTo(floor)>50)lines+=dimension(left,floor,new Vector2(-1,0),'2085')
 if(front.distanceTo(right)>8)lines+=dimension(right,front,new Vector2(1,0),'220')
 bookSvg.innerHTML=lines
}

const worktopSvg=svg.cloneNode(false)
worktopSvg.setAttribute('aria-label','Kitchen worktop dimensions')
svg.after(worktopSvg)
export function drawWorktop(enabled,camera,width,height,gap){
 if(!enabled){worktopSvg.replaceChildren();return}
 const project=(x,y,z)=>{
  const v=new Vector3(x,y-gap,z).project(camera)
  return new Vector2((1+v.x)*width/2,(1-v.y)*height/2)
 }
 const a=project(8,.895,-1.07),b=project(8,.895,-2.57)
 const back=project(7.6,.895,-2.57),foot=project(8,0,-1.07)
 let lines=''
 if(a.distanceTo(b)>50)lines+=dimension(a,b,new Vector2(0,-1),'1500 mm')
 if(b.distanceTo(back)>15)lines+=dimension(b,back,new Vector2(1,0),'400')
 if(a.distanceTo(foot)>50)lines+=dimension(a,foot,new Vector2(-1,0),'895')
 worktopSvg.innerHTML=lines
}

const barSvg=svg.cloneNode(false)
barSvg.setAttribute('aria-label','Breakfast bar dimensions')
svg.after(barSvg)
export function drawBar(enabled,camera,width,height,gap){
 if(!enabled){barSvg.replaceChildren();return}
 const project=(x,y,z)=>{
  const p=new Vector3(x,y-gap,z).project(camera)
  return new Vector2((1+p.x)*width/2,(1-p.y)*height/2)
 }
 const a=project(10.19,1.08,-3.9697),b=project(8.58509,1.08,-3.9697)
 const back=project(8.58509,1.08,-3.47078),foot=project(10.19,0,-3.9697)
 let lines=''
 if(a.distanceTo(b)>50)lines+=dimension(a,b,new Vector2(0,-1),1605)
 if(b.distanceTo(back)>15)lines+=dimension(b,back,new Vector2(1,0),499)
 if(a.distanceTo(foot)>50)lines+=dimension(a,foot,new Vector2(-1,0),1080)
 barSvg.innerHTML=lines
}
