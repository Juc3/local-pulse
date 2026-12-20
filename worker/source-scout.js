// Discovery yields publisher names/domains, never article results for the Feed.
// Outbound publisher requests use only independently vetted directory URLs.
const scoutFipsStates=Object.fromEntries("01AL 02AK 04AZ 05AR 06CA 08CO 09CT 10DE 11DC 12FL 13GA 15HI 16ID 17IL 18IN 19IA 20KS 21KY 22LA 23ME 24MD 25MA 26MI 27MN 28MS 29MO 30MT 31NE 32NV 33NH 34NJ 35NM 36NY 37NC 38ND 39OH 40OK 41OR 42PA 44RI 45SC 46SD 47TN 48TX 49UT 50VT 51VA 53WA 54WV 55WI 56WY".split(" ").map(x=>[x.slice(0,2),x.slice(2)]))
function scoutFeedRegistry(){
 const registry=new Map()
 function add(name,raw,state,kind='rss'){
  try{
   const host=new URL(raw).hostname.replace(/^www\./,'')
   const target=broadcastTarget(raw,host)
   if(!target||!state||!countyWordPattern.test(host))return
   const key=state+':'+host, rows=registry.get(key)||[]
   if(rows.length<3&&!rows.some(row=>row.target.href===target.href)){
    rows.push({name,target,host,kind});registry.set(key,rows)
   }
  }catch{}
 }
 for(const [,state,,,name,origin,,routes] of broadcastNewsDirectory)for(const path of routes)add(name,origin+path,state)
 for(const [county,rows] of Object.entries(countyNewsDirectory))for(const [name,url] of rows)add(name,url,scoutFipsStates[county.slice(0,2)])
 for(const [,state,,,name,url,kind] of publishedNewsMaps)add(name,url,state,kind)
 // Publisher metadata only: these feeds are candidates only when discovered by the live city search.
 for(const [state,name,url] of [
  ['VT','VTDigger','https://vtdigger.org/feed/'],
  ['VT','Rutland Herald','https://www.rutlandherald.com/search/?f=rss&t=article'],
  ['SD','Mitchell Republic','https://www.mitchellrepublic.com/index.rss'],
  ['SD','Capital Journal','https://www.capjournal.com/index.rss'],
  ['OR','Headlight Herald','https://www.tillamookheadlightherald.com/search/?f=rss&t=article']
 ])add(name,url,state)
 return registry
}
let scoutRegistry
async function scoutSearchPublishers(city,state,variant=''){
 const query=variant==='channels'?'local news channel in '+city+', '+state:variant==='events'?'local events calendar in '+city+', '+state:typeof variant==='number'?'events near '+city+', '+state+' within '+variant+' miles':variant==='sports'?'local sports games and team schedules in '+city+', '+state:city+' '+state+variant
 const q=new URLSearchParams({format:'rss',q:query})
 const endpoint=new URL('https://www.bing.com/news/search?'+q)
 const result=await readStationRss(endpoint,'bing.com')
 if(result.status!=='ok')return []
 const local=[], other=[]
 for(const row of result.xml.split('<item>').slice(1,41)){
  try{
   const raw=decode(row.match(/<link>([^<]+)<\/link>/i)?.[1]||'').trim()
   const headline=feedText(row.match(/<title>([\s\S]*?)<\/title>/i)?.[1]||'')
   const summary=feedText(row.match(/<description>([\s\S]*?)<\/description>/i)?.[1]||'')
   const evidence=localStoryEvidence({title:headline+' · '+summary},[city],city,state)
   const link=new URL(raw)
   // Read the source address from Bing's RSS wrapper. Never follow the wrapper.
   const source=link.hostname==='www.bing.com'&&link.pathname==='/news/apiclick.aspx'?new URL(link.searchParams.get('url')):link
   if(source.protocol==='https:'&&!source.port&&!source.username&&!source.password)(evidence?local:other).push(source.hostname.replace(/^www\./,''))
  }catch{}
 }
 return [...new Set([...local,...other])]
}
async function discoverPublisherArticles(lat,lon,radius,city,state){
 const selected=String(city).trim().slice(0,65)
 const statePair=stateLabels.find(pair=>pair.some(value=>placeWords(value)===placeWords(state)))
 if(!selected||!statePair||!/^[\p{L} .'-]+$/u.test(selected))return {items:[],outlets:[],success:false}
 const stateName=statePair[1], key='scout-discovery:'+marketCityKey(selected)+':'+statePair[0]
 const registry=scoutRegistry??=scoutFeedRegistry()
 const channelHosts=new Set(broadcastNewsDirectory.filter(row=>row[1]===statePair[0]).map(row=>new URL(row[5]).hostname.replace(/^www\./,'')))
 const availableWithin=(promise,ms)=>new Promise(resolve=>{
  const timer=setTimeout(()=>resolve(null),ms)
  promise.then(value=>{clearTimeout(timer);resolve(value)},()=>{clearTimeout(timer);resolve(null)})
 })
 const [queries, directory, county]=await Promise.all([
  cached(key+':wider',300000,()=>Promise.all(['channels','',' news',' local newspaper',' local radio news'].map(variant=>scoutSearchPublishers(selected,stateName,variant).catch(()=>[])))).catch(()=>[]),
  availableWithin(cached('a'+[lat,lon,radius],43200000,()=>discover(lat,lon,radius)),4600),
  availableWithin(countyForLocalNews(lat,lon),4600)
 ])
 const [stations=[],...searches]=queries
 const scoped=host=>statePair[0]+':'+host
 const channels=stations.filter(host=>channelHosts.has(host))
 const nearby=broadcastNewsDirectory.filter(row=>row[1]===statePair[0])
  .map(row=>({host:new URL(row[5]).hostname.replace(/^www\./,''),distance:miles(lat,lon,row[2],row[3]),declared:row[9]?.includes(marketCityKey(selected))}))
  .filter(o=>o.distance<=Math.min(90,Math.max(50,radius+45))||o.declared&&o.distance<=110)
  .sort((a,b)=>Number(!!b.declared)-Number(!!a.declared)||a.distance-b.distance).map(o=>o.host)
 const countyHosts=county&&scoutFipsStates[county.id.slice(0,2)]===statePair[0]
  ?(countyNewsDirectory[county.id]||[]).map(([,url])=>new URL(url).hostname.replace(/^www\./,'')):[]
 const eligible=[...new Set([...channels,...countyHosts,...searches.flat(),...(directory?.outlets||[]).map(o=>o.host),...nearby])]
  .filter(host=>registry.has(scoped(host)))
 const hosts=eligible.slice(0,18)
 const now=Date.now(), deadline=now+14600
 let cursor=0
 async function checkHost(host){
  const sources=registry.get(scoped(host))
  let reachedFeed=false, feedChecks=0
  const matches=[]
  for(const {name,target,kind} of sources){
   const remaining=deadline-Date.now()
   if(remaining<200)break
   feedChecks++
   const response=await availableWithin(cached('scout-feed:'+target.href,180000,()=>readStationRss(target,host,kind)),remaining)
   if(response?.status!=='ok')continue
   reachedFeed=true
   const rows=kind==='sitemap'?parseNewsSitemap(response.xml,name,host,now):parse(response.xml,name)
   matches.push(...rows.filter(row=>{
    const url=broadcastTarget(row.url,host)
    return url&&row.time>=now-3*86400000&&row.time<=now+3600000&&
     !/\/(?:national|world|international|entertainment|sponsored)(?:[/-]|$)/i.test(url.pathname)&&
     !/\b(?:sponsored content|paid advertisement)\b/i.test(row.title)&&
     localStoryEvidence(row,[selected],selected,stateName)
   }))
   if(matches.length>=12)break
  }
  const items=merge([matches]).slice(0,18)
  return {name:items[0]?.source||sources[0].name,items,feedChecks,status:items.length?'connected':reachedFeed?'no-local-headlines':feedChecks?'unavailable':'not-checked'}
 }
 const feeds=new Array(hosts.length)
 await Promise.all(Array.from({length:Math.min(hosts.length,6)},async()=>{
  while(cursor<hosts.length&&Date.now()<deadline){
   const i=cursor++;feeds[i]=await checkHost(hosts[i])
  }
 }))
 const checked=feeds.filter(row=>row?.feedChecks)
 const items=merge(checked.map(row=>row.items))
 return {items,outlets:checked.map(({name,status})=>({name,status})),success:!!items.length,
  coverage:{eligible:eligible.length,checked:checked.length,feedChecks:checked.reduce((total,outlet)=>total+outlet.feedChecks,0),limit:18}}
}

// Regional coverage is a distinct, on-demand fallback, never a local result.
function regionalStoryScope(row,market,code,state){
 const title=String(row.title||'').replace(/\s+/g,' ')
 if(!title||/^\s*(?:vote|poll):/i.test(title))return null
 if(/\bWashington\s*(?:,\s*)?D\.?C\.?\b/i.test(title)&&code==='WA')return null
 if(localStoryEvidence(row,[market],market,state))return 'Regional news'
 const phrase=escapePlace(state)
 const match=code==='WA'?/\b(?:Washington state|state of Washington)\b/i:
  code==='GA'?/\b(?:state of Georgia|Georgia lawmakers|Georgia governor|Georgia's governor|Georgia state (?:legislature|house|senate))\b/i:
  new RegExp('\\b'+phrase+'\\b','i')
 return match.test(title)?'State news':null
}
async function regionalNewsBackup(lat,lon,city,state){
 const place=String(city||'').trim().slice(0,65)
 const pair=stateLabels.find(p=>p.some(value=>placeWords(value)===placeWords(state)))
 if(!place||!pair)return {items:[],success:false}
 const [code,stateName]=pair
 return cached('regional-backup:'+code+':'+marketCityKey(place)+':'+lat.toFixed(1)+':'+lon.toFixed(1),180000,async()=>{
  const seen=new Set(), now=Date.now()
  const nearby=broadcastNewsDirectory.filter(row=>row[1]===code)
   .map(row=>({row,distance:miles(lat,lon,row[2],row[3])}))
   .sort((a,b)=>a.distance-b.distance).filter(({row})=>{
    const host=new URL(row[5]).hostname.replace(/^www\./,'')
    if(seen.has(host))return false
    seen.add(host);return true
   }).slice(0,6)
  const feeds=await Promise.all(nearby.map(async({row,distance})=>{
   const [market,,,,name,origin,,routes]=row,host=new URL(origin).hostname.replace(/^www\./,'')
   const target=broadcastTarget(origin+routes[0],host)
   if(!target)return []
   const response=await cached('regional-feed:'+target.href,180000,()=>readStationRss(target,host)).catch(()=>null)
   if(response?.status!=='ok')return []
   return parse(response.xml,name).flatMap(r=>{
    const url=broadcastTarget(r.url,host)
    if(!url||r.time<now-3*86400000||r.time>now+3600000||
     /\/(?:national|world|international|entertainment|sponsored)(?:[/-]|$)/i.test(url.pathname)||
     /\b(?:sponsored content|paid advertisement)\b/i.test(r.title))return []
    const scope=regionalStoryScope(r,distance<=125?market:'',code,stateName)
    if(!scope)return []
    return [{...r,category:'regional',region:stateName,regionalScope:scope}]
   }).slice(0,6)
  }))
  const items=merge(feeds).slice(0,10)
  return {items,success:!!items.length}
 })
}
