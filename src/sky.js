import {CanvasTexture, Color, LinearFilter, MathUtils, SRGBColorSpace} from 'three'

// Sun elevation, zenith, middle sky, horizon. Dawn and dusk meet at
// nautical twilight and again in full daylight, so noon never flips colours.
// Scene inks, warm paper, clay upholstery and pale timber.
const night=[-12,0x1e202d,0x303241,0x484951]
const day=[18,0xb6b8bb,0xd7d6d0,0xede8de]
const high=[60,0xb4bdc4,0xd9dcd9,0xf1f0ea]
const dawn=[night,[-6,0x414454,0x686973,0x998e86],
 [0,0x787c88,0xb9b5b1,0xe3d6c3],[6,0x999da2,0xcec9bf,0xeee4d3],day,high]
const dusk=[night,[-6,0x353744,0x605c60,0x8e7c72],
 [0,0x636370,0xa29791,0xceb398],[6,0x918e90,0xc3b9ab,0xe4d1b4],day,high]

export function skyGradient({altitude,heading},daylight){
 const morning=heading<180
 const stops=morning?dawn:dusk
 const angle=MathUtils.clamp(altitude,night[0],high[0])
 const i=stops.findIndex(([a],index)=>index>0&&angle<=a)
 const a=stops[i-1], b=stops[i]
 const t=(angle-a[0])/(b[0]-a[0])
 const colors=[1,2,3].map(j=>{
  const color=new Color(a[j]).lerp(new Color(b[j]),t)
  // Keep the time of day visible at a lower exposure with only lamps on.
  if(!daylight)color.lerp(new Color(night[j]),.89)
  return color
 })
 const [top,mid,base]=colors.map(c=>'#'+c.getHexString())
 const glow=.14*MathUtils.smoothstep(angle,-10,0)*(1-MathUtils.smoothstep(angle,0,18))
 const contrast=({r,g,b})=>.2126*r+.7152*g+.0722*b<.23?'#f5f4ed':'#152035'
 return {
  stops:[top,mid,base], glow:daylight?glow:glow*.1, x:morning?.2:.8,
  compass:contrast(colors[0]),scale:contrast(colors[2])
 }
}

// Reuse one opaque sky texture across time changes and camera moves.
export function createSkyTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const ctx=canvas.getContext('2d',{alpha:false})
 const texture=new CanvasTexture(canvas)
 texture.colorSpace=SRGBColorSpace
 texture.generateMipmaps=false
 texture.minFilter=LinearFilter
 return ({stops,glow,x})=>{
  const sky=ctx.createLinearGradient(0,0,0,512)
  stops.forEach((color,i)=>sky.addColorStop([0,.58,1][i],color))
  ctx.fillStyle=sky
  ctx.fillRect(0,0,512,512)
  if(glow>0){
   ctx.save()
   ctx.translate(x*512,.96*512)
   ctx.scale(.75*512,.48*512)
   const wash=ctx.createRadialGradient(0,0,0,0,0,1)
   wash.addColorStop(0,'rgba(255,235,209,'+glow+')')
   wash.addColorStop(1,'rgba(255,235,209,0)')
   ctx.fillStyle=wash
   ctx.fillRect(-1,-1,2,2)
   ctx.restore()
  }
  texture.needsUpdate=true
  return texture
 }
}
