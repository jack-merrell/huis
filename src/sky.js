import {Color, MathUtils} from 'three'

// Sun elevation, zenith, middle sky, horizon. Dawn and dusk meet at
// nautical twilight and again in full daylight, so noon never flips colours.
const night=[-12,0x10172b,0x202c46,0x374561]
const day=[18,0x98b9d1,0xc8dae3,0xf2eee3]
const high=[60,0x84acce,0xbdd7e8,0xe8eff0]
const dawn=[night,[-6,0x344566,0x737da0,0xd39897],
 [0,0x657da5,0xd2b5b9,0xffdbac],[6,0x89a6c1,0xe0d4cd,0xffe6bf],day,high]
const dusk=[night,[-6,0x282e54,0x69597c,0xc37270],
 [0,0x505886,0xc78786,0xffb273],[6,0x7f97ba,0xe6bcaa,0xffda99],day,high]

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
 const glow=.55*MathUtils.smoothstep(angle,-10,0)*(1-MathUtils.smoothstep(angle,0,18))
 const wash='radial-gradient(ellipse 75% 48% at '+(morning?'20%':'80%')+' 96%, rgba(255,221,159,'+(daylight?glow:glow*.1)+'), transparent)'
 const contrast=({r,g,b})=>.2126*r+.7152*g+.0722*b<.23?'#f5f4ed':'#152035'
 return {
  background:wash+', linear-gradient('+top+', '+mid+' 58%, '+base+')',
  compass:contrast(colors[0]),scale:contrast(colors[2])
 }
}
