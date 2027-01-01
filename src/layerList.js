import {designs,designLayers} from './viewState.js'
import {itemHidden} from './layerItems.js'
import * as T from 'three'
const $=id=>document.getElementById(id)

export function setupLayerList(redraw){
 const hidden=new Set(),groups=[],expanded=new Set()
 const overlay=new T.Scene()
 const tint=new T.MeshBasicMaterial({color:0x369cde,transparent:true,opacity:.32,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,depthWrite:false,side:T.DoubleSide})
 let selection
 function select(row){
  selection?.button.setAttribute('aria-pressed','false')
  selection=row
  overlay.clear()
  if(row){
   row.button.setAttribute('aria-pressed','true')
   for(const part of row.parts){
    const proxy=new T.Mesh(part.geometry,tint)
    proxy.matrixAutoUpdate=false
    proxy.matrix=part.matrixWorld
    overlay.add(proxy)
   }
  }
  redraw()
 }
 function highlight(renderer,camera){
  if(!selection||selection.options?.querySelector('[aria-pressed=true]')||document.body.classList.contains('clean')||!$('settings').open||!document.body.classList.contains('open'))return
  overlay.children.forEach((mesh,i)=>mesh.visible=selection.parts[i].visible)
  const clear=renderer.autoClear
  renderer.autoClear=false
  try{renderer.render(overlay,camera)}finally{renderer.autoClear=clear}
 }
 function addRow(parent,name,checkbox,parts){
  const el=document.createElement('div'),button=document.createElement('button')
  el.className='itemRow'
  button.textContent=name
  button.setAttribute('aria-pressed','false')
  button.title='Highlight '+name
  const row={name,button,checkbox,parts,el}
  button.onclick=()=>{select(selection===row?null:row);sync()}
  el.append(button,checkbox)
  parent.append(el)
  return row
 }
 function populate(parts){
  for(const section of document.querySelectorAll('.objectLayer')){
   const layer=section.dataset.layer, list=$(layer+'List')
   const members=parts.filter(p=>p.userData.layer===layer)
   const names=[...new Set(members.map(p=>p.userData.item))].sort((a,b)=>a.localeCompare(b))
   const rows=names.map(name=>{
    const box=document.createElement('input')
    box.type='checkbox'
    box.autocomplete='off'
    box.setAttribute('aria-label','Show '+name)
    box.oninput=()=>{if(box.checked)hidden.delete(name);else hidden.add(name)}
    return addRow(list,name,box,members.filter(p=>p.userData.item===name))
   })
   groups.push({section,rows,layer})
  }
  const rows=[]
  for(const label of document.querySelectorAll('#designList>label')){
   const box=label.querySelector('input'),options=label.nextElementSibling
   const layers=designLayers(designs[options.querySelector('.designModes').dataset.design])
   const name=label.textContent
   box.setAttribute('aria-label','Show '+name)
   const row=addRow($('designList'),name,box,parts.filter(p=>layers.includes(p.userData.layer)))
   label.replaceWith(row.el)
   row.options=options
   rows.push(row)
  }
  groups.push({section:$('designs'),rows})
  sync()
 }
 function sync(){
  const query=$('findItem').value.trim().toLowerCase()
  $('structure').hidden=!!query
  let matches=0
  for(const {section,rows,layer} of groups){
   let count=0,on=0
   for(const row of rows){
    row.el.hidden=!row.name.toLowerCase().includes(query)
    if(row.options)row.options.hidden=row.el.hidden||!row.checkbox.checked||selection!==row
    if(!row.el.hidden)count++
    if(layer){
     row.checkbox.checked=!hidden.has(row.name)
     row.button.disabled=!$(layer).checked||itemHidden(hidden,row.name)
    }
    if(row.checkbox.checked)on++
   }
   section.hidden=!count
   matches+=count
   section.querySelector('small').textContent=on===rows.length?String(on).padStart(2,'0'):on+'/'+rows.length
  }
  $('noItems').hidden=!query||!!matches
  for(const button of $('settings').querySelectorAll('.branch')){
   const list=$(button.getAttribute('aria-controls'))
   const open=!!query||expanded.has(list)
   button.setAttribute('aria-expanded',String(open))
   list.hidden=!open
  }
  if(selection&&(selection.el.hidden||selection.button.disabled||selection.el.parentElement.hidden))select(null)
 }
 for(const button of $('settings').querySelectorAll('.branch')){
  button.onclick=()=>{
   const list=$(button.getAttribute('aria-controls'))
   if(list.hidden)expanded.add(list)
   else expanded.delete(list)
   $('findItem').value=''
   sync()
  }
 }
 $('findItem').oninput=sync
 $('settings').addEventListener('toggle',()=>{if($('settings').open)sync();else select(null)})
 function restore(items=[]){
  select(null)
  hidden.clear()
  for(const name of items)hidden.add(name)
  $('findItem').value=''
  sync()
 }
 return {hidden,populate,restore,sync,highlight}
}
