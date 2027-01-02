import {parseView} from './viewLink.js'

export const origin='https://mijnhuis.vercel.app'
export function snapshot(value){
 if(typeof value!=='string')throw Error('Missing view')
 const split=value.lastIndexOf('/')
 const token=encodeURIComponent(value.slice(0,split))+'/'+value.slice(split+1)
 const {name}=parseView('#view/'+token)
 return {name,token}
}
export function sharePage(html,{name,token}){
 const title=(name+' · Mijn huis').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const page=origin+'/s?view='+token
 const image=origin+'/api/preview?preview='+token
 return html.replaceAll(origin+'/mijn-huis-45.png',image)
  .replaceAll(origin+'/"',page+'"')
  .replace('image/png','image/jpeg')
  .replace(/(<meta property="og:(?:title|image:alt)" content=")[^"]*"/g,(_,prefix)=>prefix+title+'"')
  .replace(/<title>.*?<\/title>/,()=>'<title>'+title+'</title>')
}
