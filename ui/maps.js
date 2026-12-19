let crashMap,layer,radar,animation,radarLayer,job=0,events=[],viewYear=false
// Retry a failed image once via our own origin, including on phones
// whose embedded browser blocks third-party images.
function imagery(template,provider,options){
 const tiles=L.tileLayer(template,options)
 tiles.on('tileerror',({tile,coords})=>{
  if(tile.dataset.retried){tiles.fire('missing');return}
  tile.dataset.retried='1'
  tile.src='/api/tiles/'+provider+'/'+coords.z+'/'+coords.x+'/'+coords.y+'.png'
 })
 return tiles
}
function base(id,zoom){
 const controls=id==='radar'?{touchZoom:true,dragging:true,zoomControl:false,minZoom:3,maxZoom:10}:{}
 let m=L.map(id,{scrollWheelZoom:false,...controls}).setView([prefs.lat,prefs.lon],zoom)
 const notice=$(id+'Notice');notice.hidden=true
 const streets=imagery('https://tile.openstreetmap.org/{z}/{x}/{y}.png','street',{maxZoom:18,className:'lp-basemap',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m)
 streets.on('missing',()=>{if(m.hasLayer(streets))notice.hidden=false})
 notice.onclick=()=>{notice.hidden=true;streets.redraw()}
 m.streetLayer=streets
 const resize=()=>m.invalidateSize({pan:false})
 const observer=new ResizeObserver(resize)
 observer.observe($(id))
 m.once('unload',()=>{observer.disconnect();notice.onclick=null})
 requestAnimationFrame(()=>{if(m.hasLayer(streets))resize()})
 m.locationDot=L.circleMarker(m.getCenter(),{color:'white',weight:2,radius:6,fillColor:'#126ee9',fillOpacity:1}).bindPopup('Selected location').addTo(m)
 return m
}
function resetMap(){
 job++;crashMap?.remove();crashMap=null;events=[];$('mapArea').hidden=true;put('showMap','Show crash maps')
}
function inside(p){
 let f=Math.PI/180,a=prefs.lat,b=prefs.lon
 return 7917.52*Math.asin(Math.sqrt(Math.sin((p.lat-a)*f/2)**2+Math.cos(a*f)*Math.cos(p.lat*f)*Math.sin((p.lon-b)*f/2)**2))<=prefs.radius
}
// Small on-device naive Bayes classifier. A score alone never creates a marker.
function classify(samples){
 const words=s=>[...new Set(s.toLowerCase().match(/[a-z]+/g)||[])]
 let frequency=samples.map(group=>{let m=new Map();for(let s of group)for(let w of words(s))m.set(w,(m.get(w)||0)+1);return m})
 return s=>words(s).reduce((n,w)=>n+Math.log((1+(frequency[0].get(w)||0))/(1+(frequency[1].get(w)||0))),0)
}
const score=classify([['two vehicle collision at intersection','driver killed in deadly crash on highway','pedestrian struck by car','wreck blocks traffic','fatal accident on road','truck crashes into motorcycle','police investigate crash'],['plane crash airport','stock market crash','police chase arrest drugs','road construction closure','lawsuit settlement years after crash','crash anniversary memorial','emergency drill training']])
function draw(msg=''){
 layer.clearLayers();$('places').replaceChildren()
 let since=new Date()
 if(viewYear)since.setMonth(0,1);else{let d=since.getDate();since.setDate(1);since.setMonth(since.getMonth()-3);since.setDate(Math.min(d,new Date(since.getFullYear(),since.getMonth()+1,0).getDate()))}
 since.setHours(0,0,0,0)
 let rows=events.filter(x=>new Date(x.date+'T12:00:00')>=since&&inside(x)).sort((a,b)=>b.date.localeCompare(a.date))
 for(let p of rows){
 let pt=[p.lat,p.lon],box=node('div',''),link=node('button','Read report here')
 link.type='button';link.onclick=()=>openStory({url:p.url,title:p.label,source:new URL(p.url).hostname,time:Date.parse(p.date+'T12:00:00'),publisher:publisherName(p.url)})
 let when=new Date(p.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
 let meta=(p.estimate?'Reported ':'')+when+' · '+new URL(p.url).hostname
 box.append(node('strong',p.label),node('p',meta),link)
 let dot=L.circleMarker(pt,{color:'#fff',weight:1.6,radius:7,fillColor:'#8626ea',fillOpacity:.94}).addTo(layer).bindPopup(box)
 let b=node('button',p.label);b.append(node('small',meta));b.onclick=()=>{crashMap.setView(pt,15);dot.openPopup();$('map').scrollIntoView({block:'center'})};$('places').append(b)
 }
 put('mapCount',rows.length+' mapped reports · '+prefs.radius+' mi · '+msg+' Limited coverage. Missing dots do not mean zero crashes.')
}
$('quarter').onclick=$('year').onclick=e=>{viewYear=e.target.id==='year';$('quarter').setAttribute('aria-pressed',!viewYear);$('year').setAttribute('aria-pressed',viewYear);draw('')}
const norm=s=>' '+s.toLowerCase().replace(/\b(north|south|east|west|n|e|s|w)\b/g,'').replace(/\b(street|avenue|boulevard|road|lane|drive|parkway|circle)\b/g,x=>({street:'st',avenue:'ave',boulevard:'blvd',road:'rd',lane:'ln',drive:'dr',parkway:'pkwy',circle:'cir'})[x]).replace(/[^a-z0-9]+/g,' ').trim()+' '
async function refreshPins(){
 let id=++job
 draw('Scanning archives…')
 let loc=await api('locations').catch(()=>({pins:[],cross:[]}))
 if(id!==job)return
 events=loc.pins;draw('Checking archives…')
 let d=await api('records',{city:areaName,state:areaState}).catch(()=>({reports:[],partial:true}))
 if(id!==job)return
 let remaining=5
 for(let report of d.reports){
 if(id!==job)return
 if(!/^https:\/\//.test(report.url)||events.some(x=>x.url===report.url)||score(report.title)<=0||!/(crash|collision|accident|struck|wreck)/i.test(report.title)||/plane|aircraft|train derailment|years? ago/i.test(report.title))continue
 let raw=report.title+' '+report.text
 const match=raw.match(/\b((?:[A-Z][\w.]* ){1,3}(?:Street|Avenue|Road|Boulevard|Lane|Drive|Parkway|St\.?|Rd\.?|Blvd\.?|Dr\.?|Ave\.?))\s+(?:and|at|&)\s+((?:[A-Z][\w.]* ){1,3}(?:Street|Avenue|Road|Boulevard|Lane|Drive|Parkway|St|Rd|Blvd|Dr|Ave))\b/)
 if(!match)continue
 let [,a,b]=match,point
 const candidates=loc.cross.filter(([x,y])=>(norm(x)===norm(a)&&norm(y)===norm(b))||(norm(y)===norm(a)&&norm(x)===norm(b)))
 if(candidates.length){let [x,y,lat,lon]=candidates[0];point={label:x+' & '+y,lat,lon}}
 else if(remaining>0&&areaName&&raw.toLowerCase().includes(areaName.toLowerCase())){
 remaining--;point=(await api('cross',{q:a+' & '+b+', '+areaName+', '+areaState+', USA'}).catch(()=>({}))).cross
 }
 if(id!==job)return
 if(point&&inside(point)&&!events.some(x=>Math.hypot(x.lat-point.lat,x.lon-point.lon)<.0006&&Math.abs(Date.parse(report.date)-Date.parse(x.date))<7*86400000))events.push({...point,date:report.date,url:report.url,estimate:true})
 }
 draw((d.partial?'Partial scan · ':'')+d.reports.length+' archive results checked.')
}
$('showMap').onclick=()=>{
 if(crashMap){resetMap();return}
 $('mapArea').hidden=false;put('showMap','Hide crash maps')
 crashMap=base('map',10)
 const range=L.circle([prefs.lat,prefs.lon],{radius:prefs.radius*1609.344,color:'#265fba',fillOpacity:.04,weight:1.5,dashArray:'5 6'}).addTo(crashMap)
 crashMap.fitBounds(range.getBounds());layer=L.layerGroup().addTo(crashMap)
 refreshPins()
}
function sky(c){return c===0?'Clear':c<=3?'Clouds':c<=48?'Fog':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':c<=86?'Snow': 'Storms'}
let radarJob=0,radarPlaying=false
function stopRadar(){clearTimeout(animation);animation=null;radarPlaying=false;put('play','Play')}
$('weather').onclose=()=>{stopRadar();radarJob++;radar?.remove();radar=null;radarLayer=null}
$('forecastBtn').onclick=()=>{
 if(!has())return toast('Choose a location first.')
 $('weather').showModal();$('weatherTitle').focus({preventScroll:true});$('week').replaceChildren();put('outlook','Loading forecast…');put('frameTime','');put('radarStatus','Fetching radar…')
 let m=radar=base('radar',8);installRadarZoom(m)
 if(!$('weather').classList.contains('weather-station'))api('week').then(({daily:d})=>{
 if(m!==radar)return
 let risks=d.time.map((day,i)=>({day:new Date(day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short'}),rain:d.precipitation_probability_max[i],wind:d.wind_speed_10m_max[i],sky:sky(d.weather_code[i]),hi:d.temperature_2m_max[i],lo:d.temperature_2m_min[i]}))
 let wet=[...risks].sort((a,b)=>b.rain-a.rain)[0]
 put('outlook',wet.rain>0?'Highest precipitation chance · '+wet.day+' ('+wet.rain+'%).':'No precipitation chance reported.')
 if(typeof LanguageModel!=='undefined'&&!prefs.noAI)brief(risks,m).catch(()=>{})
 for(let x of risks){let row=node('div','','line day');row.append(node('b',x.day),node('span',x.sky+' · '+(x.rain??'—')+'%'),node('strong',temp(x.hi)+' / '+temp(x.lo)));$('week').append(row)}
 }).catch(()=>{if(m===radar)put('outlook','Weekly forecast unavailable. Try again later.')})
 setupRadar(m)
}
function installRadarZoom(m){
 const map=m.getContainer(),tools=node('div','','radar-touch-tools'),zoomTools=node('div','','radar-zoom-tools')
 const out=node('button','−'),inside=node('button','+'),mode=node('button','Scroll page')
 const note=node('p','Drag to move, pinch or use + and − to zoom.','radar-gesture-note')
 tools.setAttribute('role','group');tools.setAttribute('aria-label','Radar map controls')
 for(const b of [out,inside,mode])b.type='button'
 out.setAttribute('aria-label','Zoom radar out')
 inside.setAttribute('aria-label','Zoom radar in')
 mode.setAttribute('aria-controls',map.id)
 zoomTools.append(out,inside);tools.append(zoomTools,mode);map.before(tools);tools.after(note)
 let interactive=true
 function sync(){
  const zoom=m.getZoom()
  out.disabled=zoom<=m.getMinZoom();inside.disabled=zoom>=m.getMaxZoom()
 }
 function interaction(on){
  interactive=on
  map.classList.toggle('radar-map-interactive',on)
  map.classList.toggle('radar-page-scroll',!on)
  for(const handler of [m.dragging,m.touchZoom,m.doubleClickZoom]){
   if(!handler)continue
   if(on)handler.enable();else handler.disable()
  }
  mode.textContent=on?'Scroll page':'Move map'
  mode.setAttribute('aria-pressed',String(!on))
  note.textContent=on?'Drag to move, pinch or use + and − to zoom.':'Scroll past the map. Tap Move map to use gestures again.'
 }
 function zoomBy(step){m.setZoom(Math.max(m.getMinZoom(),Math.min(m.getMaxZoom(),m.getZoom()+step)),{animate:false})}
 out.onclick=()=>zoomBy(-1);inside.onclick=()=>zoomBy(1);mode.onclick=()=>interaction(!interactive)
 m.on('zoomend zoomlevelschange',sync)
 m.once('unload',()=>{tools.remove();note.remove();map.classList.remove('radar-map-interactive','radar-page-scroll')})
 interaction(true);sync()
}
function setupRadar(m){
 const f=$('frames'),play=$('play'),precip=$('radarPrecip'),roads=$('radarRoads'),opacity=$('radarOpacity'),speed=$('radarSpeed')
 const mostRecent=Math.floor((Date.now()-10*60000)/300000)*300000
 const frames=Array.from({length:7},(_,i)=>mostRecent-(6-i)*300000)
 const timeLabel=ts=>new Date(ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
 const provider=ts=>'iem-'+new Date(ts).toISOString().slice(0,16).replace(/[^0-9]/g,'')
 const base='https://mesonet.agron.iastate.edu/c/tile.py/1.0.0/ridge::USCOMP-N0Q-'
 const cache=new Map()
 let visible=null,visibleIndex=-1,pending=null,cursor=6,unavailable=0
 function load(i){
  if(cache.has(i))return cache.get(i)
  const id=provider(frames[i])
  const lyr=imagery(base+id.slice(4)+'/{z}/{x}/{y}.png',id,{opacity:0,zIndex:5,maxNativeZoom:8,maxZoom:10,attribution:'Radar · Iowa State IEM'})
  const result={lyr}
  result.ready=new Promise(resolve=>{
   let ok=0,done=false,timer
   const finish=success=>{if(done)return;done=true;clearTimeout(timer);resolve(success)}
   lyr.on('tileload',()=>{ok++})
   lyr.once('load',()=>finish(ok>0))
   timer=setTimeout(()=>finish(ok>0),6500)
   lyr.addTo(m)
  })
  cache.set(i,result)
  return result
 }
 function clearMap(){
  for(const {lyr} of cache.values())if(m.hasLayer(lyr))m.removeLayer(lyr)
  cache.clear();visible=null;visibleIndex=-1;pending=null
 }
 function fallback(){
  if(visible||pending||!precip.checked)return
  const still=imagery('/api/tiles/iem/{z}/{x}/{y}.png','iem',{opacity:+opacity.value/100,zIndex:5,maxNativeZoom:8,maxZoom:10,attribution:'Radar · Iowa State IEM'})
  visible=still;radarLayer=still
  put('radarStatus','Archived frames unavailable. Trying the latest still image…')
  still.once('tileload',()=>{if(m===radar&&visible===still)put('radarStatus','Latest still image · Iowa State IEM. Animated frames unavailable.')})
  still.once('missing',()=>{if(m===radar&&visible===still)put('radarStatus','Radar unavailable for this view. Try again or check the weather service.')})
  still.addTo(m)
 }
 async function show(i){
  cursor=i
  const n=++radarJob
  if(!precip.checked)return false
  const next=load(i);pending=next
  if(!visible)put('radarStatus','Loading radar frame…')
  const ok=await next.ready
  if(n!==radarJob||m!==radar||!precip.checked)return false
  pending=null
  if(!ok){
   if(m.hasLayer(next.lyr))m.removeLayer(next.lyr)
   cache.delete(i);unavailable++
   put('radarStatus',visibleIndex>=0?'Keeping the last loaded frame · some times unavailable.':'Radar frame unavailable.')
   if(!radarPlaying)fallback()
   return false
  }
  unavailable=0
  if(visible&&visible!==next.lyr){
   visible.setOpacity(0)
   if(visibleIndex<0&&m.hasLayer(visible))m.removeLayer(visible)
  }
  visible=radarLayer=next.lyr;visibleIndex=i;visible.setOpacity(+opacity.value/100)
  f.value=i;f.setAttribute('aria-valuetext',timeLabel(frames[i]))
  put('frameTime',timeLabel(frames[i]))
  put('radarStatus','Observed radar · Iowa State IEM')
  return true
 }
 async function step(i){
  if(!radarPlaying||m!==radar)return
  if(unavailable>=frames.length){stopRadar();fallback();return}
  const ok=await show(i)
  if(!radarPlaying||m!==radar)return
  const next=(i+1)%frames.length
  load(next)
  animation=setTimeout(()=>step(next),ok?+speed.value:160)
 }
 f.max=frames.length-1;f.value=frames.length-1
 f.disabled=play.disabled=!precip.checked
 roads.onchange=()=>{
  if(roads.checked&&!m.hasLayer(m.streetLayer))m.streetLayer.addTo(m)
  else if(!roads.checked&&m.hasLayer(m.streetLayer)){m.removeLayer(m.streetLayer);$('radarNotice').hidden=true}
 }
 roads.onchange()
 precip.onchange=()=>{
  stopRadar();radarJob++;clearMap();if(radarLayer&&m.hasLayer(radarLayer))m.removeLayer(radarLayer);radarLayer=null
  f.disabled=play.disabled=!precip.checked
  if(precip.checked)show(+f.value)
  else{put('frameTime','');put('radarStatus','Precipitation is hidden.')}
 }
 opacity.oninput=()=>visible?.setOpacity(+opacity.value/100)
 f.oninput=()=>{stopRadar();show(+f.value)}
 play.onclick=()=>{
  if(radarPlaying){stopRadar();return}
  if(!precip.checked)return
  unavailable=0;radarPlaying=true;put('play','Pause')
  step((cursor+1)%frames.length)
 }
 if(precip.checked)show(frames.length-1)
 else put('radarStatus','Precipitation is hidden.')
}
async function brief(days,m){
 if(await LanguageModel.availability()!=='available')return
 let session=await LanguageModel.create()
 try{let t=await session.prompt('Write one concise sentence comparing only high temperatures in Fahrenheit and precipitation chances for this forecast. No advice. '+JSON.stringify(days));if(m===radar&&prefs.tempUnit!=='C')$('outlook').append(node('p','On-device summary · '+t))}finally{session.destroy()}
}
