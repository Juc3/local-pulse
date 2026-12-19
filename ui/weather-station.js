;(()=>{
 const view=$('weather'), opener=$('forecastBtn')
 if(!fullAppPreview||previewQuery.has('weatherPreview')||!view.classList.contains('radar-first'))return
 const openWeather=opener.onclick, stage=view.querySelector('.rf-stage')
 const title=$('weatherTitle'), modes=view.querySelector('.rf-segments'), location=view.querySelector('.rf-location')
 const oldArea=view.querySelector('.rf-area')
 if(!stage||!title||!modes||!location||!oldArea)return
 view.classList.add('weather-station')
 title.textContent='Weather Station'
 opener.setAttribute('aria-label','Open Weather Station')
 const unitTemp=f=>Number.isFinite(f)?temp(f).replace(/[FC]$/,''):'—'
 const cardinal=['N','NE','E','SE','S','SW','W','NW']
 const symbols={
  clear:'<circle cx="24" cy="24" r="8"/><path d="M24 5v6m0 26v6M5 24h6m26 0h6M10 10l4 4m20 20 4 4m0-28-4 4M14 34l-4 4"/>',
  night:'<path d="M35 28A15 15 0 0 1 20 9a15 15 0 1 0 15 19Z"/>',
  cloud:'<path class="ws-cloud-shape" d="M13 32a8 8 0 1 1 2-16 11 11 0 0 1 21 3 7 7 0 1 1 0 13Z"/>',
  rain:'<path class="ws-drop" d="m16 36-3 7m12-7-3 7m12-7-3 7"/>',
  snow:'<path class="ws-drop" d="M15 39h.1m9 3h.1m9-3h.1"/>',
  storm:'<path class="ws-drop" d="m26 32-6 7h6l-4 6"/>',
  fog:'<path class="ws-drop" d="M13 38h21m-17 5h12"/>'
 }
 function condition(code,isDay=true){
  if(code===0)return [isDay?'clear':'night','Clear']
  if(!Number.isFinite(code))return ['cloud','Conditions unavailable']
  if(code<=2)return ['cloud','Partly cloudy']
  if(code===3)return ['cloud','Cloudy']
  if(code<=48)return ['fog','Fog']
  if(code>=95)return ['storm','Thunderstorms']
  if(code>=71&&code<=77||code===85||code===86)return ['snow','Snow']
  if(code<=57)return ['rain','Drizzle']
  return ['rain',code===61?'Light rain':'Rain or showers']
 }
 function paintIcon(target,key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [k,v] of Object.entries({viewBox:'0 0 48 48',fill:'none',stroke:'currentColor','stroke-width':'2.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v)
  svg.innerHTML=['rain','snow','storm','fog'].includes(key)?symbols.cloud+symbols[key]:symbols[key]
  target.replaceChildren(svg)
 }
 const mk=(tag,text='',cls='')=>node(tag,text,cls)
 const dashboard=mk('section','','ws-dashboard');dashboard.setAttribute('aria-label','Weather station readings')
 const hero=mk('section','','ws-hero'), temperature=mk('strong','—','ws-temperature'), description=mk('p','Loading conditions…','ws-description'), range=mk('p','','ws-high-low'), art=mk('div','','ws-hero-icon'), heroMain=mk('div','','ws-hero-main'), reading=mk('div')
 reading.append(temperature,description,range);heroMain.append(reading,art);hero.append(location,heroMain)
 const metrics=mk('div','','ws-metrics')
 function tile(label,symbol){
  const card=mk('section','','ws-tile'), heading=mk('h2',''), mark=mk('span',symbol,'ws-metric-symbol')
  mark.setAttribute('aria-hidden','true');heading.append(mark,document.createTextNode(label));card.append(heading);metrics.append(card);return card
 }
 const wind=tile('Wind','⌁'), compass=mk('div','','ws-compass'), needle=mk('span','','ws-needle'), vector=mk('b','—'), speed=mk('span','—')
 needle.setAttribute('aria-hidden','true');needle.hidden=true;compass.append(needle,vector,speed);wind.append(compass)
 const humidity=mk('strong','—','ws-value ws-water'), meter=mk('div','','ws-meter'), meterFill=mk('span')
 meter.setAttribute('aria-hidden','true');meter.append(meterFill);tile('Humidity','◈').append(humidity,meter)
 const rain=mk('strong','—','ws-value ws-water'), feels=mk('strong','—','ws-value ws-warm')
 tile('Rain today','☂').append(rain,mk('small','Forecast total'))
 tile('Feels like','♨').append(feels)
 const hourly=mk('ul','','ws-hours');hourly.tabIndex=0;hourly.setAttribute('aria-label','Hourly forecast, scroll for later hours')
 const status=mk('p','','ws-status');status.setAttribute('role','status')
 const footer=mk('div','','ws-footer'), refresh=mk('button','Refresh weather','rf-btn');refresh.type='button';refresh.onclick=()=>load(true)
 footer.append(status,refresh);dashboard.append(hero,metrics,hourly,footer)
 oldArea.hidden=true
 view.querySelector('#radarNotice').before(dashboard)
 const radarHeading=mk('div','','ws-radar-heading');radarHeading.append(mk('h2','Radar'),modes);view.querySelector('#radarNotice').before(radarHeading)
 let request=0,lastCurrent=null
 const directFields={
  timezone:'auto',forecast_days:'7',temperature_unit:'fahrenheit',wind_speed_unit:'mph',precipitation_unit:'inch',
  current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,is_day',
  hourly:'temperature_2m,weather_code,precipitation_probability,is_day',
  daily:'temperature_2m_max,temperature_2m_min,sunrise,sunset,rain_sum,showers_sum,weather_code,precipitation_probability_max'
 }
 async function requestJson(url,limit){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),limit)
  try{
   const response=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal})
   if(!response.ok)throw Error('Weather source unavailable')
   const data=await response.json()
   if(!Number.isFinite(data.current?.temperature_2m)||!data.daily?.time?.length)throw Error('Incomplete forecast')
   return data
  }finally{clearTimeout(timeout)}
 }
 async function stationForecast(){
  const values={lat:prefs.lat,lon:prefs.lon,radius:prefs.radius}
  try{
   return {data:await requestJson('/api/atmosphere?'+new URLSearchParams(values),5000),direct:false}
  }catch{
   // Same forecast provider; round the fallback location to roughly a kilometer.
   const q=new URLSearchParams({...directFields,latitude:prefs.lat.toFixed(2),longitude:prefs.lon.toFixed(2)})
   return {data:await requestJson('https://api.open-meteo.com/v1/forecast?'+q,7000),direct:true}
  }
 }
 function drawWeek(d){
  const list=$('week'), summary=$('outlook')
  list.replaceChildren()
  const dates=(d.time||[]).slice(0,7)
  for(const [i,date] of dates.entries()){
   const reading=mk('div','','line day'), chance=d.precipitation_probability_max?.[i]
   const dayLabel=new Date(date+'T12:00:00').toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})
   const [,label]=condition(d.weather_code?.[i])
   reading.append(mk('b',dayLabel),mk('span',label+(Number.isFinite(chance)?' · '+chance+'%':'')),mk('strong',unitTemp(d.temperature_2m_max?.[i])+' / '+unitTemp(d.temperature_2m_min?.[i])))
   list.append(reading)
  }
  summary.textContent=dates.length?'Seven-day forecast · Open-Meteo':'Weekly forecast unavailable'
 }
 const updatedLabel=t=>String(t||'').replace('T',' ')

 function showCurrent(w){
  const [icon,label]=condition(w?.weather_code,w?.is_day!==0)
  const headerTemp=$('temperature').textContent.trim()
  const shared=Number.isFinite(currentF)&&/\d/.test(headerTemp)
  temperature.textContent=shared?headerTemp.replace(/[FC]$/,''):unitTemp(w?.temperature_2m)
  description.textContent=shared?$('weatherCondition').textContent:label
  paintIcon(art,icon)
 }
 function draw(data,direct){
  const w=data.current||{},d=data.daily||{},h=data.hourly||{}
  lastCurrent=w
  showCurrent(w)
  range.textContent='H: '+unitTemp(d.temperature_2m_max?.[0])+'   L: '+unitTemp(d.temperature_2m_min?.[0])
  const direction=Number.isFinite(w.wind_direction_10m)?((w.wind_direction_10m%360)+360)%360:null
  needle.hidden=direction===null;needle.style.setProperty('--ws-wind-angle',(direction??0)+'deg')
  vector.textContent=direction===null?'—':cardinal[Math.round(direction/45)%8]
  speed.textContent=Number.isFinite(w.wind_speed_10m)?Math.round(w.wind_speed_10m)+' mph':'—'
  const humidityValue=w.relative_humidity_2m
  humidity.textContent=Number.isFinite(humidityValue)?Math.round(humidityValue)+'%':'—'
  meterFill.style.width=Math.max(0,Math.min(100,Number.isFinite(humidityValue)?humidityValue:0))+'%'
  const total=[d.rain_sum?.[0],d.showers_sum?.[0]]
  rain.textContent=total.every(Number.isFinite)?total.reduce((a,b)=>a+b,0).toFixed(2)+'″':'—'
  feels.textContent=unitTemp(w.apparent_temperature)
  hourly.replaceChildren()
  const start=w.time?.slice(0,13)+':00', first=(h.time||[]).findIndex(t=>t>=start)
  if(first>=0)for(let i=first;i<Math.min(first+12,h.time.length);i++){
   const time=h.time[i], hr=Number(time.slice(11,13)), [kind,detail]=condition(h.weather_code?.[i],h.is_day?.[i]!==0)
   const row=mk('li'), clock=mk('time',i===first?'Now':(hr%12||12)+(hr<12?' AM':' PM')), icon=mk('span'), deg=mk('b',unitTemp(h.temperature_2m?.[i]))
   clock.dateTime=time;icon.setAttribute('role','img');icon.setAttribute('aria-label',detail);paintIcon(icon,kind);row.append(clock,icon,deg);hourly.append(row)
  }
  hourly.hidden=!hourly.children.length
  drawWeek(d)
  status.textContent='Open-Meteo '+(direct?'(direct) ':'')+'· '+updatedLabel(w.time)+' local'
 }
 async function load(keep=false){
  const seq=++request
  if(!keep){
   lastCurrent=null;showCurrent(null);range.textContent='';hourly.hidden=true;hourly.replaceChildren();$('outlook').textContent='Loading forecast…'
   for(const metric of [vector,speed,humidity,rain,feels])metric.textContent='—'
   needle.hidden=true;meterFill.style.width='0%'
  }
  refresh.disabled=true;status.textContent='Updating weather…'
  try{
   const {data,direct}=await stationForecast()
   if(seq!==request||!view.open)return
   if(!Number.isFinite(data.current?.temperature_2m))throw Error('Unavailable')
   draw(data,direct)
  }catch{
   if(seq===request&&view.open){
    status.textContent=lastCurrent?'Could not refresh. Showing readings from '+updatedLabel(lastCurrent.time)+' local.':'Weather readings couldn’t load. Try Refresh weather.'
    if(!lastCurrent)$('outlook').textContent='Weekly forecast unavailable'
   }
  }finally{if(seq===request)refresh.disabled=false}
 }
 document.addEventListener('pulse:local-weather',()=>{if(view.open)showCurrent(lastCurrent)})
 for(const id of ['tempUnit'])$(id).addEventListener('change',()=>{if(view.open)load(true)})
 opener.onclick=()=>{if(view.open)return;try{openWeather()}finally{if(view.open)load()}}
 view.addEventListener('close',()=>{request++})
})()
