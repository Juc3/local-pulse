// Optional, server-only news fallback. No key, no provider request.
// Do not configure a public mode until the workspace permits public use.
let perigonDay='',perigonAttempts=0
const activePerigon=new Map()
async function perigonFallback(req,env,city,state,now=Date.now()){
 const disabled=reason=>({items:[],success:false,reason})
 const key=env.PERIGON_API_KEY, mode=env.PERIGON_MODE
 const permitted=mode==='licensed-public'||mode==='private-evaluation'&&allowPlacesDemo&&req.headers.has('oai-authenticated-user-id')
 if(!permitted||typeof key!=='string'||key.trim().length<15)return disabled('not-configured')
 const place=eventScoutPlace(city,state)
 if(!place)return disabled('set-city-and-state')
 const slot='perigon-fallback:'+place.code+':'+place.key
 if(activePerigon.has(slot))return activePerigon.get(slot)
 const fetchResult=cached(slot,900000,async()=>{
  const day=new Date(now).toISOString().slice(0,10)
  if(perigonDay!==day){perigonDay=day;perigonAttempts=0}
  // Per-instance backstop; use the provider's workspace limits for a global cap.
  if(perigonAttempts>=20)return disabled('lookup-limit')
  perigonAttempts++
  const query=new URLSearchParams({city:place.city,state:place.code,language:'en',size:'20',page:'0',sortBy:'date',from:new Date(now-3*86400000).toISOString(),showReprints:'false'})
  try{
   const res=await fetch('https://api.perigon.io/v1/articles/all?'+query,{redirect:'error',headers:{Accept:'application/json','x-api-key':key.trim()},signal:AbortSignal.timeout(4200)})
   if(!res.ok)return disabled('provider-unavailable')
   const data=await res.json()
   if(!Array.isArray(data?.articles))return disabled('provider-unavailable')
   const items=merge([data.articles.slice(0,20).flatMap(article=>{
    const title=feedText(String(article?.title||'')).slice(0,220)
    const time=Date.parse(article?.pubDate)
    if(!title||!Number.isFinite(time)||time<now-3*86400000||time>now+3600000)return []
    try{
     const origin=new URL(article.url),host=origin.hostname.replace(/^www\./,'')
     const domain=String(article.source?.domain||'').toLowerCase().replace(/^www\./,'')
     if(!domain||domain!==host||!countyWordPattern.test(host)||!broadcastTarget(origin.href,host))return []
     if(/\b(?:sponsored content|paid advertisement)\b/i.test(title)||!localStoryEvidence({title,source:domain},[place.city],place.city,place.name))return []
     return [{title,time,source:domain,url:origin.href,category:'news',via:'Perigon fallback'}]
    }catch{return []}
   })]).slice(0,12)
   return {items,success:!!items.length,reason:items.length?'local-coverage':'no-verified-local-headlines'}
  }catch{return disabled('provider-unavailable')}
 })
 activePerigon.set(slot,fetchResult)
 try{return await fetchResult}
 finally{if(activePerigon.get(slot)===fetchResult)activePerigon.delete(slot)}
}
