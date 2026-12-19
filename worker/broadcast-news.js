// Published station directories + Census place centroids. Never fetch a visitor-supplied URL.
const marketCityKey=x=>placeWords(x).replace(/^(?:city|town|village|municipality) of /,'').replace(/^st /,'saint ').replace(/ /g,'')
const marketGroupByOwner=new Set(['Gray','Nexstar','TEGNA','Hearst','CBS','NPG','Public radio','Independent','Scripps','Hubbard','Sinclair'])
function nearbyBroadcasters(lat,lon,radius,city,state){
 const current=marketCityKey(city), selected=placeWords(state)
 const stateCode=stateLabels.find(([code,name])=>[placeWords(code),placeWords(name)].includes(selected))?.[0]||''
 const seen=new Set(), direct=[], extended=[]
 const configured=broadcastNewsDirectory.map(row=>{
  const dist=miles(lat,lon,row[2],row[3]), exact=!!current&&current===marketCityKey(row[0])
  const declared=!!current&&!!stateCode&&stateCode===row[1]&&Array.isArray(row[9])&&row[9].includes(current)
  return {row,dist,exact,declared}
 }).filter(x=>marketGroupByOwner.has(x.row[6])).sort((a,b)=>(b.declared-a.declared)||(b.exact-a.exact)||(a.dist-b.dist)||a.row[4].localeCompare(b.row[4]))
 for(const x of configured){
  const primary=x.dist<=Math.min(radius,60)||(x.exact&&x.dist<=25)||(x.declared&&x.dist<=90)
  // This wider scan discovers sources only. It never expands what counts as a local story.
  const regional=!!current&&!!stateCode&&x.row[1]===stateCode&&x.dist<=Math.min(80,Math.max(45,radius+35))
  if(!primary&&!regional)continue
  const domain=new URL(x.row[5]).hostname.replace(/^www\./,'')
  if(seen.has(domain))continue
  seen.add(domain);(primary?direct:extended).push({...x,sourceOnly:!primary})
 }
 function independent(picks){
  if(picks.length>2){const other=picks.findIndex((x,i)=>i>0&&x.row[6]!==picks[0].row[6]);if(other>1)picks.splice(1,0,...picks.splice(other,1))}
  return picks
 }
 return [...independent(direct).slice(0,4),...independent(extended).slice(0,direct.length>=2?1:2)]
}
function broadcastTarget(url,ownerHost){
 try{
  const u=new URL(url)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.replace(/^www\./,'')===ownerHost)return u
 }catch{}
 return null
}
async function readStationRss(target,host,kind='rss'){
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
  if(xml.length>800000||!(kind==='sitemap'?/<urlset(?:\s|>)/i:/<channel(?:\s|>)/i).test(xml))return {status:'invalid-feed'}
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
  const sameMarket=sameState&&!x.sourceOnly&&(x.exact||(!requestedCity&&x.dist<=8))
  const titles=sameMarket?[market,requestedCity].filter(Boolean):[requestedCity].filter(Boolean)
  const items=parse(result.xml,name).filter(row=>{
   const link=broadcastTarget(row.url,host), body=row.body||''
   if(!link||row.time<Date.now()-604800000||row.time>Date.now()+3600000)return false
   if(/\b(?:sponsored content|paid advertisement)\b/i.test(row.title)||/\/(?:national|world|international|entertainment)(?:[/-]|$)/i.test(link.pathname))return false
   if(sameMarket&&(localFeed||/\/(?:local-news|local|community)(?:[/-]|$)/i.test(link.pathname)))return true
   return !!titles.length&&localStoryEvidence({...row,title:row.title+(body?' · '+body:'')},titles,requestedCity||market,requestedState||stateName)
  }).slice(0,28).map(row=>host.endsWith('.gov')?{...row,category:'public'}:row)
  if(items.length)return {name,status:'connected',items}
  // A reachable feed with no qualifying stories is distinct from a transport failure.
  if(localFeed)return {name,status:'empty',items:[]}
 }
 return {name,status:'empty',items:[]}
}
async function broadcastPublisherNews(lat,lon,radius,city,state){
 const candidates=nearbyBroadcasters(lat,lon,radius,city,state)
 const outcomes=await Promise.all(candidates.map(x=>readBroadcastSource(x,city,state).catch(()=>({name:x.row[4],status:'unavailable',items:[]}))))
 const items=merge(outcomes.map(x=>x.items))
 return {items,outlets:outcomes.map(({name,status})=>({name,status})),success:!!items.length,warnings:[]}
}
