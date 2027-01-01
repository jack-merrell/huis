import {footprints} from './rooms.js'

// Design cuts are calibrated against the whole flat, not the room bounds.
export const designs={
 focusBar:{room:'Living room',layer:'breakfastBar',extras:['barWine'],dims:'barDims',slice:'front',depth:43,target:[9.39,.72,-3.72],offset:[-3,2.7,-6],size:[2.5,2.3]},
 focusBooks:{room:'Living room',layer:'bookshelf',dims:'bookDims',slice:'left',depth:31,isolateTarget:[5.36,2.08,-6.19],target:[5.32,1.25,-6.19],offset:[6,2.4,2.1],size:[4.85,3.55]},
 focusWorktop:{room:'Kitchen',layer:'kitchenWorktop',dims:'worktopDims',slice:'left',depth:16,target:[7.79,.52,-1.82],offset:[6,3,-3],size:[2.45,1.95]},
 focusDesk:{room:'Master bedroom',layer:'bedroomDesk',extras:['deskAccessories','deskDrawers'],dims:'deskDims',slice:'rear',depth:77,target:[1.367,1.04,-8.93],offset:[-1.35,1.65,6],size:[3.9,3]},
 focusHall:{room:'Hall',layer:'hallCabinet',extras:['hallAccessories'],dims:'designDims',slice:'front',depth:59,target:[5.55,1.215,-2.8],offset:[3.7,1.1,-6],size:[2.3,3.5]}
}

export const isOrbit=mode=>mode==='iso'||mode==='perspective'

// Normal camera changes preserve room isolation. Design framing is temporary.
export function nextView(previous,mode,{room=previous.focus?'':previous.room,focus=null,presentation='focus',only=false}={}){
 if(isOrbit(mode)&&Object.hasOwn(designs,focus))return {mode,room:designs[focus].room,focus,presentation:['isolate','sheet'].includes(presentation)?presentation:'focus'}
 if(only&&isOrbit(mode))return {mode,room:'',focus:null,only:true}
 const isolated=mode!=='outside'&&mode!=='fps'&&footprints.has(room)
 return {mode,room:isolated?room:'',focus:null}
}

export function includesDesign(view,id){
 return view.focus?view.focus===id:!view.room||view.room===designs[id].room
}

export function designLayers(design){
 return [design.layer,...(design.extras??[])]
}
