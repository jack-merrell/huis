import {minutesAt} from './sketchTime.js'
import {createElement, Camera, Slice, Sun, Layers, Settings2} from 'lucide'

const $=id=>document.getElementById(id)
const icons={camera:Camera,section:Slice,illumination:Sun,settings:Layers,
 preferences:Settings2}

// Keep native details on desktop. On phones, the same summaries form an
// index, and the open summary doubles as the way back to the index.
export function setupGroups(narrow){
 for(const button of $('illumination').querySelectorAll('.branch')){
  const body=$(button.getAttribute('aria-controls'))
  button.onclick=()=>{
   body.hidden=!body.hidden
   button.setAttribute('aria-expanded',String(!body.hidden))
  }
 }
 const groups=$('groups')
 const panels=[...groups.children]
 let indexScroll=0
 let desktopOpen=panels.filter(p=>p.open)
 const closeGroup=()=>{
  const current=groups.querySelector('details[open]')
  if(!narrow.matches||!current)return false
  current.open=false
  groups.scrollTop=indexScroll
  current.querySelector('summary').focus({preventScroll:true})
  return true
 }
 for(const panel of panels){
  const summary=panel.querySelector('summary')
  const icon=createElement(icons[panel.id])
  icon.setAttribute('aria-hidden','true')
  summary.prepend(icon)
  summary.addEventListener('click',event=>{
   if(!narrow.matches||event.target.closest('button'))return
   event.preventDefault()
   if(panel.open){closeGroup();return}
   indexScroll=groups.scrollTop
   panel.open=true
   panel.querySelector(".groupBody").scrollTop=0
   groups.scrollTop=0
  })
 }
 function layout(){
  if(narrow.matches)desktopOpen=panels.filter(p=>p.open)
  for(const panel of panels)panel.open=!narrow.matches&&desktopOpen.includes(panel)
  groups.scrollTop=0
 }
 layout()
 narrow.addEventListener('change',layout)
 return closeGroup
}

// Some browsers move the thumb on touchstart, even on a vertical scroll.
// Hold that first value until the gesture resolves to a tap or a drag.
function guardScroll(slider){
 let touch=null
 slider.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&e.isPrimary)touch={x:e.clientX,y:e.clientY,start:slider.value}
 })
 slider.addEventListener('input',e=>{
  if(!touch)return
  touch.pending=slider.value
  slider.value=touch.start
  e.stopImmediatePropagation()
 },true)
 function commit(){
  const pending=touch?.pending
  touch=null
  if(pending===undefined)return
  slider.value=pending
  slider.dispatchEvent(new Event('input',{bubbles:true}))
  slider.dispatchEvent(new Event('change',{bubbles:true}))
 }
 slider.addEventListener('pointermove',e=>{
  if(!touch)return
  const dx=Math.abs(e.clientX-touch.x)
  if(dx>6&&dx>Math.abs(e.clientY-touch.y))commit()
 })
 slider.addEventListener('pointercancel',()=>touch=null)
 slider.addEventListener('pointerup',commit)
}

function stepButtons(slider,title,display=Number){
 guardScroll(slider)
 for(const direction of [-1,1]){
  const button=document.createElement('button')
  button.type='button'
  button.className='step'
  button.textContent=direction<0?'−':'+'
  button.setAttribute('aria-label',(direction<0?'Decrease ':'Increase ')+title)
  button.onclick=()=>{
   const before=slider.value
   // Skip adjacent logarithmic stops with the same displayed duration.
   let prior
   do{
    prior=slider.value
    if(direction<0)slider.stepDown()
    else slider.stepUp()
   }while(slider.value!==prior&&display(slider.value)===display(before))
   if(before===slider.value)return
   for(const type of ['input','change'])slider.dispatchEvent(new Event(type,{bubbles:true}))
  }
  slider.insertAdjacentElement(direction<0?'beforebegin':'afterend',button)
 }
}

export function setupRanges(){
 const rows=[...document.querySelectorAll('[data-range]')]
 for(const row of rows){
  const [id,name,min,max,step,value,unit]=row.dataset.range.split(' ')
  row.className='row'
  const title=name.replaceAll('_',' ')
  const attrs='min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"'
  row.innerHTML='<label for="'+id+'">'+title+'</label><input type="range" id="'+id+'" '+attrs+'><span><input aria-label="'+title+' in '+unit+'" type="number" inputmode="decimal" '+attrs+'>'+unit+'</span>'
  const slider=$(id),num=row.querySelector('input[type=number]')
  stepButtons(slider,title)
  num.onkeydown=e=>{if(e.key==='Enter')num.blur()}
  num.onfocus=()=>num.select()
  num.onchange=()=>{
   if(num.value!=='')slider.value=num.value
   num.value=slider.value
   slider.dispatchEvent(new Event('input',{bubbles:true}))
  }
 }
 stepButtons($('sketchTime'),'Time spent',minutesAt)
 stepButtons($('minutes'),'time of day')
 return rows
}
