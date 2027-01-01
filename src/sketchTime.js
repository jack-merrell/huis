export const timedStyle=style=>['water','pencil','crayon'].includes(style)

// Equal slider distances multiply elapsed time. Round to the displayed precision
// so two positions reading "10 min" always produce the same drawing.
export function minutesAt(position){
 const minutes=6000**(position/1000)
 return minutes<10?Math.round(minutes*10)/10:Math.round(minutes)
}

export function durationLabel(minutes){
 if(minutes<60)return minutes+' min'
 const rest=minutes%60
 return Math.floor(minutes/60)+' h'+(rest?' '+rest+' m':'')
}

// Detail removed at each milestone. Spend the last two decades refining ink.
const stages=[[1,100],[3,82],[10,54],[60,14],[600,5],[6000,0]]
export function simplification(minutes){
 for(let i=1;i<stages.length;i++){
  const [end,b]=stages[i]
  if(minutes>end)continue
  const [start,a]=stages[i-1]
  return a+(b-a)*Math.log(minutes/start)/Math.log(end/start)
 }
 return 0
}

export function abstractionLevel(style=document.getElementById('lightStyle').value){
 if(timedStyle(style))return simplification(minutesAt(document.getElementById('sketchTime').value))
 return Number(document.getElementById(style+'Abstraction')?.value??0)
}
