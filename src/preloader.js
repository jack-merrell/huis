// The response stream contains decoded bytes even when HTTP uses gzip or Brotli.
// Weight the remaining stages by work, never by a timer.
const status=document.getElementById('loadPercent')
const arc=document.getElementById('loadArc')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
export function progress(percent){
 const n=Math.floor(percent)
 status.textContent=n+'%'
 arc.style.strokeDashoffset=100-n
}

export async function fetchModel(){
 const response=await fetch('./model.json?format=3')
 if(!response.ok)throw Error('Apartment HTTP '+response.status)
 const reader=response.body.getReader()
 const decoder=new TextDecoder()
 let bytes=0,json=''
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  bytes+=value.length
  json+=decoder.decode(value,{stream:true})
  progress(Math.min(70,70*bytes/__MODEL_BYTES__))
 }
 progress(70)
 await paint()
 return JSON.parse(json+decoder.decode())
}

export function failed(error){
 console.error(error)
 document.body.classList.add('loadFailed')
 status.textContent='Error'
 const retry=document.getElementById('retry')
 retry.hidden=false
 retry.onclick=()=>location.reload()
}

export async function reveal(){
 progress(100)
 const needle=document.getElementById('searchNeedle')
 if(!reduced.matches){
  const angle=getComputedStyle(needle).transform
  needle.style.animation='none'
  await needle.animate([{transform:angle},{transform:'rotate(0deg)'}],
   {duration:380,easing:'ease-out'}).finished
 }
 document.body.classList.remove('loading')
}
