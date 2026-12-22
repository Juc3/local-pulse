const $=id=>document.getElementById(id)
const put=(id,t)=>$(id).textContent=t
const stamp=t=>new Date(t).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const node=(tag,t,cls='')=>{let e=document.createElement(tag);e.textContent=t;e.className=cls;return e}
let prefs={}
try{prefs=JSON.parse(localStorage.getItem('localPulsePrefs'))||{}}catch{}
const save=()=>{try{localStorage.setItem('localPulsePrefs',JSON.stringify(prefs))}catch{toast('Storage unavailable on this device')}}
function toast(s){put('toast',s);$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),3000)}
function log(s){if(!$('log').children.length)put('log','');$('log').prepend(node('div',stamp(Date.now())+' · '+s));if($('log').children.length>30)$('log').lastChild.remove()}
let version=0,lookup=0,busy=false,next=0,filter='all',limit=30,source='',items=[],alerts=null,news=null,counts=new Map(),timer
// Prefer the device setting for new installs without altering existing palettes.
prefs.displayMode??='system';
prefs.auto??=true;prefs.radius||=25;prefs.minutes||=15
$('radius').value=prefs.radius;put('radiusValue',prefs.radius);$('auto').checked=!!prefs.auto
const has=()=>Number.isFinite(prefs.lat)&&Math.abs(prefs.lat)<=90&&Number.isFinite(prefs.lon)&&Math.abs(prefs.lon)<=180
const previewQuery=new URLSearchParams()
const fullAppPreview=previewQuery.get('fullPreview')!=='0'
const localToolsPreview=fullAppPreview&&previewQuery.get('localTools')!=='0'
if(fullAppPreview){
 document.addEventListener('pointerdown',()=>{document.documentElement.dataset.feedInput='pointer'},{capture:true,passive:true})
 document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key==='Enter'||e.key===' ')delete document.documentElement.dataset.feedInput},true)
}

