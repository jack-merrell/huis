// Level two-point perspective. A shifted sensor changes the composition
// without tilting the camera, so upright edges stay parallel.
export function photoProjection(camera,width,height,lens,shift){
 camera.aspect=width/height
 camera.setFocalLength(lens)
 camera.setViewOffset(width,height,0,-height*shift/100,width,height)
}

export async function downloadPhoto(source,annotations){
 const canvas=document.createElement('canvas')
 canvas.width=source.width
 canvas.height=source.height
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0)
 const overlay=await annotations
 if(overlay)ctx.drawImage(overlay,0,0,canvas.width,canvas.height)
 canvas.toBlob(blob=>{
  if(!blob)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='huis-interior.png'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 })
}

// Fade a snapshot so occlusion, outlines, glazing and shadows all change
// together, without forcing normally opaque materials into the alpha pass.
export function fadeFurnishings(canvas,draw,change){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){change();return}
 const previous=canvas.parentElement.querySelector('.beforeFurniture')
 const before=document.createElement('canvas')
 before.className='beforeFurniture'
 before.width=canvas.width
 before.height=canvas.height
 const ctx=before.getContext('2d')
 draw()
 ctx.drawImage(canvas,0,0)
 if(previous){
  ctx.globalAlpha=Number(getComputedStyle(previous).opacity)
  ctx.drawImage(previous,0,0,before.width,before.height)
  previous.remove()
 }
 change()
 draw()
 canvas.after(before)
 const animation=before.animate([{opacity:1},{opacity:0}],{duration:720,easing:'ease-in-out',fill:'forwards'})
 animation.onfinish=()=>before.remove()
}
