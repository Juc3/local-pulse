let crashMap,layer,job=0,events=[],viewYear=false,mapOpenId=0
let leafletScript,leafletStyles
function loadMapAsset(tag,attr,url){
 return new Promise((resolve,reject)=>{
  const asset=document.createElement(tag)
  if(tag==='link')asset.rel='stylesheet'
  asset[attr]=url
  asset.onload=resolve
  asset.onerror=()=>{asset.remove();reject(new Error('Map asset unavailable'))}
  // Keep Leaflet before the app's overrides, just as in the original head.
  document.head.insertBefore(asset,tag==='link'?document.querySelector('link[href="signal.css"]'):null)
 })
}
function loadCrashMapAssets(){
 leafletScript??=loadMapAsset('script','src','leaflet.js').catch(error=>{leafletScript=null;throw error})
 leafletStyles??=loadMapAsset('link','href','leaflet.css').catch(error=>{leafletStyles=null;throw error})
 return Promise.all([leafletScript,leafletStyles])
}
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
 let m=L.map(id,{scrollWheelZoom:false}).setView([prefs.lat,prefs.lon],zoom)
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
 job++;mapOpenId++;crashMap?.remove();crashMap=null;layer=null;events=[];$('mapArea').hidden=true;put('showMap','Show crash maps')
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
$('quarter').onclick=$('year').onclick=e=>{viewYear=e.target.id==='year';$('quarter').setAttribute('aria-pressed',!viewYear);$('year').setAttribute('aria-pressed',viewYear);if(layer)draw('')}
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
$('showMap').onclick=async()=>{
 if(!$('mapArea').hidden){resetMap();return}
 if(!has()){toast('Choose a location to load crash maps');return}
 const opening=++mapOpenId
 $('mapArea').hidden=false;put('showMap','Hide crash maps')
 $('mapNotice').hidden=true;$('places').replaceChildren();put('mapCount','Loading crash maps…')
 try{await loadCrashMapAssets()}
 catch{
  if(opening!==mapOpenId)return
  resetMap();toast('Crash maps didn’t load. Try again.')
  return
 }
 if(opening!==mapOpenId)return
 crashMap=base('map',10)
 const range=L.circle([prefs.lat,prefs.lon],{radius:prefs.radius*1609.344,color:'#265fba',fillOpacity:.04,weight:1.5,dashArray:'5 6'}).addTo(crashMap)
 crashMap.fitBounds(range.getBounds());layer=L.layerGroup().addTo(crashMap)
 refreshPins()
}
function sky(c){return c===0?'Clear':c<=3?'Clouds':c<=48?'Fog':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':c<=86?'Snow': 'Storms'}
