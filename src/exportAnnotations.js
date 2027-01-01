import font from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2?inline'

// Only drawing annotations belong in the image. Keep the SVG vector-based
// until it is painted into the photo or an individual export tile.
export async function annotationImage(width,height,labels,size){
 const dimensions=Array.from(document.querySelectorAll('#labels svg'),svg=>svg.innerHTML).join('')
 if(!dimensions&&!labels.length)return null
 const pencil=document.getElementById('lightStyle').value==='pencil'
 const paper=pencil?'#fafafa':document.getElementById('paper').value
 const ink=pencil?'#303030':document.getElementById('ink').value
 const rooms=labels.map(({text,x,y,halfWidth})=>{
  const h=size*1.15+2
  return `<g transform="translate(${x} ${y})">
   <rect x="${-halfWidth}" y="${-h/2}" width="${2*halfWidth}" height="${h}" fill="${paper}" opacity=".94"/>
   <text y="${size*.34}" text-anchor="middle" fill="currentColor" letter-spacing=".075em">${text}</text>
  </g>`
 }).join('')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
  color="${ink}" style="--paper:${paper};font:500 ${size}px Plex,monospace;letter-spacing:.025em">
  <style>@font-face{font-family:Plex;font-weight:500;src:url('${font}')}</style>
  ${dimensions}${rooms}</svg>`
 const image=new Image()
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 await image.decode()
 return image
}
