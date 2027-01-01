// Volume axes: east on plan (+X), depth (-Z), height (+Y).
// Include both the front gallery (+1.70) and the loggia (-10.18).
export const front=1.76
export const side=192,levels=42,step=12/side,area=side*side
export const windows={day:[0,1440],morning:[0,720],afternoon:[720,1080],evening:[1080,1440]}
export function interval(start,end,minute){
 return Math.max(0,Math.min(end,minute+15)-Math.max(start,minute))
}
export function statistics(values,indices){
 let max=0,three=0
 for(const i of indices){
  max=Math.max(max,values[i])
  if(values[i]>=180)three++
 }
 return [max/60,indices.length?100*three/indices.length:0]
}