if(fullAppPreview)document.documentElement.classList.add('full-app-preview')
const previewGps=previewQuery.get('previewArea')==='live'&&(fullAppPreview||previewQuery.get('weatherPreview')==='radar-first'||previewQuery.get('readerPreview')==='quiet'||previewQuery.get('eventsPreview')==='1')
let previewLocationPending=previewGps,previewLocationLabel=''
async function api(route,more={}){
 if(route!=='place'&&!has())throw Error('Choose a location first')
 const {lat,lon,radius}=prefs
 const res=await fetch('/api/'+route+'?'+new URLSearchParams(route==='place'?more:{lat,lon,radius,...more}),{cache:'no-store',signal:AbortSignal.timeout(24000)})
 if(!res.ok)throw Error('Unavailable')
 return res.json()
}
function apply(place,{persist=true}={}){
 if(!Number.isFinite(place?.lat)||Math.abs(place.lat)>90||!Number.isFinite(place?.lon)||Math.abs(place.lon)>180)throw Error('Invalid location')
 lookup++;put('statusBanner','');Object.assign(prefs,place);finishLocationPrompt();setLocationPanel(false);areaName=prefs.city||'';areaState=prefs.state||'';if(persist)save()
 put('locationName',place.gps?'Your current location':[place.city,place.state].filter(Boolean).join(', ')||place.place)
 put('locationMeta',place.lat.toFixed(3)+', '+place.lon.toFixed(3));put('weatherPlace',$('locationName').textContent)
 source='';$('query').value='';scan()
}
$('locationForm').onsubmit=async e=>{
 e.preventDefault();let q=$('locationInput').value.trim();if(!q)return
 let k=++lookup;put('statusBanner','Finding your location…')
 try{let p=await api('place',{q});if(k===lookup)apply({...p,gps:false})}
 catch{if(k===lookup){put('statusBanner','Could not find that place. Try a US city and state, or Locate me.');toast('Location unchanged')}}
}
$('gpsBtn').onclick=()=>{
 if(!navigator.geolocation){put('statusBanner','Enter a city or ZIP to continue.');return}
 let k=++lookup;put('gpsBtn','Locating…')
 navigator.geolocation.getCurrentPosition(({coords:c})=>{put('gpsBtn','◎ Locate me');if(k===lookup)apply({lat:+c.latitude.toFixed(4),lon:+c.longitude.toFixed(4),city:'',state:'',gps:true})},()=>{put('gpsBtn','◎ Locate me');if(k===lookup){put('statusBanner','Location wasn’t shared. Enter a city or ZIP to continue.');$('locationInput').focus()}},{timeout:12000})
}
$('radius').oninput=e=>{put('radiusValue',e.target.value)}
$('radius').onchange=e=>{prefs.radius=+e.target.value;save();source='';if(has()){clearTimeout(timer);timer=setTimeout(scan,350)}}
function list(){
 let el=$('list');el.replaceChildren()
 for(let [name,n] of [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))){
  if(!name.toLowerCase().includes($('query').value.toLowerCase()))continue
  let row=node('div',''),b=node('button',name+' · '+n+(n===1?' headline':' headlines'))
  b.disabled=!n;b.onclick=()=>{$('settings').close();source=name;document.querySelector('[data-filter=all]').click();$('feed').scrollIntoView({block:'start'})}
  row.append(b);el.append(row)
 }
 if(!el.children.length)el.textContent='No matching sources.'
}
$('query').oninput=list
function feedStoryTag(x){
 return node('div',x.official?'Official update':x.category==='regional'?((x.regionalScope||'Regional news')+' · '+x.region):({public:'Public info',alerts:'NWS weather alert',sports:'My Sports'})[x.category]||x.category,'card-kicker')
}
function feedStoryMeta(x){
 return node('div',x.source+' · '+stamp(x.time)+(x.expires?' · Expires '+stamp(x.expires):''),'feed-meta')
}
function feedStoryLayout(x,headline){
 const copy=node('div','','feed-story-copy'),top=node('div','','feed-story-head'),foot=node('div','','feed-story-footer')
 top.append(headline)
 if(x.image){
  const photo=node('img','','feed-story-photo')
  photo.loading='lazy';photo.alt='';photo.referrerPolicy='no-referrer'
  top.classList.add('has-photo')
  top.prepend(photo)
  photo.onerror=()=>{photo.remove();top.classList.remove('has-photo')}
  photo.src=x.image
 }
 copy.append(top)
 if(x.body)copy.append(node('p',x.body.slice(0,440),'feed-story-summary'))
 foot.append(feedStoryMeta(x),feedStoryTag(x))
 copy.append(foot)
 return copy
}
let followedSportsRows=[]
function setFollowedSports(rows){
 if(followedSportsRows===rows||!followedSportsRows.length&&!rows.length)return
 followedSportsRows=rows
 if(filter==='all'&&!source)render()
}
function mergeFollowedSports(local,sports){
 const titles=new Set(),urls=new Set(),merged=[]
 const titleKey=title=>String(title||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
 for(const row of [...local,...sports]){
  const title=titleKey(row.title),url=row.url
  if((title&&titles.has(title))||(url&&urls.has(url)))continue
  if(title)titles.add(title)
  if(url)urls.add(url)
  merged.push(row)
 }
 return merged
}
const feedStoryKey=x=>x?.url||[x?.source,x?.title,x?.time].join('|')
function render(){
 view()
 document.dispatchEvent(new Event('pulse:feed-render'))
 let feed=$('feed');feed.replaceChildren()
 const showFollowed=filter==='all'&&!source
 if(!has()){
  if(!showFollowed||!followedSportsRows.length){feed.append(node('div','Set your location to start News Scout.','status-banner'));return}
  feed.append(node('div','Set your location to add local headlines.','status-banner'))
 }
 if(source){let b=node('button','Clear source filter · '+source,'filter active');b.onclick=()=>{source='';render()};feed.append(b)}
 const local=has()?[...(alerts||[]),...items]:[]
 let rows=(showFollowed?mergeFollowedSports(local,followedSportsRows):local).filter(x=>(filter==='all'||filter===x.category||(filter==='news'&&(x.category==='public'||x.category==='regional')))&&(!source||x.source===source)).sort((a,b)=>Number(a.category==='regional')-Number(b.category==='regional')||b.time-a.time)
 const hasRegional=rows.some(x=>x.category==='regional')
 const showingSaved=newsFromCache&&rows.some(x=>x.category!=='regional'&&x.category!=='alerts'&&x.category!=='sports')
 if(showingSaved||hasRegional){
  const message=showingSaved?(hasRegional?'Saved local headlines are shown alongside labeled regional or state news.':busy?'Showing saved local headlines while checking for updates.':'Showing saved local headlines. No new local headlines were retrieved.'):'No local headlines right now. Showing labeled regional or state news below.'
  const status=node('div',message,'status-banner');status.setAttribute('role','status')
  if(!busy&&(filter==='all'||filter==='news')){
   const retry=node('button','Search again','filter');retry.type='button';retry.onclick=()=>{if(!busy)void scan()};status.append(document.createTextNode(' '),retry)
  }
  feed.append(status)
 }
 for(let x of rows.slice(0,limit)){
  let danger=x.category==='alerts',card=node('article','',danger?'feed-card alert-card':'feed-card'),h=node('h3',''),a=node('button',x.title,'headline-action')
  a.type='button';a.dataset.storyKey=feedStoryKey(x);a.onclick=()=>openStory(x,{fromFeed:true,trigger:a});card.onclick=e=>{if(!e.target.closest('button,a')&&!getSelection()?.toString())openStory(x,{fromFeed:true,trigger:a})}
  h.append(a)
  if(fullAppPreview)card.append(feedStoryLayout(x,h))
  else{
   const div=node('div','')
   if(x.image){const pic=node('img','');pic.loading='lazy';pic.alt='';pic.referrerPolicy='no-referrer';pic.onerror=()=>pic.remove();pic.src=x.image;div.append(pic)}
   div.append(feedStoryTag(x),h)
   if(x.body)div.append(node('p',x.body.slice(0,440)))
   div.append(feedStoryMeta(x));card.append(div)
  }
  feed.append(card)
 }
 if(rows.length>limit){let b=node('button','Show more headlines');b.id='more';b.onclick=()=>{limit+=30;render()};feed.append(b)}
 if(!rows.length){
  const missing=!busy&&filter!=='alerts'&&!news?.success
  const status=node('div',busy?'Checking sources…':filter==='alerts'?(alerts===null?'Alert status unknown.':'No active alerts returned for this point.'):news?.success?'No matching headlines.':'Location saved, but news sources didn’t respond.','status-banner')
  feed.append(status)
  if(!busy&&filter!=='alerts'&&(missing||filter==='news'||filter==='all'||filter==='government')){
   const retry=node('button','Search again','filter');retry.type='button';retry.onclick=()=>{if(!busy)void scan()};feed.append(retry)
  }
 }
}
document.querySelectorAll('.filter[data-filter]').forEach(b=>b.onclick=()=>{
 let selected=b.id==='alertBtn'&&filter==='alerts'?document.querySelector('[data-filter=all]'):b
 document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===selected);x.setAttribute('aria-pressed',x===selected)})
 limit=30;filter=selected.dataset.filter;if(filter!=='all')source='';render();window.scrollTo(0,0)
})
function stats(){
 counts=new Map((news?.outlets||[]).map(x=>[x.name,0]));for(let x of items)counts.set(x.source,(counts.get(x.source)||0)+1)
 if(source&&!counts.get(source)&&!busy)source=''
 put('sources',counts.size);put('towns',news?.towns.length||0);put('stories',items.length);put('directory','Sources found · '+counts.size);list()
}
let lastArea='',newsFromCache=false
const localPublisherAreas=[
 {lat:35.8423,lon:-90.7043,city:'Jonesboro',states:['ar','arkansas'],feeds:{kait:'KAIT 8',jrn:'Jonesboro Right Now',nea:'NEA Report'}},
 {lat:30.6280,lon:-96.3344,city:'College Station',states:['tx','texas'],feeds:{kbtx:'KBTX',wtaw:'WTAW'}},
 {lat:35.7698,lon:-91.6400,city:'Batesville',states:['ar','arkansas'],feeds:{wrn:'White River Now'}},
 {lat:35.1495,lon:-90.049,city:'Memphis',states:['tn','tennessee'],feeds:{wreg:'WREG',wmc:'Action News 5'}},
 {lat:38.627,lon:-90.1994,city:'St. Louis',aliases:['saint louis'],states:['mo','missouri'],feeds:{ksdk:'KSDK 5 On Your Side',kmov:'First Alert 4',stlpr:'St. Louis Public Radio'}},
 {lat:39.7392,lon:-104.9903,city:'Denver',states:['co','colorado'],feeds:{dvt:'Denverite',cpr:'Colorado Public Radio'}}
]
function publishersFor(place){
 const rad=Math.PI/180,selected=new Map()
 for(const area of localPublisherAreas){
  const dist=Math.hypot((place.lat-area.lat)*69,(place.lon-area.lon)*69*Math.cos(area.lat*rad))
  const city=String(place.city||'').toLowerCase()
  const exact=(city===area.city.toLowerCase()||area.aliases?.includes(city)||area.city==='College Station'&&city==='bryan')&&area.states.includes(String(place.state||'').toLowerCase())
  if(exact||dist<=Math.min(place.radius,50))for(const [id,label] of Object.entries(area.feeds))selected.set(id,label)
 }
 return [...selected]
}
let headerWeatherReading=null
function headerWeatherFromCurrent(data){
 const x=data?.current
 if(!Number.isFinite(x?.temperature_2m))throw Error('No weather reading')
 const c=x.weather_code
 const shortForecast=x.weather_label||(!Number.isFinite(c)?'Conditions unavailable':c===0?'Clear':c<=3?'Cloudy':c<=48?'Fog':c>=95?'Thunderstorms':(c>=71&&c<=77)||c===85||c===86?'Snow':'Rain')
 return {temperature:x.temperature_2m,temperatureUnit:'F',shortForecast,isDaytime:x.is_day===1,
  windSpeed:Number.isFinite(x.wind_speed_10m)?Math.round(x.wind_speed_10m)+' mph':'',
  provider:data.provider||'Open-Meteo',forecastOnly:!!data.forecastOnly}
}
async function getHeaderWeather(v,point,place){
 const q=new URLSearchParams({latitude:place.lat.toFixed(2),longitude:place.lon.toFixed(2),
  current:'temperature_2m,wind_speed_10m,weather_code,is_day',temperature_unit:'fahrenheit',wind_speed_unit:'mph'})
 const direct=fetch('https://api.open-meteo.com/v1/forecast?'+q,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4300)})
  .then(r=>{if(!r.ok)throw Error('No direct weather');return r.json()}).then(headerWeatherFromCurrent)
 const nws=point.then(async p=>{
  if(v!==version||!p?.hourly)throw Error('No weather grid')
  const x=await api('weather',{hourly:p.hourly})
  if(!Number.isFinite(x?.temperature))throw Error('No NWS reading')
  return {...x,provider:'National Weather Service',forecastOnly:true}
 })
 try{return await Promise.any([direct,nws])}catch{
  if(v!==version)throw Error('Weather area changed')
  return headerWeatherFromCurrent(await api('atmosphere',{provider:'nws'}))
 }
}
async function scan(){
 if(!has())return toast('Choose your location first.')
 let v=++version;busy=true;next=0;alerts=null
 document.dispatchEvent(new CustomEvent('pulse:alerts-status',{detail:'checking'}))
 const key=[prefs.lat,prefs.lon,prefs.radius].join(',')
 if(key!==lastArea)limit=30
 let diskRows=[]
 try{
  const areas=JSON.parse(localStorage.getItem('localPulseAreaNewsV1'))||[]
  const x=(Array.isArray(areas)?areas.find(row=>row?.key===key):null)||JSON.parse(localStorage.getItem('localPulseLastLocalNewsQualifiedV2'))
  if(x?.key===key&&Array.isArray(x.items)&&Date.now()-x.at<86400000)diskRows=x.items
 }catch{}
 const cachedRows=lastArea===key&&items.length?items:diskRows
 newsFromCache=false
 lastArea=key
 const providers=publishersFor(prefs)
 let area=null,countyNews=null,broadcastNews=null,sitemapNews=null,received=[]
 let scoutNews=null,civicNews=null,regionalNews=null
 function update(final=false){
  if(v!==version)return
  const seen=new Set()
  const fresh=[...received,...(scoutNews?.items||[]),...(civicNews?.items||[]),...(sitemapNews?.items||[]),...(broadcastNews?.items||[]),...(countyNews?.items||[]),...(area?.items||[])]
  const lastLocal=cachedRows.filter(x=>x.category!=='regional'&&Date.now()-x.time<86400000*7)
  items=[...fresh,...lastLocal,...(regionalNews?.items||[])].filter(x=>{
   const k=x.title.toLowerCase().replace(/[^a-z0-9]/g,'')
   if(seen.has(k))return false
   seen.add(k);return true
  }).sort((a,b)=>b.time-a.time).slice(0,600)
  news={outlets:[...providers.map(([,name])=>({name})),...(scoutNews?.outlets||[]),...(civicNews?.outlets||[]),...(sitemapNews?.outlets||[]),...(broadcastNews?.outlets||[]),...(countyNews?.outlets||[]),...(area?.outlets||[])],towns:area?.towns||[],success:!!fresh.length||!!regionalNews?.items?.length||area?.success||countyNews?.success||broadcastNews?.success||sitemapNews?.success,warnings:[...(area?.warnings||[]),...(countyNews?.warnings||[])]}
  newsFromCache=!fresh.length&&lastLocal.length>0
  if(final&&fresh.length)try{
   const saved=JSON.parse(localStorage.getItem('localPulseAreaNewsV1'))||[]
   const row={key,at:Date.now(),items:items.filter(x=>x.category!=='regional').slice(0,55)}
   const rest=(Array.isArray(saved)?saved:[]).filter(x=>x&&x.key!==key&&Date.now()-x.at<86400000).slice(0,5)
   localStorage.setItem('localPulseAreaNewsV1',JSON.stringify([row,...rest]))
  }catch{}
  if(final&&newsFromCache)news.warnings.push('Showing previously loaded headlines.')
  stats();render()
  put('summary',items.length?items.length+' headlines from '+[...counts.values()].filter(Boolean).length+' sources.'+(final?'':' Checking more sources…'):final?(news.success?'No recent matches.':'No feeds responded. Try again shortly.'):'Checking nearby publishers…')
 }
 update()
 const direct=providers.map(async([id,name])=>{
  let d=await fetch('/api/publisher?id='+id,{signal:AbortSignal.timeout(8500),cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
  if(v!==version)return
  if(d)received.push(...d.items)
  log(name+(d?' · '+d.items.length+' headlines':' · unavailable'))
  update()
 })
 const publisherLookup=api('news-agent',{kind:'local-publishers',city:prefs.city||''}).catch(()=>null).then(result=>{
  if(v!==version)return
  countyNews=result;update()
  if(result?.county)log(result.county+' publisher feeds · '+(result.items?.length||0)+' headlines')
 })
 const broadcastLookup=api('news-agent',{kind:'broadcast-publishers',city:prefs.city||'',state:prefs.state||''}).catch(()=>null).then(result=>{
  if(v!==version)return
  broadcastNews=result;update()
  if(result?.outlets?.length)log('Verified broadcaster feeds · '+(result.items?.length||0)+' headlines')
 })
 $('run').disabled=true;put('run','Scanning…');put('summary','Finding nearby towns, publishers and stories…');log('Scan started · '+prefs.radius+' mi')
 const place={lat:prefs.lat,lon:prefs.lon}
 const headerKey=place.lat+','+place.lon
 const prior=headerWeatherReading?.key===headerKey&&Date.now()-headerWeatherReading.at<1800000?headerWeatherReading:null
 if(!prior){
  currentF=null;put('temperature','…');put('weatherCondition','Updating…');put('weatherIcon','☁');put('weatherDetail','');put('weatherUpdated','')
  document.dispatchEvent(new Event('pulse:local-weather'))
 }
 const point=api('point').catch(()=>null)
 const weather=getHeaderWeather(v,point,place).then(w=>{
  if(v!==version)return
  currentF=w.temperatureUnit==='C'?w.temperature*1.8+32:w.temperature
  headerWeatherReading={key:headerKey,at:Date.now()}
  put('temperature',temp(currentF));put('weatherCondition',w.shortForecast)
  put('weatherDetail',(w.forecastOnly?'Hourly forecast':'Current')+(w.windSpeed?' · Wind '+w.windSpeed+(w.windDirection?' '+w.windDirection:''):''))
  put('weatherUpdated',w.provider+' · '+stamp(headerWeatherReading.at))
  put('weatherIcon',/thunder/i.test(w.shortForecast)?'⛈':/snow|ice/i.test(w.shortForecast)?'❄':/rain|shower/i.test(w.shortForecast)?'🌧':/cloud/i.test(w.shortForecast)?'☁':w.isDaytime?'☀':'☾')
  document.dispatchEvent(new Event('pulse:local-weather'))
 }).catch(()=>{
  if(v!==version)return
  if(prior)put('weatherUpdated','Last reading · '+stamp(prior.at)+' · Could not refresh')
  else{put('temperature','N/A');put('weatherCondition','Weather unavailable')}
  log('Weather lookup unavailable');document.dispatchEvent(new Event('pulse:local-weather'))
 })
 const check=api('alerts').catch(()=>null).then(a=>{if(v===version){alerts=a;render();document.dispatchEvent(new CustomEvent('pulse:alerts-status',{detail:Array.isArray(a)?'ready':'unavailable'}));if(!a)log('NWS alert check failed')}})
 const resolveNewsPlace=prefs.city?Promise.resolve(prefs):Promise.any([point,api('area-label')].map(p=>p.then(x=>{if(!x?.city)throw Error('Place label unavailable');return x}))).catch(()=>null)
 const sitemapLookup=resolveNewsPlace.then(place=>v===version&&place?.city&&place.state?api('news-agent',{kind:'sitemap-publishers',city:place.city,state:place.state}):null).catch(()=>null).then(result=>{
  if(v!==version)return
  sitemapNews=result;update()
  if(result?.outlets?.length)log('Publisher sitemaps · '+(result.items?.length||0)+' headlines')
 })
 const scoutLookup=resolveNewsPlace.then(place=>v===version&&place?.city&&place.state?api('news-agent',{kind:'scout-publishers',city:place.city,state:place.state}):null).catch(()=>null).then(result=>{
  if(v!==version)return
  scoutNews=result;update()
  if(result?.outlets?.length)log('Scout-discovered publisher feeds · '+(result.items?.length||0)+' headlines')
 })
 const civicLookup=resolveNewsPlace.then(place=>v===version&&place?.city&&place.state?api('news-agent',{kind:'civic-updates',city:place.city,state:place.state}):null).catch(()=>null).then(result=>{
  if(v!==version)return
  civicNews=result;update()
 })
 const p=await resolveNewsPlace
 if(v===version&&p){
  areaName=p.city||'';areaState=p.state||''
  if(prefs.gps&&areaName){prefs.city=areaName;prefs.state=areaState;if(!previewGps)save()}
  if(previewGps&&prefs.gps&&areaName)put('weatherPlace',[areaName,areaState].filter(Boolean).join(', '))
 }
 if(v!==version)return
 if(p)document.dispatchEvent(new Event('pulse:alerts-location'))
 let result=await api('news-agent',{city:p?.city||'',state:p?.state||''}).catch(()=>null)
 if(v!==version)return
 area=result||{items:[],towns:[],outlets:[],warnings:['Regional search unavailable.']}
 update()
 await Promise.all([...direct,publisherLookup,broadcastLookup,sitemapLookup,scoutLookup,civicLookup,weather,check]);if(v!==version)return
 const hasReportedLocal=rows=>rows.some(x=>!x.official&&x.category!=='regional')
 if(p?.city&&p.state&&!hasReportedLocal(items)){
  regionalNews=await api('news-agent',{kind:'regional-backup',city:p.city,state:p.state}).catch(()=>null)
  if(v!==version)return
 }
 update(true);log($('summary').textContent);news.warnings.forEach(log)
 busy=false;if(crashMap&&filter==='traffic')refreshPins();put('last','Last scan · '+stamp(Date.now()));put('run','Run scout now');$('run').disabled=false;render();schedule()
}
$('run').onclick=()=>{if(!busy)scan()}
function tick(){
 let remaining=next-Date.now()
 if(prefs.auto&&next&&remaining<=0&&!busy&&!document.hidden){scan();return}
 let seconds=Math.max(0,Math.ceil(remaining/1000))
 put('clock',!prefs.auto?'Auto refresh is off':busy?'Scanning…':!has()?'Choose a location':'Next scan in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
 $('bar').value=next?Math.min(1,Math.max(0,1-remaining/(prefs.minutes*60000))):0
}
function schedule(){next=prefs.auto&&has()&&!busy?Date.now()+prefs.minutes*60000:0;tick()}
function highlight(){let custom=![1,5,15,30,60].includes(prefs.minutes)
 for(let b of $('chips').children)b.setAttribute('aria-pressed',+b.value===(custom?0:prefs.minutes))
 $('chips').lastElementChild.textContent=custom?'Custom · '+prefs.minutes+' min':'Custom'
}
function interval(m){if(!Number.isInteger(m)||m<1||m>1440)return toast('Choose 1 minute to 24 hours.');prefs.minutes=m;save();$('custom').hidden=true;highlight();schedule()}
for(let b of $('chips').children)b.onclick=()=>{if(+b.value)interval(+b.value);else $('custom').hidden=!$('custom').hidden}
$('custom').onsubmit=e=>{e.preventDefault();interval(+$('amount').value*+$('unit').value)}
$('auto').onchange=e=>{prefs.auto=e.target.checked;save();schedule();log(prefs.auto?'Auto refresh enabled':'Auto refresh off')}
highlight();setInterval(tick,1000);document.addEventListener('visibilitychange',tick)

