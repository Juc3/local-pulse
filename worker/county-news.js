// Local Rags RSS / 3DLNews supply publisher names, public feed URLs, and county IDs.
// County membership comes from the Census Geocoder; no visitor-provided URL is fetched.
const countyFeedHost=u=>u.hostname.toLowerCase().replace(/^www\./,'')
const countyWordPattern=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|news|media|us|press|info|co|edu|gov|today|io|biz|online|fm)$/
async function countyForLocalNews(lat,lon){
 for(const [id,name,[west,south,east,north],rings] of countyNewsOutlines){
  if(lon>=west&&lon<=east&&lat>=south&&lat<=north&&inDistrict(lon,lat,rings[0])&&!rings.slice(1).some(r=>inDistrict(lon,lat,r)))return {id,name}
 }

 const params=new URLSearchParams({x:lon.toFixed(2),y:lat.toFixed(2),benchmark:'Public_AR_Current',vintage:'Current_Current',layers:'Counties',format:'json'})
 return cached('local-county:'+params.get('x')+':'+params.get('y'),86400000,async()=>{
  const data=await read('https://geocoding.geo.census.gov/geocoder/geographies/coordinates?'+params,3500)
  const county=data?.result?.geographies?.Counties?.[0]
  if(!/^\d{5}$/.test(county?.GEOID||''))return null
  return {id:county.GEOID,name:String(county.NAME||'').slice(0,100)}
 })
}
async function boundedLocalFeed(url){
 const u=new URL(url)
 if(u.protocol!=='https:'||u.username||u.password||u.port||!countyWordPattern.test(u.hostname))throw Error('Unsupported publisher feed')
 const response=await fetch(u.href,{redirect:'error',headers:{Accept:'application/rss+xml, application/xml, text/xml, */*','User-Agent':'LocalPulseScout/1.0 (local news reader)'},signal:AbortSignal.timeout(7800)})
 if(!response.ok||!response.body)throw Error('Publisher unavailable')
 const reader=response.body.getReader(), decoder=new TextDecoder(),max=900000
 let bytes=0,xml=''
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break
   bytes+=value.byteLength;if(bytes>max)throw Error('Publisher feed exceeds size limit')
   xml+=decoder.decode(value,{stream:true})
  }
  return xml+decoder.decode()
 }finally{if(bytes>max)void reader.cancel().catch(()=>{});else reader.releaseLock()}
}
async function countyPublisherNews(lat,lon,city=''){
 const county=await countyForLocalNews(lat,lon).catch(()=>null)
 const directory=county&&countyNewsDirectory[county.id]||[]
 if(!directory.length)return {county:county?.name||'',items:[],outlets:[],success:false,warnings:[]}
 // One request per distinct publisher, bounded by county. Never substitute another county.
 const unique=new Map()
 for(const row of directory){const host=countyFeedHost(new URL(row[1]));if(!unique.has(host))unique.set(host,row)}
 const key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'')
 const cityKey=key(city).slice(0,65)
 const score=([host,[name]])=>cityKey.length>2&&(key(host).includes(cityKey)||key(name).includes(cityKey))?1:0
 const providers=[...unique].sort((a,b)=>score(b)-score(a)).slice(0,7)
 const reads=await Promise.allSettled(providers.map(([host,[name,url]])=>cached('county-news:'+url,180000,async()=>{
  return parse(await boundedLocalFeed(url),name).flatMap(row=>{
   try{
    const page=new URL(row.url)
    if(page.protocol!=='https:'||page.username||page.password||page.port||countyFeedHost(page)!==host||row.time<Date.now()-604800000||row.time>Date.now()+3600000)return []
    const {body,image,...headline}=row
    return [{...headline,title:headline.title.slice(0,220)}]
   }catch{return []}
  }).slice(0,30)
 })))
 const items=merge(reads.map(x=>x.status==='fulfilled'?x.value:[]))
 return {county:county.name,items,outlets:providers.map(([,row],i)=>({name:row[0],status:reads[i].status==='fulfilled'?'connected':'unavailable'})),success:reads.some(x=>x.status==='fulfilled'),warnings:reads.some(x=>x.status==='rejected')?['Some local publisher feeds did not respond.']:[]}
}
