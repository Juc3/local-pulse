// Published station directories + Census place centroids. Never fetch a visitor-supplied URL.
const marketCityKey=x=>placeWords(x).replace(/^(?:city|town|village|municipality) of /,'').replace(/^st /,'saint ').replace(/ /g,'')
const marketGroupByOwner=new Set(['Gray','Nexstar','TEGNA','Hearst','CBS','NPG','Public radio','Independent','Scripps','Hubbard','Sinclair'])
function nearbyBroadcasters(lat,lon,radius,city){
 const current=marketCityKey(city)
 const sorted=broadcastNewsDirectory.map(row=>({row,dist:miles(lat,lon,row[2],row[3]),exact:!!current&&current===marketCityKey(row[0])}))
   .filter(x=>marketGroupByOwner.has(x.row[6]))
   .filter(x=>x.dist<=Math.min(radius,60)||(x.exact&&x.dist<=25))
   .sort((a,b)=>(b.exact-a.exact)||(a.dist-b.dist)||a.row[4].localeCompare(b.row[4]))
 const seen=new Set(), picks=[]
 for(const x of sorted){
  const key=new URL(x.row[5]).hostname.replace(/^www\./,'')
  if(!seen.has(key)){seen.add(key);picks.push(x)}
 }
 const first=picks[0]
 // Prefer an independent group as the second attempt where one covers the same area.
 if(first){const i=picks.findIndex((x,n)=>n>0&&x.row[6]!==first.row[6]&&x.dist<=Math.max(10,first.dist+15));if(i>1)picks.splice(1,0,...picks.splice(i,1))}
 return picks.slice(0,5)
}
function broadcastTarget(url,ownerHost){
 try{
  const u=new URL(url)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.replace(/^www\./,'')===ownerHost)return u
 }catch{}
 return null
}
async function readStationRss(target,host){
 const signal=AbortSignal.timeout(4100)
 let u=target
 for(let i=0;i<2;i++){
  const response=await fetch(u.href,{redirect:'manual',headers:{Accept:'application/rss+xml, application/xml, text/xml, */*','User-Agent':'LocalPulseScout/1.0 (personal news dashboard)'},signal})
  if(response.status>=300&&response.status<400){
   const location=response.headers.get('location')
   if(!location||i===1)return {status:'redirect'}
   const redirect=broadcastTarget(new URL(location,u),host)
   if(!redirect)return {status:'redirect'}
   await response.body?.cancel().catch(()=>{})
   u=redirect;continue
  }
  if(!response.ok)return {status:response.status===404?'not-found':'unavailable'}
  if(Number(response.headers.get('content-length'))>800000)return {status:'unavailable'}
  let xml=''
  if(!response.body)return {status:'invalid-feed'}
  const decoder=new TextDecoder(), reader=response.body.getReader()
  let bytes=0, exceeded=false
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>800000){exceeded=true;return {status:'unavailable'}}xml+=decoder.decode(value,{stream:true})}
   xml+=decoder.decode()
  }finally{if(exceeded)void reader.cancel().catch(()=>{});else reader.releaseLock()}
  if(xml.length>800000||!/<channel(?:\s|>)/i.test(xml))return {status:'invalid-feed'}
  return {status:'ok',xml}
 }
 return {status:'unavailable'}
}
async function readBroadcastSource(x,requestedCity,requestedState){
 const [market,state,,,name,origin,,paths,curatedLocal]=x.row
 const host=new URL(origin).hostname.replace(/^www\./,'')
 for(const route of paths.slice(0,2)){
  const u=broadcastTarget(origin+route,host);if(!u)continue
  const result=await cached('broadcast-feed:'+u.href,90000,()=>readStationRss(u,host)).catch(()=>({status:'unavailable'}))
  if(result.status==='not-found'||result.status==='invalid-feed')continue
  if(result.status!=='ok')return {name,status:'unavailable',items:[]}
  const localFeed=curatedLocal??/\/local(?:[-/?.]|$)|local-regional|knau-and-arizona-news|\/regional-news\.rss/i.test(u.pathname)
  const stateName=stateLabels.find(([code])=>code===state)?.[1]||state
  const selectedState=placeWords(requestedState)
  const sameState=!selectedState||[placeWords(state),placeWords(stateName)].includes(selectedState)
  const sameMarket=sameState&&(x.exact||(!requestedCity&&x.dist<=8))
  const titles=sameMarket?[market,requestedCity].filter(Boolean):[requestedCity].filter(Boolean)
  const items=parse(result.xml,name).filter(row=>{
   const link=broadcastTarget(row.url,host), body=row.body||''
   if(!link||row.time<Date.now()-604800000||row.time>Date.now()+3600000)return false
   if(/\b(?:sponsored content|paid advertisement)\b/i.test(row.title)||/\/(?:national|world|international|entertainment)(?:[/-]|$)/i.test(link.pathname))return false
   if(sameMarket&&(localFeed||/\/(?:local-news|local|community)(?:[/-]|$)/i.test(link.pathname)))return true
   return !!titles.length&&localStoryEvidence({...row,title:row.title+(body?' · '+body:'')},titles,requestedCity||market,requestedState||stateName)
  }).slice(0,28)
  if(items.length)return {name,status:'connected',items}
  // A reachable feed with no qualifying stories is distinct from a transport failure.
  if(localFeed)return {name,status:'empty',items:[]}
 }
 return {name,status:'empty',items:[]}
}
async function broadcastPublisherNews(lat,lon,radius,city,state){
 const candidates=nearbyBroadcasters(lat,lon,radius,city)
 const outcomes=await Promise.all(candidates.map(x=>readBroadcastSource(x,city,state).catch(()=>({name:x.row[4],status:'unavailable',items:[]}))))
 const items=merge(outcomes.map(x=>x.items))
 return {items,outlets:outcomes.map(({name,status})=>({name,status})),success:!!items.length,warnings:[]}
}
