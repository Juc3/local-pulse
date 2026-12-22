;(()=>{
 const view=$('weather'), opener=$('forecastBtn')
 const title=$('weatherTitle'),content=$('weatherContent'),place=$('weatherPlace')
 if(!view||!opener||!title||!content||!place)return
 view.classList.add('weather-station','forecast-details')
 opener.setAttribute('aria-label','Open Weather Station')
 const location=node('button','','ws-location');location.type='button';location.setAttribute('aria-label','Change weather location');location.append(place)
 location.onclick=()=>{view.close();setLocationPanel(true,true)}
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
 // Condition and local daylight are independent, so each weather effect has all four phases.
 function paintSky(w,d){
  const c=w?.weather_code
  const scenes={0:'clear',1:'partly',2:'partly',3:'cloud',45:'fog',48:'fog',51:'drizzle',53:'drizzle',55:'drizzle',56:'ice',57:'ice',61:'rain',63:'rain',65:'heavy-rain',66:'ice',67:'ice',71:'snow',73:'snow',75:'heavy-snow',77:'snow',80:'showers',81:'showers',82:'heavy-rain',85:'snow-showers',86:'heavy-snow',95:'storm',96:'hail',99:'hail'}
  if(!Object.hasOwn(scenes,c)){delete view.dataset.wsSky;delete view.dataset.wsPhase;return}
  const n=minutes(w.time)
  const i=d?.time?.indexOf(w.time?.slice(0,10))??-1
  const rise=minutes(d?.sunrise?.[i]),set=minutes(d?.sunset?.[i])
  let phase
  if(n===null)phase=w.is_day===0?'night':w.is_day===1?'morning':null
  else if(rise!==null&&set!==null&&rise<set)phase=n<rise-25||n>=set+35?'night':n>=set-65?'evening':n<720?'morning':'afternoon'
  else phase=w.is_day===0?'night':n>=1020?'evening':n>=720?'afternoon':'morning'
  view.dataset.wsSky=scenes[c]
  if(phase)view.dataset.wsPhase=phase;else delete view.dataset.wsPhase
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
 const section=(label,cls='')=>{
  const card=mk('section','','ws-detail '+cls),heading=mk('h2',label)
  card.setAttribute('aria-label',label);card.append(heading);return card
 }
 const hoursPanel=section('Hourly forecast','ws-hour-panel'), hourly=mk('ul','','ws-hours')
 const hourPreview=mk('p','','ws-hour-preview')
 hourPreview.setAttribute('role','status');hourPreview.hidden=true
 const hourHint='Tap an hour to preview its forecast.'
 hourly.tabIndex=0;hourly.setAttribute('aria-label','Hourly forecast, scroll for later hours')
 hoursPanel.append(hourly,hourPreview)
 const weekly=section('7-day forecast','ws-week-panel'), week=mk('ul','','ws-week'), outlook=mk('p','Loading forecast…','ws-subtitle')
 weekly.append(week,outlook)
 const daylight=section('Daylight','ws-daylight'), sunTimes=mk('div','','ws-sun-times'), sunTrack=mk('div','','ws-sun-track'), sunPoint=mk('i')
 sunTrack.setAttribute('aria-hidden','true');sunTrack.append(sunPoint);daylight.append(sunTimes,sunTrack)
 const more=section('More conditions','ws-more-panel'), moreGrid=mk('dl','','ws-more');more.append(moreGrid)
 const status=mk('p','','ws-status');status.setAttribute('role','status')
 const footer=mk('div','','ws-footer'), refresh=mk('button','Refresh weather','rf-btn');refresh.type='button';refresh.onclick=()=>load(true)
 footer.append(status,refresh);dashboard.append(hero,metrics,hoursPanel,footer)
 content.replaceChildren(dashboard,weekly,daylight,more)
 let request=0,lastCurrent=null,lastForecastOnly=false
 const directFields={
  timezone:'auto',forecast_days:'7',temperature_unit:'fahrenheit',wind_speed_unit:'mph',precipitation_unit:'inch',
  current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,is_day',
  hourly:'temperature_2m,weather_code,precipitation_probability,is_day,dew_point_2m,visibility,pressure_msl,wind_gusts_10m,uv_index,cloud_cover',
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
  const values={lat:prefs.lat,lon:prefs.lon,radius:prefs.radius,provider:'nws'}
  // Ask Open-Meteo directly from the browser, with the location rounded to roughly 1 km.
  const q=new URLSearchParams({...directFields,latitude:prefs.lat.toFixed(2),longitude:prefs.lon.toFixed(2)})
  try{
   return {data:await requestJson('https://api.open-meteo.com/v1/forecast?'+q,4500),direct:true}
  }catch{
   // Try the independent U.S. weather provider on the app server, then its Open-Meteo route.
   return {data:await requestJson('/api/atmosphere?'+new URLSearchParams(values),12500),direct:false}
  }
 }
 function drawWeek(d,provider,today,now){
  week.replaceChildren()
  const dates=(d.time||[]).slice(0,7), temps=dates.flatMap((_,i)=>[d.temperature_2m_min?.[i],d.temperature_2m_max?.[i]]).filter(Number.isFinite)
  const min=temps.length?Math.min(...temps):0,max=temps.length?Math.max(...temps):1,span=Math.max(max-min,1)
  const pct=n=>100*(n-min)/span
  for(const [i,date] of dates.entries()){
   const row=mk('li','','ws-week-row'),chance=d.precipitation_probability_max?.[i],low=d.temperature_2m_min?.[i],high=d.temperature_2m_max?.[i]
   const dayLabel=date===today?'Today':new Date(date+'T12:00:00').toLocaleDateString([],{weekday:'short'})
   const [kind,label]=condition(d.weather_code?.[i]),weatherIcon=mk('span','','ws-week-icon'),pop=mk('small',Number.isFinite(chance)&&chance>0?chance+'%':'','ws-pop')
   weatherIcon.setAttribute('aria-label',(d.weather_label?.[i]||label)+(Number.isFinite(chance)?', '+chance+'% chance of precipitation':''));weatherIcon.setAttribute('role','img')
   const graphic=mk('span');paintIcon(graphic,kind);weatherIcon.append(graphic,pop)
   const track=mk('span','','ws-range-track'),fill=mk('i')
   track.setAttribute('aria-hidden','true')
   if(Number.isFinite(low)&&Number.isFinite(high)&&high>=low){
    fill.style.left=pct(low)+'%';fill.style.width=Math.max(1,pct(high)-pct(low))+'%';track.append(fill)
    if(date===today&&Number.isFinite(now)&&now>=low&&now<=high){
     const pin=mk('b');pin.style.left=pct(now)+'%';track.append(pin)
    }
   }
   row.append(mk('strong',dayLabel),weatherIcon,mk('span',unitTemp(low),'ws-week-low'),track,mk('strong',unitTemp(high),'ws-week-high'));week.append(row)
  }
  outlook.textContent=dates.length?dates.length+' days · '+provider:'Weekly forecast unavailable'
 }
 const timeParts=v=>typeof v==='string'?v.match(/T(\d{2}):(\d{2})/):null
 function minutes(v){const m=timeParts(v);return m?+m[1]*60+ +m[2]:null}
 function timeLabel(v){const m=timeParts(v);return m?(+m[1]%12||12)+':'+m[2]+(+m[1]<12?' AM':' PM'):'—'}
 function drawDetails(data,first){
  const w=data.current||{},d=data.daily||{},h=data.hourly||{},today=w.time?.slice(0,10)
  const day=d.time?.indexOf(today)??-1
  const start=day>=0?d.sunrise?.[day]:null,end=day>=0?d.sunset?.[day]:null
  const s=minutes(start),e=minutes(end),n=minutes(w.time)
  daylight.hidden=!(s!==null&&e!==null&&e>s)
  sunTimes.replaceChildren()
  if(!daylight.hidden){
   for(const [title,value] of [['Sunrise',start],['Sunset',end]]){
    const col=mk('div');col.append(mk('small',title),mk('strong',timeLabel(value)));sunTimes.append(col)
   }
   sunPoint.hidden=n===null;sunPoint.style.left=(Math.max(0,Math.min(1,((n??s)-s)/(e-s)))*100)+'%'
   sunTrack.setAttribute('aria-label','Sunrise and sunset shown in local time')
  }
  const val=k=>first>=0?h[k]?.[first]:null
  const round=(x,unit)=>Number.isFinite(x)?Math.round(x)+unit:null
  const visible=val('visibility'),unit=data.hourly_units?.visibility
  const miles=Number.isFinite(visible)?unit==='m'?visible/1609.344:unit==='km'?visible/1.609344:unit==='ft'?visible/5280:unit==='mi'?visible:null:null
  const pressure=val('pressure_msl')
  const dew=val('dew_point_2m'),uv=val('uv_index'),gust=val('wind_gusts_10m')
  const metrics=[
   ['UV index',Number.isFinite(uv)?uv.toFixed(1):null,'Hourly forecast'],
   ['Visibility',miles!==null?(miles<1?miles.toFixed(1):miles.toFixed(0))+' mi':null,'Hourly forecast'],
   ['Pressure',Number.isFinite(pressure)?(pressure*.02953).toFixed(2)+' inHg':null,'Sea level'],
   ['Dew point',Number.isFinite(dew)?temp(dew):null,'Hourly forecast'],
   ['Wind gusts',round(gust,' mph'),'Hourly forecast'],
   ['Cloud cover',round(val('cloud_cover'),'%'),'Hourly forecast']
  ].filter(([,value])=>value!==null)
  moreGrid.replaceChildren()
  more.hidden=!metrics.length
  for(const [name,value,caption] of metrics){
   const tile=mk('div','','ws-more-tile'), details=mk('dd')
   details.append(mk('strong',value),mk('small',caption));tile.append(mk('dt',name),details);moreGrid.append(tile)
  }
 }
 const updatedLabel=t=>String(t||'').replace('T',' ')

 function showCurrent(w){
  const [icon,label]=condition(w?.weather_code,w?.is_day!==0)
  const headerTemp=$('temperature').textContent.trim()
  const shared=!lastForecastOnly&&Number.isFinite(currentF)&&/\d/.test(headerTemp)
  temperature.textContent=shared?headerTemp.replace(/[FC]$/,''):unitTemp(w?.temperature_2m)
  description.textContent=shared?$('weatherCondition').textContent:(w?.weather_label||label)
  paintIcon(art,icon)
 }
 function draw(data,direct){
  const w=data.current||{},d=data.daily||{},h=data.hourly||{}
  lastForecastOnly=!!data.forecastOnly;lastCurrent=w
  showCurrent(w);paintSky(w,d)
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
  const previousHour=hourly.querySelector('button[aria-pressed="true"]')?.dataset.hour
  const restoreFocus=hourly.contains(document.activeElement)?document.activeElement?.dataset.hour:null
  const scroll=hourly.scrollLeft
  hourly.replaceChildren()
  const start=w.time?.slice(0,13)+':00', first=(h.time||[]).findIndex(t=>t>=start)
  let previousButton,focusedButton
  function showHour(i,button){
   hourly.querySelector('button[aria-pressed="true"]')?.setAttribute('aria-pressed','false')
   button.setAttribute('aria-pressed','true')
   const at=h.time[i], [kind,detail]=condition(h.weather_code?.[i],h.is_day?.[i]!==0)
   const parts=[h.weather_label?.[i]||detail]
   const temperature=unitTemp(h.temperature_2m?.[i]),chance=h.precipitation_probability?.[i],gust=h.wind_gusts_10m?.[i],uv=h.uv_index?.[i]
   if(Number.isFinite(h.temperature_2m?.[i]))parts.push(temperature)
   if(Number.isFinite(chance))parts.push(Math.round(chance)+'% rain chance')
   if(Number.isFinite(gust))parts.push('gusts '+Math.round(gust)+' mph')
   if(Number.isFinite(uv))parts.push('UV '+uv.toFixed(1))
   const timeHeading=mk('strong','Forecast · '+timeLabel(at)+' local')
   hourPreview.replaceChildren(timeHeading,document.createTextNode(' · '+parts.join(' · ')))
  }
  if(first>=0)for(let i=first;i<Math.min(first+12,h.time.length);i++){
   const time=h.time[i], hr=Number(time.slice(11,13)), [kind,detail]=condition(h.weather_code?.[i],h.is_day?.[i]!==0)
   const row=mk('li'),button=mk('button','','ws-hour-choice'),clock=mk('time',i===first?(data.forecastOnly?'This hour':'Now'):(hr%12||12)+(hr<12?' AM':' PM')),icon=mk('span'),deg=mk('b',unitTemp(h.temperature_2m?.[i]))
   button.type='button';button.dataset.hour=time;button.setAttribute('aria-pressed','false')
   const chance=h.precipitation_probability?.[i]
   clock.dateTime=time;icon.setAttribute('role','img');icon.setAttribute('aria-label',h.weather_label?.[i]||detail);paintIcon(icon,kind)
   const rain=mk('small',Number.isFinite(chance)?chance+'%':'—','ws-hour-pop')
   if(Number.isFinite(chance))rain.setAttribute('aria-label',chance+' percent rain chance')
   button.append(clock,icon,deg,rain);row.append(button);hourly.append(row)
   button.onclick=()=>showHour(i,button)
   if(time===previousHour)previousButton=button
   if(time===restoreFocus)focusedButton=button
  }
  hourly.hidden=!hourly.children.length;hourPreview.hidden=hourly.hidden
  hourPreview.textContent=hourPreview.hidden?'':hourHint
  if(previousButton)previousButton.click()
  if(!hourly.hidden){hourly.scrollLeft=scroll;focusedButton?.focus({preventScroll:true})}
  const provider=data.provider||'Open-Meteo'
  drawWeek(d,provider,w.time?.slice(0,10),w.temperature_2m);drawDetails(data,first)
  status.textContent=provider+(data.forecastOnly?' · Hourly forecast':direct?' (direct)':'')+' · '+updatedLabel(w.time)+' local'
 }
 async function load(keep=false){
  const seq=++request
  if(!keep){
   lastForecastOnly=false;lastCurrent=null;showCurrent(null);paintSky(null);range.textContent='';hourly.hidden=true;hourly.replaceChildren();hourPreview.hidden=true;hourPreview.textContent='';outlook.textContent='Loading forecast…'
   for(const metric of [vector,speed,humidity,rain,feels])metric.textContent='—'
   needle.hidden=true;meterFill.style.width='0%';week.replaceChildren();daylight.hidden=more.hidden=true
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
    if(!lastCurrent)outlook.textContent='Weekly forecast unavailable'
   }
  }finally{if(seq===request)refresh.disabled=false}
 }
 document.addEventListener('pulse:local-weather',()=>{if(view.open)showCurrent(lastCurrent)})
 for(const id of ['tempUnit'])$(id).addEventListener('change',()=>{if(view.open)load(true)})
 if(typeof pinInsideMainPage==='function'&&fullAppPreview)pinInsideMainPage(view)
 opener.onclick=()=>{
  if(view.open)return
  if(!has()){setLocationPanel(true,true);return}
  view.showModal();title.focus({preventScroll:true});view.scrollTop=0;load()
 }
 view.addEventListener('close',()=>{request++})
})()
