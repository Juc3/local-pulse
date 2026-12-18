;(()=>{
 if(new URLSearchParams(location.search).get('weatherPreview')!=='atmosphere')return
 const dialog=$('weather'), btn=$('forecastBtn'), openWeather=btn.onclick
 dialog.classList.add('atmosphere-preview')
 if(prefs.motion)dialog.classList.add('atmo-no-motion')
 dialog.setAttribute('aria-label','Local Pulse Weather')
 const brand=dialog.querySelector('h1')
 brand.textContent='Local Pulse'
 brand.prepend(node('span','ⅎ','atmo-brand-mark'))
 const close=dialog.querySelector('.done')
 close.setAttribute('aria-label','Close weather');close.textContent='×';close.classList.add('atmo-close')
 const sample=new URLSearchParams(location.search).get('weatherSample')==='rain'
 btn.setAttribute('aria-label','Open the Atmosphere weather preview')
 const hero=node('section','','atmo-hero'), over=node('div','PREVIEW 01 · ATMOSPHERE','atmo-kicker')
 const name=node('h2','','atmo-city'), icon=node('span','','atmo-icon'), value=node('div','','atmo-temperature')
 const cond=node('p','','atmo-condition'), hiLo=node('p','','atmo-range'), row=node('div','','atmo-actions')
 const current=node('button','Radar','atmo-jump'), alertsLink=node('button','Weather alerts','atmo-jump')
 icon.setAttribute('aria-hidden','true')
 current.type=alertsLink.type='button'
 current.onclick=()=>$('radar').scrollIntoView({block:'start'})
 alertsLink.onclick=()=>{dialog.close();$('alertBtn').click()}
 row.append(current,alertsLink)
 function weatherGlyph(target,glyph){
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg')
  for(const [k,v] of Object.entries({viewBox:'0 0 72 64',fill:'none','stroke-width':'3.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v)
  function path(d,color){const el=document.createElementNS(ns,'path');el.setAttribute('d',d);el.setAttribute('stroke',color);svg.append(el)}
  if(glyph==='☀')path('M46 29a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M36 9v6m0 28v6M16 29h6m28 0h6M22 15l4 4m20 20 4 4m0-28-4 4M26 39l-4 4','#c9ecff')
  else if(glyph==='☾')path('M45 10a20 20 0 1 0 11 31 18 18 0 0 1-11-31z','#c9ecff')
  else{
   path('M20 41a12 12 0 0 1-1-24h4a15 15 0 0 1 28 0 12 12 0 1 1 3 24H20z','#d7ecfa')
   if(['🌧','⛈'].includes(glyph))path('m27 47-5 9m17-9-5 9m17-9-5 9','#54d6fc')
   if(glyph==='❄')path('M23 47v10m-4-5h8m10-5v10m-4-5h8m10-5v10m-4-5h8','#bce6ff')
  }
  target.replaceChildren(svg)
 }
 const shortTemp=f=>temp(f).replace(/[FC]$/,'')
 const displayIcon=(glyph,isDay)=>glyph==='☀'&&!isDay?'☾':glyph
 hero.append(name,icon,value,cond,hiLo)
 const detail=node('section','','atmo-details'), hoursPanel=node('div','','atmo-glass-hours'), header=node('div','','atmo-hour-heading')
 const heading=node('h2','Hourly'), hourly=node('ul','','atmo-hourly'), right=node('button','More hours','atmo-jump atmo-next')
 right.type='button';right.setAttribute('aria-label','Show later hours')
 hourly.tabIndex=0;hourly.setAttribute('aria-label','Hourly forecast, scroll for later hours')
 right.onclick=()=>hourly.scrollBy({left:Math.min(hourly.clientWidth*.84,360),behavior:prefs.motion||matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 header.append(heading,right)
 const facts=node('dl','','atmo-facts'), status=node('p','','atmo-status'), refresh=node('button','Refresh weather','atmo-jump')
 status.setAttribute('role','status');refresh.type='button';refresh.onclick=()=>load(true)
 hoursPanel.append(header,hourly);detail.append(hoursPanel,facts,row,over,status,refresh)
 $('weatherCard').after(hero,detail)
 const radarEl=$('radar'), radarLayout=node('section','','atmo-radar-panel')
 const radarHead=node('div','','atmo-radar-head'), radarTitle=node('h2','Live radar','atmo-radar-heading')
 radarTitle.id='atmoRadarTitle';radarLayout.setAttribute('aria-labelledby',radarTitle.id)
 const layerToggle=node('button','Layers','atmo-jump atmo-layers-toggle'), layers=$('radarLayers')
 layerToggle.type='button';layerToggle.setAttribute('aria-controls',layers.id)
 function showLayers(show){layers.hidden=!show;layerToggle.setAttribute('aria-expanded',String(show))}
 layerToggle.onclick=()=>showLayers(layers.hidden);showLayers(false)
 const playRow=$('play').parentElement
 playRow.classList.add('atmo-playback')
 const range=$('frames'),frame=$('frameTime')
 const timeline=node('div','','atmo-timeline')
 const timeRow=node('div','','atmo-time-labels');timeRow.append(node('span','Radar time'),frame)
 timeline.append(timeRow,range);playRow.append(timeline)
 radarHead.append(radarTitle,layerToggle)
 radarEl.before(radarLayout);radarLayout.append(radarHead,$('radarNotice'),radarEl,playRow,layers,$('radarStatus'))
 for(const id of ['radarPrecip','radarRoads'])$(id).setAttribute('role','switch')
 const speed=$('radarSpeed'),original=speed.parentElement
 const speedRow=node('div','','atmo-speed-row'), speedLabel=node('span','Playback speed'), speedParts=node('div','','atmo-speed-options')
 speedParts.setAttribute('role','group');speedParts.setAttribute('aria-label','Playback speed')
 const choices=[...speed.options].map(o=>{
  const b=node('button',o.textContent,'atmo-segment');b.type='button'
  b.onclick=()=>{speed.value=o.value;speed.dispatchEvent(new Event('change',{bubbles:true}));syncSpeed()}
  speedParts.append(b);return [o.value,b]
 })
 function syncSpeed(){for(const [v,b] of choices)b.setAttribute('aria-pressed',String(speed.value===v))}
 syncSpeed();speed.addEventListener('change',syncSpeed)
 speedRow.append(speedLabel,speedParts);original.hidden=true;layers.append(speedRow)
 $('radarOpacity').parentElement.classList.add('atmo-opacity-row')
 const conditions=c=>{
  if(!Number.isFinite(c))return ['—','Not available','cloudy']
  if(c>=95)return ['⛈','Thunderstorms','rain']
  if((c>=71&&c<=77)||c===85||c===86)return ['❄','Snow','snow']
  if(c>=51)return ['🌧','Rain or showers','rain']
  if(c>=45)return ['≋','Fog','cloudy']
  if(c===0)return ['☀','Clear','clear']
  if(c<=2)return ['⛅','Partly cloudy','cloudy']
  return ['☁','Cloudy','cloudy']
 }
 const clock=t=>{
  const a=/T(\d{2}):(\d{2})/.exec(t||'')
  if(!a)return '—'
  const h=Number(a[1]);return (h%12||12)+':'+a[2]+(h<12?' AM':' PM')
 }
 function factsFor(entries){
  facts.replaceChildren(...entries.map(([label,reading])=>{
   const v=node('div','');const symbols={'Rain chance':'☂',Wind:'≋',Sunrise:'↗',Sunset:'↘'}
   const symbol=node('span',symbols[label]||'','atmo-fact-icon');symbol.setAttribute('aria-hidden','true')
   v.append(symbol,node('dt',label),node('dd',reading));return v
  }))
 }
 let request=0
 async function load(keep=false){
  const seq=++request
  name.textContent=sample?'Jonesboro, AR':(prefs.city&&prefs.state==='Arkansas'?prefs.city+', AR':$('locationName').textContent)
  if(!keep){hero.dataset.sky='cloudy';value.textContent='—';cond.textContent='Loading current conditions…';weatherGlyph(icon,'☁');hiLo.textContent='';hourly.replaceChildren();facts.replaceChildren();right.hidden=true}
  status.textContent='Updating weather…';refresh.disabled=true
  try{
   const d=sample?{
    current:{temperature_2m:54,weather_code:61,is_day:1,wind_speed_10m:8,time:'2026-12-18T10:00'},
    hourly:{time:Array.from({length:12},(_,i)=>'2026-12-18T'+(10+i)+':00'),temperature_2m:[54,55,56,57,58,57,56,55,54,54,53,52],weather_code:[61,61,61,61,61,61,3,3,3,3,3,3],precipitation_probability:[80,75,70,65,55,40,25,20,15,10,10,5]},
    daily:{temperature_2m_max:[58],temperature_2m_min:[50],sunrise:['2026-12-18T07:07'],sunset:['2026-12-18T17:10']}
   }:await api('atmosphere')
   if(seq!==request||!dialog.open)return
   const w=d.current,h=d.hourly,day=d.daily
   if(!Number.isFinite(w?.temperature_2m))throw Error('No temperature')
   const [glyph,label,sky]=conditions(w.weather_code)
   hero.dataset.sky=sky==='clear'&&!w.is_day?'night':sky
   weatherGlyph(icon,displayIcon(glyph,w.is_day));value.textContent=shortTemp(w.temperature_2m);cond.textContent=sample?'Light Rain':label
   value.setAttribute('aria-label',temp(w.temperature_2m))
   hiLo.textContent='H: '+shortTemp(day?.temperature_2m_max?.[0])+'   L: '+shortTemp(day?.temperature_2m_min?.[0])
   const start=h?.time?.findIndex(t=>t>=w.time?.slice(0,13)+':00')??-1
   hourly.replaceChildren()
   if(start>=0)h.time.slice(start,start+12).forEach((t,j)=>{
    const i=start+j, [g,l]=conditions(h.weather_code?.[i]), item=node('li','','atmo-hour')
    const prob=h.precipitation_probability?.[i], sym=node('span','','atmo-hour-icon');weatherGlyph(sym,displayIcon(g,Number(/T(\d{2})/.exec(t)?.[1])<18&&Number(/T(\d{2})/.exec(t)?.[1])>=6))
    sym.setAttribute('role','img');sym.setAttribute('aria-label',l)
    const tm=node('time',clock(t).replace(':00','')), deg=node('strong',shortTemp(h.temperature_2m?.[i]))
    tm.setAttribute('datetime',t);deg.setAttribute('aria-label',temp(h.temperature_2m?.[i]))
    if(Number.isFinite(prob))item.setAttribute('aria-label',prob+'% precipitation chance')
    item.append(tm,sym,deg)
    hourly.append(item)
   })
   right.hidden=hourly.children.length<2
   factsFor([['Rain chance',Number.isFinite(h?.precipitation_probability?.[start])?h.precipitation_probability[start]+'% this hour':'—'],['Wind',Number.isFinite(w.wind_speed_10m)?Math.round(w.wind_speed_10m)+' mph':'—'],['Sunrise',clock(day?.sunrise?.[0])],['Sunset',clock(day?.sunset?.[0])]])
   status.textContent=sample?'Sample forecast to match the mockup · not live.':(hourly.children.length?'':'Hourly forecast unavailable. ')+'Open-Meteo · '+clock(w.time)+' local'
  }catch{
   if(seq!==request||!dialog.open)return
   if(!keep)cond.textContent='Current conditions unavailable'
   status.textContent=keep?'Couldn’t refresh. The last loaded values are still shown.':'Couldn’t load this forecast. Try Refresh weather.'
  }finally{if(seq===request)refresh.disabled=false}
 }
 btn.onclick=()=>{if(dialog.open)return;openWeather();if(dialog.open){dialog.scrollTop=0;load()}}
 dialog.addEventListener('close',()=>{request++})
 if(has())btn.click()
 else{
  const observe=new MutationObserver(()=>{if(has()){observe.disconnect();btn.click()}})
  observe.observe($('locationName'),{childList:true,subtree:true})
 }
})()
