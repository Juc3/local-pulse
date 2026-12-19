const wsFields={
 timezone:'auto',forecast_days:'7',temperature_unit:'fahrenheit',wind_speed_unit:'mph',precipitation_unit:'inch',
 current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,is_day',
 hourly:'temperature_2m,weather_code,precipitation_probability,is_day,dew_point_2m,visibility,pressure_msl,wind_gusts_10m,uv_index,cloud_cover',
 daily:'temperature_2m_max,temperature_2m_min,sunrise,sunset,rain_sum,showers_sum,weather_code,precipitation_probability_max,wind_speed_10m_max'
}
const wsCode=text=>{
 const s=String(text||'').toLowerCase()
 if(/thunder/.test(s))return 95
 if(/sleet|freezing rain/.test(s))return 66
 if(/snow|flurr/.test(s))return 73
 if(/shower|rain/.test(s))return 63
 if(/drizzle/.test(s))return 53
 if(/fog|mist/.test(s))return 45
 if(/partly|mostly sunny|mostly clear/.test(s))return 2
 if(/cloud|overcast/.test(s))return 3
 if(/sunny|clear/.test(s))return 0
 return null
}
const wsDirections=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
const wsFinite=x=>Number.isFinite(x)?x:null
const wsMph=s=>{const m=String(s||'').match(/^(\d+) mph$/i);return m?+m[1]:null}
const wsF=p=>Number.isFinite(p?.temperature)?(p.temperatureUnit==='C'?p.temperature*1.8+32:p.temperature):null
function wsNwsPath(url,hourly){
 // Reuse only a documented NOAA grid forecast URL from the selected point.
 const safe=/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Z]{3}\/-?\d+,-?\d+\/forecast(?:\/hourly)?$/
 return typeof url==='string'&&safe.test(url)&&url.endsWith('/hourly')===hourly?url:null
}
export function normalizeNwsStation(point,hourly,weekly,at=Date.now()){
 const props=point?.properties||{}, periods=hourly?.properties?.periods, days=weekly?.properties?.periods
 if(!Array.isArray(periods)||!Array.isArray(days))throw Error('NWS forecast incomplete')
 if(typeof props.timeZone!=='string'||!props.timeZone)throw Error('NWS forecast timezone missing')
 let format
 try{format=new Intl.DateTimeFormat('en-CA',{timeZone:props.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}catch{throw Error('NWS forecast timezone missing')}
 const stampLocal=iso=>{
  const t=Date.parse(iso)
  if(!Number.isFinite(t))return ''
  const z=Object.fromEntries(format.formatToParts(t).map(p=>[p.type,p.value]))
  return z.year+'-'+z.month+'-'+z.day+'T'+z.hour+':'+z.minute
 }
 const hrs=periods.filter(p=>stampLocal(p.startTime)&&wsF(p)!==null&&Date.parse(p.endTime)>at).slice(0,48)
 const first=hrs[0]
 if(!first)throw Error('NWS forecast hours unavailable')
 const dateKey=stampLocal(first.startTime).slice(0,10), weeklyRows=new Map()
 for(const p of days){
  // NWS overnight forecast periods can begin after midnight but typically begin
  // in the evening; associate a post-midnight overnight low with the previous day.
  const stamp=stampLocal(p.startTime)
  if(!stamp||wsF(p)===null)continue
  const hour=+stamp.slice(11,13)
  const key=!p.isDaytime&&hour<6?stampLocal(new Date(Date.parse(p.startTime)-12*3600000).toISOString()).slice(0,10):stamp.slice(0,10)
  if(key<dateKey)continue
  const row=weeklyRows.get(key)||{}
  if(p.isDaytime)row.hi=wsF(p);else row.lo=wsF(p)
  if(p.isDaytime||row.code===undefined){row.code=wsCode(p.shortForecast);row.label=String(p.shortForecast||'')}
  const prob=wsFinite(p.probabilityOfPrecipitation?.value)
  if(prob!==null)row.prob=Math.max(row.prob??0,prob)
  const wind=wsMph(p.windSpeed)
  if(wind!==null)row.wind=Math.max(row.wind??0,wind)
  weeklyRows.set(key,row)
 }
 const dates=[...weeklyRows].sort(([a],[b])=>a.localeCompare(b)).slice(0,7)
 if(!dates.length)throw Error('NWS weekly forecast unavailable')
 const col=k=>dates.map(([,p])=>p[k]??null)
 const direction=wsDirections.indexOf(first.windDirection)
 return {provider:'National Weather Service',timezone:props.timeZone,forecastOnly:true,
  current:{time:stampLocal(first.startTime),temperature_2m:wsF(first),apparent_temperature:null,
   weather_code:wsCode(first.shortForecast),weather_label:first.shortForecast,
   wind_speed_10m:wsMph(first.windSpeed),wind_direction_10m:direction<0?null:direction*22.5,
   relative_humidity_2m:wsFinite(first.relativeHumidity?.value),is_day:first.isDaytime?1:0},
  hourly:{time:hrs.map(p=>stampLocal(p.startTime)),temperature_2m:hrs.map(wsF),
   weather_code:hrs.map(p=>wsCode(p.shortForecast)),weather_label:hrs.map(p=>p.shortForecast),
   precipitation_probability:hrs.map(p=>wsFinite(p.probabilityOfPrecipitation?.value)),is_day:hrs.map(p=>p.isDaytime?1:0)},
  daily:{time:dates.map(([d])=>d),temperature_2m_max:col('hi'),temperature_2m_min:col('lo'),
   weather_code:col('code'),weather_label:col('label'),precipitation_probability_max:col('prob'),wind_speed_10m_max:col('wind')}}
}
export async function weatherStationForecast(lat,lon,preferNws=false){
 const openMeteo=async()=>{
  const params=new URLSearchParams({...wsFields,latitude:lat,longitude:lon})
  return await cached('ws-om:'+lat+':'+lon,120000,async()=>{
   const d=await read('https://api.open-meteo.com/v1/forecast?'+params,3800)
   if(!Number.isFinite(d?.current?.temperature_2m)||!Array.isArray(d?.daily?.time)||!d.daily.time.length)throw Error('Incomplete Open-Meteo forecast')
   return {...d,provider:'Open-Meteo'}
  })
 }
 const weatherService=()=>cached('ws-nws:'+lat+':'+lon,120000,async()=>{
  const point=await cached('ws-nws-point:'+lat+':'+lon,1800000,()=>read('https://api.weather.gov/points/'+lat.toFixed(4)+','+lon.toFixed(4),3100))
  const hourly=wsNwsPath(point?.properties?.forecastHourly,true),weekly=wsNwsPath(point?.properties?.forecast,false)
  if(!hourly||!weekly)throw Error('NWS forecast grid unavailable')
  const [h,d]=await Promise.all([read(hourly,4150),read(weekly,4150)])
  return normalizeNwsStation(point,h,d)
 })
 const order=preferNws?[weatherService,openMeteo]:[openMeteo,weatherService]
 try{return await order[0]()}catch{return await order[1]()}
}
