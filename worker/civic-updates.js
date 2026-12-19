// CISA .gov registry (get.gov/about/data), matched to the selected city/state
// and Census county. Contacts are excluded. No arbitrary or visitor URLs.
const civicSources=['/feed/','/RSSFeed.aspx?ModID=1']
function civicLabel(name){
 return String(name||'').trim().slice(0,65)
}
async function readCivicUpdates(host,name){
 if(!/^[a-z0-9-]+\.gov$/.test(host))return {name,items:[],status:'unavailable'}
 const now=Date.now()
 const results=await Promise.allSettled(civicSources.map(path=>cached('civic-feed:'+host+path,300000,async()=>{
  const target=broadcastTarget('https://'+host+path,host)
  const result=await readStationRss(target,host)
  if(result.status!=='ok')throw Error('No public news feed')
  return parse(result.xml,name).flatMap(row=>{
   const url=broadcastTarget(row.url,host)
   if(!url||row.time<now-14*86400000||row.time>now+3600000||
    /\/(?:events?|calendar|jobs|bids|obituaries)(?:[/?-]|$)/i.test(url.pathname)||
    /\b(?:job opening|now hiring|bid invitation|sponsored content)\b/i.test(row.title))return []
   return [{title:row.title.slice(0,220),source:name,time:row.time,url:url.href,body:row.body,category:'public',official:true}]
  }).slice(0,15)
 })))
 const items=merge(results.filter(x=>x.status==='fulfilled').map(x=>x.value)).slice(0,10)
 return {name,items,status:items.length?'connected':results.some(x=>x.status==='fulfilled')?'empty':'unavailable'}
}
async function civicUpdates(lat,lon,city,state){
 const place=civicLabel(city)
 const selected=stateLabels.find(pair=>pair.some(value=>placeWords(value)===placeWords(state)))?.[0]
 if(!place||!selected)return {items:[],outlets:[],success:false}
 const pick=(domains,name)=>Promise.all((domains||[]).slice(0,2).map(host=>readCivicUpdates(host,name)))
 const cityDomains=civicDomains[selected+':city:'+placeWords(place)]
 const [cities,counties]=await Promise.all([
  pick(cityDomains,'City of '+place),
  countyForLocalNews(lat,lon).catch(()=>null).then(county=>{
   if(!county||scoutFipsStates[county.id.slice(0,2)]!==selected)return []
   const name=placeWords(county.name).replace(/ county$/,'')
   return pick(civicDomains[selected+':county:'+name],civicLabel(county.name).replace(/ county$/i,'')+' County')
  })
 ])
 const rows=[...cities,...counties]
 const items=merge(rows.map(x=>x.items)).slice(0,18)
 const outlets=[...new Set(rows.map(x=>x.name))].map(name=>{
  const statuses=rows.filter(x=>x.name===name).map(x=>x.status)
  return {name,status:statuses.includes('connected')?'connected':statuses.includes('empty')?'empty':'unavailable'}
 })
 return {items,outlets,success:!!items.length}
}

// Discover only original links advertised by the verified local government.
async function civicHomeLinks(host){
 if(!/^[a-z0-9-]+\.gov$/.test(host))return null
 const signal=AbortSignal.timeout(3900)
 let target=broadcastTarget('https://'+host+'/',host)
 for(let hops=0;hops<3;hops++){
  if(!target)return null
  const response=await fetch(target.href,{redirect:'manual',signal,headers:{Accept:'text/html','User-Agent':'LocalPulseScout/1.0 (official-links reader)'}})
  if(response.status>=300&&response.status<400){
   const next=response.headers.get('location')
   if(!next)return null
   await response.body?.cancel().catch(()=>{})
   target=broadcastTarget(new URL(next,target),host);continue
  }
  if(!response.ok||!response.body||!/text\/html/i.test(response.headers.get('content-type')||''))return null
  let page=''
  const reader=response.body.getReader(), decoder=new TextDecoder()
  try{
   let bytes=0
   for(;;){
    const {done,value}=await reader.read();if(done)break
    bytes+=value.byteLength
    if(bytes>400000)break
    page+=decoder.decode(value,{stream:true})
   }
  }finally{void reader.cancel().catch(()=>{})}
  const result={website:target.href}
  const html=page.replace(/<!--[^]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'')
  for(const hit of html.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"']{1,380})["'][^>]*>([\s\S]*?)<\/a>/gi)){
   try{
    const pageUrl=broadcastTarget(new URL(decode(hit[1]),target),host)
    if(!pageUrl||pageUrl.hash||pageUrl.href===target.href||pageUrl.pathname==='/')continue
    const label=placeWords(feedText(hit[2]))
    const path=placeWords(pageUrl.pathname)
    if(!result.contact&&(/^(?:contact(?: us)?|staff directory|department directory|city hall|county directory)$/.test(label)||/(?:^| )(?:contact us|staff directory)(?: |$)/.test(path)))result.contact=pageUrl.href
    if(!result.calendar&&!pageUrl.search&&(/^(?:(?:community|city|county|public|events?) )?calendar(?: of events)?$/.test(label)||/^(?:calendar|calendar aspx|events|calendar of events|community calendar)$/.test(path)))result.calendar=pageUrl.href
   }catch{}
  }
  return result
 }
 return null
}
async function civicDirectory(lat,lon,city,state){
 const place=civicLabel(city)
 const pair=stateLabels.find(p=>p.some(value=>placeWords(value)===placeWords(state)))
 const voting=pair?{name:pair[1]+' · Voter registration',url:'https://vote.gov/register/'+placeWords(pair[1]).replace(/ /g,'-')}:
  {name:'Choose your state · Vote.gov',url:'https://vote.gov/register'}
 if(!place||!pair)return {voting,agencies:[]}
 const code=pair[0]
 const cityDomains=civicDomains[code+':city:'+placeWords(place)]||[]
 const countyLookup=countyForLocalNews(lat,lon).catch(()=>null)
 const agency=async(name,kind,hosts)=>{
  const rows=await Promise.all(hosts.slice(0,2).map(host=>cached('civic-home:'+host,21600000,()=>civicHomeLinks(host)).catch(()=>null)))
  const selected=rows.find(r=>r?.contact||r?.calendar)||rows.find(Boolean)
  return selected?{name,kind,...selected}:null
 }
 const [municipal,county]=await Promise.all([
  agency('City of '+place,'city',cityDomains),
  countyLookup.then(x=>{
   if(!x||scoutFipsStates[x.id.slice(0,2)]!==code)return null
   const name=civicLabel(x.name).replace(/ county$/i,'')
   return agency(name+' County','county',civicDomains[code+':county:'+placeWords(name)]||[])
  })
 ])
 return {voting,agencies:[municipal,county].filter(Boolean)}
}
