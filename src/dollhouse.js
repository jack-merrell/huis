// The camera direction points into the apartment. Keep a small dead band
// either side of grazing incidence so a facade doesn't flicker during orbit.
const gallery=1,balcony=2,left=4,right=8
export function nearFacades({x,z},previous=0){
 const near=(side,dot)=>dot>((previous&side) ? .07 : .15)?side:0
 return near(gallery,-z)|near(balcony,z)|near(left,x)|near(right,-x)
}

// Split fittings before batching so jambs, glass and moving leaves stay together.
export function attachment(id,source){
 if(/^(Bedroom|Kitchen) [|] heating/.test(source)||source==='Window recess | three plywood shelves')return gallery
 if(/^(Living room [|] heating|Balcony bedroom [|] radiators)/.test(source))return balcony
 if(/^(Bedroom window|Kitchen window|D01 |K10  )/.test(id)||
    /^Gallery \| (?!deck|kerb|soffit|cross beam)/.test(id))return gallery
 if(source==='Lounge | Morrison clock'||/^(Study window|Living window|Balcony bedroom window|D07 |Loggia )/.test(id))return balcony
 if(/^(Frame |Picture |HOVET )/.test(id))return right
 return 0
}

// The exported shell has breaks at the inner faces of the perimeter walls.
// Use all three vertices, including the top and reveals, to keep both skins
// together. The recessed balcony and curved cheek belong to the rear run.
export function shellSide(p,i){
 const a=p.getX(i),b=p.getX(i+1),c=p.getX(i+2)
 const d=-p.getZ(i),e=-p.getZ(i+1),f=-p.getZ(i+2)
 if(Math.max(d,e,f)<=.0001)return gallery
 if(Math.min(d,e,f)>=9.3599)return balcony
 if(Math.max(a,b,c)<=.0001)return left
 if(Math.min(a,b,c)>=10.1899)return right
 if(Math.min(d,e,f)>7.84)return balcony
 return 0
}

// Crossfade two cuts at the SAME camera pose. A snapshot of the last frame
// would double every edge as soon as the camera moved.
export function facadeFade(canvas,parts){
 const overlay=canvas.ownerDocument.createElement('canvas')
 overlay.style.pointerEvents='none'
 const ctx=overlay.getContext('2d')
 let oldCut=null
 function clear(){
  overlay.remove()
  if(!oldCut)return
  for(const {shell,outline} of oldCut.shells){
   shell.dispose()
   outline.dispose()
  }
  oldCut=null
 }
 const duration=320
 function change(from,to,now){
  if(from===to)return
  const reverse=oldCut?.mask===to
  const elapsed=reverse?Math.max(0,duration-(now-oldCut.start)):0
  if(oldCut&&!reverse&&now-oldCut.start<duration/2)return
  clear()
  const shells=[]
  for(const mesh of parts){
   if(!mesh.userData.filterShell)continue
   const line=mesh.children.find(child=>child.isLineSegments2)
   shells.push({mesh,line,shell:mesh.geometry.clone(),outline:line.geometry.clone()})
  }
  oldCut={mask:from,start:now-elapsed,shells}
 }
 function paint(now,render){
  if(!oldCut)return false
  const t=Math.min(1,(now-oldCut.start)/duration)
  if(t>=1){clear();return false}
  const restore=[]
  for(const {mesh,line,shell,outline} of oldCut.shells){
   const face=mesh.geometry,ink=line.geometry
   restore.push(()=>{mesh.geometry=face;line.geometry=ink})
   mesh.geometry=shell
   line.geometry=outline
  }
  for(const mesh of parts){
   const {facadeSide,eligible}=mesh.userData
   if(!facadeSide)continue
   const visible=mesh.visible
   restore.push(()=>{mesh.visible=visible})
   mesh.visible=eligible&&!(oldCut.mask&facadeSide)
  }
  try{
   render()
   if(overlay.width!==canvas.width)overlay.width=canvas.width
   if(overlay.height!==canvas.height)overlay.height=canvas.height
   ctx.drawImage(canvas,0,0)
   overlay.style.opacity=1-t*t*(3-2*t)
   if(!overlay.isConnected)canvas.after(overlay)
  }finally{for(const reset of restore)reset()}
  return true
 }
 return {change,paint,clear}
}

// Cross sections where the unified shell meets a removable facade. Each
// corner is exposed only when exactly one of its two returns is removed.
export function wallEnds(){
 const positions=[],cuts=[]
 function end(sides,x,z,u,w,low=0,high=2.43){
  positions.push(x,low,z,u,low,w,u,high,w, x,low,z,u,high,w,x,high,z)
  cuts.push(sides,sides)
 }
 for(const [side,x,u] of [[left,-.25,0],[right,10.19,10.44]]){
  end(side|gallery,x,0,u,0)
  end(side|balcony,u,-9.36,x,-9.36)
 }
 end(left,0,-4.41,0,-4.31)
 end(balcony,5.25,-7.9645,4.9,-8.02012)
 end(gallery,2.73,0,2.86,0,2.04)
 end(gallery,4.85,0,5.15,0)
 end(gallery,6.13694,0,6.23253,0)
 end(gallery,7.5,0,7.6,0,0,.932)
 end(gallery,7.5,0,7.77752,0,.932)
 return {positions,cuts}
}
