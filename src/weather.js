import {read,write} from './twin.js'

const fields='temperature_2m,weather_code,cloud_cover,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,relative_humidity_2m,visibility,snow_depth'
export const endpoint='https://api.open-meteo.com/v1/forecast?latitude=52.36&longitude=4.93&current='+fields+'&hourly='+fields+'&timeformat=unixtime&forecast_days=4'
const lifetime=30*60*1000
export function condition(code){
 if(code>=95)return 'Thunderstorm'
 if(code>=85||code>=71&&code<=77)return 'Snow'
 if(code>=80)return 'Showers'
 if(code>=61)return 'Rain'
 if(code>=51)return 'Drizzle'
 if(code>=45)return 'Fog'
 return ['Clear','Mostly clear','Partly cloudy','Overcast'][code]??'Cloudy'
}

// Unix hours avoid duplicated local times on the autumn clock change.
export function forecast(hourly,millis){
 const i=hourly?.time?.indexOf(Math.floor(millis/3600000)*3600)
 if(!(i>=0)||!Number.isFinite(hourly.temperature_2m?.[i])||!Number.isFinite(hourly.weather_code?.[i]))return null
 const sample={}
 for(const name of fields.split(','))sample[name]=hourly[name]?.[i]??0
 return sample
}

export function weatherFeed(redraw){
 let cache=read('meteo.v1',null),busy=false,error=false
 async function refresh(){
  if(busy||document.hidden)return
  const age=Date.now()-cache?.stamp
  if(age>=0&&age<lifetime)return
  busy=true
  try{
   const response=await fetch(endpoint,{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'})
   if(!response.ok)throw Error()
   const {current,hourly}=await response.json()
   if(!forecast(hourly,Date.now())||!forecast(hourly,Date.now()+48*3600000))throw Error()
   cache={stamp:Date.now(),current,hourly}
   write('meteo.v1',cache)
   error=false
  }catch{error=true}
  finally{busy=false;redraw()}
 }
 refresh()
 setInterval(refresh,60000)
 document.addEventListener('visibilitychange',refresh)
 return (mode,time)=>{
  const info=document.getElementById('weatherInfo'),line=document.getElementById('conditions')
  // The compass stays live when the scene uses manual daylight.
  const millis=mode==='off'?Date.now():time.toMillis()
  const sample=forecast(cache?.hourly,millis)
  const current=cache?.current
  if(sample&&mode!=='forecast'&&current&&Math.abs(millis/1000-current.time)<2700){
   for(const name of fields.split(',')){
    if(Number.isFinite(current[name]))sample[name]=current[name]
   }
   // Current precipitation is for the reported interval, usually 15 minutes.
   for(const name of ['rain','showers','snowfall']){
    if(current.interval>0&&Number.isFinite(current[name]))sample[name]*=3600/current.interval
   }
  }
  line.hidden=!sample
  if(sample){
   document.getElementById('temperature').textContent=Math.round(sample.temperature_2m)+'°C'
   document.getElementById('condition').textContent=condition(sample.weather_code)
  }
  if(mode==='off'){
   info.textContent='Manual daylight'
   return null
  }
  if(sample){
   info.textContent=(error?'Cached · ':'')+time.toFormat('ccc dd LLL · HH:mm')+' · '+sample.cloud_cover+'% cloud'
  }else info.textContent=error?'Weather unavailable · Retrying':'Loading weather…'
  return sample
 }
}
