const memory=new Map()
async function cached(key,ttl,load){
 let hit=memory.get(key)
 if(hit?.until>Date.now())return hit.data
 const data=await load()
 if(memory.size>=100)memory.delete(memory.keys().next().value)
 memory.set(key,{until:Date.now()+ttl,data})
 return data
}
async function read(url,ms=8000,json=true){
 let r=await fetch(url,{headers:{Accept:json?(url.startsWith('https://api.weather.gov/')?'application/geo+json':'application/json'):'application/rss+xml, application/xml, */*','User-Agent':'LocalPulseScout/1.0 (personal news dashboard)'},signal:AbortSignal.timeout(ms)})
 if(!r.ok)throw Error('Source unavailable')
 return json?r.json():r.text()
}
const rad=Math.PI/180
export function miles(a,b,c,d){
 return 7917.52*Math.asin(Math.min(1,Math.sqrt(Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2)))
}
const enc=encodeURIComponent
async function discover(lat,lon,r){
 const query=`SELECT DISTINCT ?place ?placeLabel ?location ?dist ?pop ?web ?type WHERE {
 SERVICE wikibase:around { ?place wdt:P625 ?location . bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral ; wikibase:radius "${r*1.609344}" ; wikibase:distance ?dist . }
 VALUES ?type {wd:Q515 wd:Q3957 wd:Q532 wd:Q486972 wd:Q498162 wd:Q1093829 wd:Q1110794 wd:Q15284 wd:Q11032 wd:Q14350 wd:Q1616075 wd:Q192283 wd:Q1114515}
 ?place wdt:P31 ?type . OPTIONAL {?place wdt:P1082 ?pop} OPTIONAL {?place wdt:P856 ?web}
 SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
 } ORDER BY ?dist LIMIT 1800`
 const rows=(await read('https://query.wikidata.org/sparql?format=json&query='+enc(query),10500)).results.bindings
 const towns=new Map(),outlets=new Map()
 for(const x of rows){
  let name=x.placeLabel.value.split(',')[0],dist=Number(x.dist.value)/1.609344
  if(!name||/^Q\d+$/.test(name)||!(dist<=r))continue
  let media=/\/(Q11032|Q14350|Q1616075|Q192283|Q1114515)$/.test(x.type.value)
  let host=''
  try{host=new URL(x.web.value).hostname.replace(/^www\./,'')}catch{}
  let map=media?outlets:towns
  if(!map.has(name))map.set(name,{name,dist,host,pop:Number(x.pop?.value||0)})
 }
 return {towns:[...towns.values()],outlets:[...outlets.values()]}
}
const decode=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(#\d+|amp|apos|quot|lt|gt);/g,(_,k)=>k[0]==='#'?String.fromCharCode(+k.slice(1)):({amp:'&',apos:"'",quot:'"',lt:'<',gt:'>'})[k])
const titleKey=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const rssFields=Object.fromEntries(['source','title','link','pubDate','description','content:encoded'].map(k=>[k,new RegExp('<'+k+'(?: [^>]*)?>(.*?)</'+k+'>','s')]))
export function parse(xml,publisher,storyUrl,storyTitle){
 if(!/<channel[ >]/i.test(xml))throw Error('Invalid feed')
 const data=[]
 for(const item of xml.split('<item>').slice(1)){
  const field=k=>decode(item.match(rssFields[k])?.[1]||'').trim()
  let source=publisher||field('source'),title=field('title'),url=field('link'),time=Date.parse(field('pubDate'))
  if(!source||!title||!Number.isFinite(time)||!/^https:\/\//.test(url)||storyUrl&&storyUrl!==url)continue
  if(title.endsWith(' - '+source))title=title.slice(0,-source.length-3)
  if(storyTitle&&titleKey(storyTitle)!==titleKey(title))continue
  let category=/\b(traffic|crash|interstate|highway|detour|road|lane|bridge|closures?)\b/i.test(title)?'traffic':/\b(governor|mayor|council|elections?|county commission|zoning|budget|senate|ordinance)\b/i.test(title)?'government':/\b(schools?|library|outage|water|utility|utilities|community|police|sheriff|emergency|fire|parks?|festival)\b/i.test(title)?'public':'news'
  if(publisher==='KAIT 8'&&!/\(KAIT\)|Jonesboro|Paragould|Craighead|Region 8|Northeast Arkansas/i.test(item))continue
  if(/^(kait|kait8|kait 8|k8 news|kait-tv|kait8.com)$/i.test(source))source='KAIT 8'
  let image=publisher?decode(item.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url="(https:[^"]+)"/i)?.[1]||''):''
  if(!/\.(jpe?g|webp|png)(\?|$)/i.test(image))image=''
  const entry={title,source,time,url,category,image}
  if(publisher){
   const summary=field('description')
   if(storyUrl||storyTitle){
    const sourceBody=field('content:encoded'), full=feedText(sourceBody)
    if(!entry.image){
     const inline=sourceBody.match(/<img\b[^>]*\ssrc=["'](https:\/\/[^"']+)["']/i)?.[1]
     if(inline&&/\.(jpe?g|webp|png)(\?|$)/i.test(inline))entry.image=inline
    }
    entry.body=(full||feedText(summary)).slice(0,20000)
    entry.excerpt=!full
   }else{
    const body=feedText(summary).replace(/\s+/g,' ').trim()
    const points=body.length>320?Array.from(body):null
    entry.body=points?.length>320?points.slice(0,318).join('').trimEnd()+'…':body
   }
  }
  data.push(entry)
 }
 return data
}
export function merge(lists){
 const seen=new Set()
 return lists.flat().sort((a,b)=>b.time-a.time).filter(x=>{
  let key=x.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  if(!key||seen.has(key))return false
  seen.add(key);return true
 }).slice(0,600)
}
function feedText(input){
 return decode(input.replace(/<(script|style|noscript|figure)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  .replace(/<\/(?:p|div|blockquote|li|h[1-6])\s*>|<br\s*\/?>/gi,'\n\n')
  .replace(/<[^>]*>/g,'')).replace(/[\t \u00a0]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()
}
const feeds={
 kait:['KAIT 8','https://www.kait8.com/arc/outboundfeeds/rss/category/news/?outputType=xml'],
 nea:['NEA Report','https://neareport.com/feed/'],
 jrn:['Jonesboro Right Now','https://jonesbororightnow.com/news/feed/'],
 kbtx:['KBTX','https://www.kbtx.com/arc/outboundfeeds/rss/category/news/?outputType=xml'],
 wtaw:['WTAW','https://wtaw.com/feed/'],
 wrn:['White River Now','https://www.whiterivernow.com/feed/'],
 wreg:['WREG','https://wreg.com/feed/'],
 wmc:['Action News 5','https://www.actionnews5.com/arc/outboundfeeds/rss/category/news/?outputType=xml'],
 dvt:['Denverite','https://denverite.com/feed/'],
 cpr:['Colorado Public Radio','https://www.cpr.org/feed/'],
 ksdk:['KSDK 5 On Your Side','https://www.ksdk.com/feeds/syndication/rss/news/local'],
 kmov:['First Alert 4','https://www.firstalert4.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml'],
 stlpr:['St. Louis Public Radio','https://www.stlpr.org/news.rss']
}

// Only public metadata from an exact, verified publisher article URL.
async function publisherMetadata(id,story){
 try{
  const page=new URL(story.url)
  const host=page.hostname.replace(/^www\./,'')
  if(page.protocol!=='https:'||page.username||page.password||page.port||host!==new URL(feeds[id][1]).hostname.replace(/^www\./,'')||page.pathname.length<16||page.pathname.includes('%'))return ''
  if(!({'kait':/^\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+\/?$/i,'nea':/^\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+\/?$/i,'jrn':/^\/news\/\d+-[a-z0-9-]+\/?$/i})[id]?.test(page.pathname))return ''
  page.search='';page.hash=''
  return await cached('article-description:'+page.href,300000,async()=>{
   const rsp=await fetch(page.href,{redirect:'error',headers:{Accept:'text/html','User-Agent':'LocalPulseScout/1.0 (personal news dashboard)'},signal:AbortSignal.timeout(2300)})
   if(!rsp.ok||!rsp.headers.get('content-type')?.includes('text/html')||/noarchive|nosnippet/i.test(rsp.headers.get('x-robots-tag')||'')||!rsp.body)return ''
   const stream=rsp.body.getReader(),dec=new TextDecoder();let html='',size=0
   try{
    while(size<160000&&!/<\/head\b/i.test(html)){
     const {done,value}=await stream.read();if(done)break
     const count=Math.min(value.byteLength,160000-size)
     html+=dec.decode(value.subarray(0,count),{stream:true});size+=count
    }
   }finally{void stream.cancel().catch(()=>{})}
   const start=html.search(/<head(?:\s[^>]*)?>/i);if(start<0)return ''
   let head=html.slice(start);head=head.split(/<\/head\s*>|<body\b/i)[0].replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
   const meta={}
   for(const [tag] of head.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*'){0,2048}>/gi)){
    const attrs={}
    for(const m of tag.matchAll(/\s([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi))attrs[m[1].toLowerCase()]=m[2]??m[3]??m[4]
    const key=(attrs.property||attrs.name||'').toLowerCase()
    if(['robots','googlebot','og:description','description','og:type','og:image','og:image:secure_url','twitter:image'].includes(key)&&typeof attrs.content==='string')meta[key]=attrs.content
   }
   if(/noarchive|nosnippet|max-snippet\s*:\s*0/i.test([meta.robots,meta.googlebot].filter(Boolean).join(' ')))return ''
   const robots=[meta.robots,meta.googlebot,rsp.headers.get('x-robots-tag')].filter(Boolean).join(' ')
   const max=(robots.match(/max-snippet\s*:\s*(\d+)/i)||[])[1]
   const cap=Math.min(300,max===undefined?300:Number(max))
   const raw=feedText(meta['og:description']||meta.description||'').replace(/\s+/g,' ').trim()
   let description='',image=''
   if(cap>=35&&raw.length>=35&&titleKey(raw)!==titleKey(story.title)&&!/^(read more|sign in|subscribe|access denied)\b/i.test(raw)){
    description=raw.length<=cap?raw:raw.slice(0,cap-1).replace(/\s+\S*$/,'').trim()+'…'
   }
   if(!/noimageindex/i.test(robots)){
    for(const value of [meta['og:image:secure_url'],meta['og:image'],meta['twitter:image']]){
     if(!value||value.length>1600)continue
     try{
      const photo=new URL(decode(value),page),host=photo.hostname
      if(photo.protocol==='https:'&&!photo.port&&!photo.username&&!photo.password&&
         (host===page.hostname||host.endsWith('.'+page.hostname.replace(/^www\./,''))||
          host===page.hostname.replace(/^www\./,'')||/^(?:[a-z0-9-]+\.)*(?:arcpublishing\.com|sagacom\.com|wp\.com)$/.test(host))){
       photo.hash='';image=photo.href;break
      }
     }catch{}
    }
   }
   return {description,image}
  })
 }catch{return null}
}
const publisherXml=id=>cached('xml'+id,60000,()=>read(feeds[id][1],6500,false))
async function direct(id){
 const [name]=feeds[id]
 const rows=await cached('direct'+id,60000,async()=>{
  const result=parse(await publisherXml(id),name).filter(x=>x.time>=Date.now()-7*86400000).map(x=>({...x,publisher:id}))
  if(!result.length)throw Error('No recent entries')
  return result
 })
 return {name,items:rows}
}
const stateLabels='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|').map(x=>[x.slice(0,2),x.slice(3)])
const placeWords=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const escapePlace=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const ambiguousPlace=new Set(['bay','cash','bono','lake','orange','state','city','park','center','centre','central','hope','hector','success','welcome','fairview','springfield','madison','portland','salem','jackson','columbus','washington','richmond','newport','greenville','lexington','clinton','paris','london','boston','memphis'])
function localStoryEvidence(row,names,city,state){
 const raw=String(row?.title||'')
 if(!raw||/^(?:myspace|surfline)(?:\.com)?$/i.test(String(row.source||'').trim())||/\b(?:surf report|surf forecast|surf cams?)\b/i.test(raw))return false
 const title=placeWords(raw),current=placeWords(city)
 const target=stateLabels.find(([code,name])=>[code.toLowerCase(),placeWords(name)].includes(placeWords(state)))
 const otherStates=target?stateLabels.filter(x=>x!==target):[]
 return names.some(place=>{
  const word=placeWords(place)
  if(word.length<3||!(' '+title+' ').includes(' '+word+' '))return false
  const placeRx=word.split(' ').map(escapePlace).join('[\\s.]+')
  const isQualified=([code,name])=>new RegExp('\\b'+placeRx+'\\s*(?:,\\s*|\\s+)'+escapePlace(name)+'\\b','i').test(raw)||
   new RegExp('(?:^|[^A-Za-z])'+placeRx+'\\s*,\\s*'+code+'\\b','i').test(raw)||
   new RegExp('(?:^|[^A-Za-z])'+placeRx+'\\s+'+code+'\\b','i').exec(raw)?.[0].trim().endsWith(code)
  if(otherStates.some(isQualified))return false
  if(target&&isQualified(target))return true
  // Do not confuse Bay, AR with Bay Area or a place mention in a publisher's name.
  const whole=word.includes(' ')
  const strong=whole?word.length>=8:word.length>=(word===current?5:7)
  if(!strong||ambiguousPlace.has(word))return false
  return !new RegExp('\\b'+placeRx+'\\s+(?:bay|area|forecast|report)\\b','i').test(raw)||whole
 })
}
async function scan(lat,lon,r,city,state){
 const safe=s=>s.replace(/[^\p{L} .'-]/gu,'').trim().slice(0,65)
 const rss=q=>cached('rss'+q,60000,async()=>parse(await read('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q='+enc(q+' when:7d'),8500,false)))
 const exactQuery=safe(city)?'"'+safe(city)+'" '+safe(state):''
 const exact=exactQuery?rss(exactQuery).then(value=>({status:'fulfilled',value}),()=>({status:'rejected'})):null
 let warnings=[],area=await cached('a'+[lat,lon,r],43200000,()=>discover(lat,lon,r)).catch(()=>null)
 if(!area){warnings.push('Area directory unavailable. Coverage is limited.');area={towns:[],outlets:[]}}
 const {towns,outlets}=area
 if(miles(lat,lon,35.8423,-90.7043)<=r){
  if(!towns.some(t=>t.name==='Jonesboro'))towns.push({name:'Jonesboro',pop:80000,dist:miles(lat,lon,35.8423,-90.7043)})
  if(!state)state='Arkansas'
 }
 let names=[...new Set([city,...towns.slice(0,8).map(t=>t.name),...[...towns].sort((a,b)=>b.pop-a.pop).slice(0,12).map(t=>t.name)].filter(Boolean).map(safe).filter(Boolean))]
 if(!names.length)throw Error('Set a city to search')
 const townQueries=[]
 for(let i=0;i<names.length;i+=4)townQueries.push('('+names.slice(i,i+4).map(n=>'"'+n+'"').join(' OR ')+') '+safe(state))
 let hosts=[...new Set(outlets.map(x=>x.host).filter(h=>/^[a-z0-9.-]+$/i.test(h)))].slice(0,16)
 const outletQueries=[]
 for(let i=0;i<hosts.length;i+=4)outletQueries.push('('+hosts.slice(i,i+4).map(h=>'site:'+h).join(' OR ')+')')
 const queries=[{q:exactQuery||'"'+names[0]+'" '+safe(state),byOutlet:false},
  ...outletQueries.slice(0,2).map(q=>({q,byOutlet:true})),...townQueries.map(q=>({q,byOutlet:false}))].slice(0,6)
 const results=await Promise.all(queries.map(({q},i)=>i===0&&exact?exact:rss(q).then(value=>({status:'fulfilled',value}),()=>({status:'rejected'}))))
 let lists=results.map(x=>x.status==='fulfilled'?x.value:[]),ok=results.filter(x=>x.status==='fulfilled').length
 if(ok<results.length)warnings.push(ok?'Some searches timed out.':'Regional search unavailable.')
 const items=merge(lists.map(list=>list.filter(x=>localStoryEvidence(x,names,city,state))))
 return {towns,outlets,items,warnings,success:!!ok,queries:queries.length}
}
function inDistrict(x,y,ring){
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  let [a,b]=ring[i],[c,d]=ring[j]
  if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
 }
 return inside
}
async function civic(lat,lon,r){
 const near=miles(lat,lon,35.8423,-90.7043)
 const matches=regionData.districts.filter(([,ring])=>inDistrict(lon,lat,ring)).map(([name])=>name)
 let officials=[]
 for(const key of matches)if(regionData.reps[key])officials.push([key,...regionData.reps[key]])
 if(near<=r||near<8)regionData.council.forEach(([n,email],i)=>officials.push(['Jonesboro · Ward '+(1+Math.floor(i/2)),n,email]))
 return {ar:!!matches.length,near:near<=r||near<8,officials}
}
const clean=s=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim()
async function archive(city,state,lat,lon,r){
 const now=new Date(),year=now.getUTCFullYear(),from=Math.min(Date.UTC(year,0,1),now-93*86400000)
 let start=new Date(from).toISOString().slice(0,10),queries=[]
 let inArea=miles(lat,lon,35.8423,-90.7043)<r+18
 if(inArea)for(const path of ['jonesbororightnow.com/wp-json/wp/v2/news','neareport.com/wp-json/wp/v2/posts']){
  queries.push(cached(path+start,3600000,async()=>{
   let rows=[]
   for(let page=1;page<=4;page++){
    const data=await read('https://'+path+'?search=crash&per_page=100&_fields=date,link,title,content&after='+start+'T00:00:00&page='+page,7500)
    rows.push(...data.map(x=>({date:x.date.slice(0,10),url:x.link,title:clean(x.title.rendered),text:clean(x.content.rendered).slice(0,850)})))
    if(data.length<100)break
   }
   return rows
  }))
 }
 const place=(city+' '+state).replace(/[^a-zA-Z .-]/g,'').trim().slice(0,60)
 if(place)for(let m=from;m<now;m+=91*86400000){
  let q=place+' (crash OR collision) after:'+new Date(m-86400000).toISOString().slice(0,10)+' before:'+new Date(m+91*86400000).toISOString().slice(0,10)
  queries.push(cached(q,3600000,async()=>parse(await read('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q='+enc(q),8000,false)).map(x=>({date:new Date(x.time).toISOString().slice(0,10),title:x.title,url:x.url,text:''}))))
 }
 const result=await Promise.allSettled(queries),ok=result.filter(x=>x.status==='fulfilled')
 return {reports:ok.flatMap(x=>x.value),partial:ok.length<queries.length||!ok.length}
}
async function locateCross(q){
 if(!q||q.length>145||!q.includes('&'))return null
 let d=await read('https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine='+enc(q)+'&outFields=Addr_type&maxLocations=1&f=json',4800)
 let a=d.candidates?.[0]
 return a?.attributes?.Addr_type==='StreetInt'&&a.score>=95?{lat:a.location.y,lon:a.location.x,label:a.address.split(',')[0]}:null
}

// One bounded model grid around the selected area, reused by Mix and Clouds.
async function weatherSurface(lat,lon){
 const midLat=Math.round(lat*10)/10,midLon=Math.round(lon*10)/10
 const latStep=.2,lonStep=+(latStep/Math.max(.45,Math.cos(lat*Math.PI/180))).toFixed(3)
 if(Math.abs(midLat)>84||Math.abs(midLon)>178)return {points:[],latStep,lonStep,time:null}
 const cells=[]
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)cells.push({lat:+(midLat+y*latStep).toFixed(3),lon:+(midLon+x*lonStep).toFixed(3)})
 const key='wx-surface:'+midLat+':'+midLon
 return cached(key,10*60000,async()=>{
  const q=new URLSearchParams({latitude:cells.map(p=>p.lat).join(','),longitude:cells.map(p=>p.lon).join(','),current:'rain,showers,snowfall,cloud_cover,weather_code',timezone:'GMT'})
  const data=await read('https://api.open-meteo.com/v1/forecast?'+q,8500)
  if(!Array.isArray(data)||data.length!==cells.length)throw Error('Weather grid unavailable')
  const points=cells.flatMap((p,i)=>{
   const c=data[i]?.current
   if(!c)return []
   const rain=[c.rain,c.showers].some(x=>Number.isFinite(x)&&x>0),snow=Number.isFinite(c.snowfall)&&c.snowfall>0
   const freezing=[56,57,66,67].includes(c.weather_code)
   const cloud=Number.isFinite(c.cloud_cover)?c.cloud_cover:null
   return [{...p,cloud,mix:rain&&snow||freezing}]
  })
  return {points,latStep,lonStep,time:data[0]?.current?.time||null}
 })
}

// Only fixed tile services and valid XYZ coordinates are accepted.
async function tile(path){
 const match=/^\/api\/tiles\/(street|iem|iem-\d{12}|\d{10})\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.png$/.exec(path)
 if(!match)return new Response(null,{status:404})
 const [,provider,z,x,y]=match
 const street=provider==='street'
 if(+z>(street?18:10)||+x>=2**z||+y>=2**z)return new Response(null,{status:400})
 const xyz=z+'/'+x+'/'+y+'.png'
 let url
 if(street)url='https://tile.openstreetmap.org/'+xyz
 else if(provider==='iem')url='https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/'+xyz
 else if(provider.startsWith('iem-')){
  const t=provider.slice(4),iso=t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8)+'T'+t.slice(8,10)+':'+t.slice(10)+':00Z'
  const when=Date.parse(iso), now=Date.now()
  if(!Number.isFinite(when)||when>now||now-when>3*3600000||Number(t.slice(10))%5||+z>8)return new Response(null,{status:400})
  url='https://mesonet.agron.iastate.edu/c/tile.py/1.0.0/ridge::USCOMP-N0Q-'+t+'/'+xyz
 }else{
  if(Math.abs(Date.now()/1000-Number(provider))>14400||+z>7)return new Response(null,{status:400})
  url='https://tilecache.rainviewer.com/v2/radar/'+provider+'/256/'+xyz.slice(0,-4)+'/2/1_1.png'
 }
 const response=await fetch(url,{headers:{'User-Agent':'LocalPulseScout/1.1 (personal news dashboard)','Accept':'image/png'},signal:AbortSignal.timeout(7000)})
 if(!response.ok||!response.headers.get('content-type')?.startsWith('image/png'))return new Response(null,{status:502})
 return new Response(response.body,{headers:{'Content-Type':'image/png','Cache-Control':street?'private, max-age=604800':'private, max-age=180'}})
}

const decodeAsset=typeof Uint8Array.fromBase64==='function'
 ? body=>Uint8Array.fromBase64(body)
 : body=>{
  const decoded=atob(body), bytes=new Uint8Array(decoded.length)
  for(let i=0;i<decoded.length;i++)bytes[i]=decoded.charCodeAt(i)
  return bytes
 }
export default {async fetch(req,env={}){
 const u=new URL(req.url),p=u.pathname,q=u.searchParams
 if(p==='/api/restaurant-network-check'&&allowPlacesDemo&&req.method==='GET'){
  let outcome
  try{
   const response=await fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json','X-Goog-FieldMask':'places.id'},
    body:JSON.stringify({includedTypes:['restaurant'],maxResultCount:1,locationRestriction:{circle:{center:{latitude:35.84,longitude:-90.70},radius:1000}}}),
    signal:AbortSignal.timeout(6000)
   })
   const isJson=response.headers.get('content-type')?.includes('application/json')??false
   const data=isJson?await response.json().catch(()=>null):null
   const code=data?.error?.status
   outcome={status:response.status,json:isJson,googleStatus:['UNAUTHENTICATED','PERMISSION_DENIED','INVALID_ARGUMENT','RESOURCE_EXHAUSTED','UNAVAILABLE'].includes(code)?code:null}
  }catch(e){outcome={status:null,error:e?.name==='TimeoutError'?'timeout':'connection'}}
  return Response.json(outcome,{headers:{'Cache-Control':'no-store'}})
 }
 if(p==='/api/restaurant-demo-test'){
  const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
  const privateOrigin='https://local.test'
  if(!allowPlacesDemo||req.method!=='POST'||req.headers.get('origin')!==privateOrigin||!req.headers.get('oai-authenticated-user-id'))return reply({},403)
  if(req.headers.get('content-type')!=='application/json')return reply({},415)
  if(Number(req.headers.get('content-length'))>400)return reply({},413)
  try{
   if(!req.body)return reply({},400)
   // Bound the body even when Content-Length is absent; never log or echo the key.
   const reader=req.body.getReader(),decoder=new TextDecoder();let input='',bytes=0
   for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>400){await reader.cancel();return reply({},413)}input+=decoder.decode(value,{stream:true})}
   const {key,lat,lon}=JSON.parse(input+decoder.decode())
   if(typeof key!=='string'||!/^AIza[A-Za-z0-9_-]{35}$/.test(key)||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return reply({},400)
   return reply(await nearbyRatings({GOOGLE_PLACES_API_KEY:key},lat,lon,15))
  }catch(e){
   const code=e instanceof PlacesLookupError?e.code:'test_request_failed'
   console.warn('Private ratings test:',code)
   return reply({code},503)
  }
 }
 if(p==='/ratings-demo.html'||p==='/ratings-demo.js'){
  if(!allowPlacesDemo||req.method!=='GET'||!req.headers.get('oai-authenticated-user-id'))return new Response('Sign in to the private Local Pulse preview.',{status:403})
  return new Response(files[p],{headers:{'Content-Type':p.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
 }
 if(req.method!=='GET')return new Response(null,{status:405})
 if(p.startsWith('/api/')){
  const send=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
  try{
   if(p==='/api/world-news')return send(await worldNews())
   if(p==='/api/my-sports-news'){
    const topics=q.getAll('topic')
    if(topics.length>8||topics.some(t=>!cleanSportsTopic(t)))return send({error:'Invalid sports topics'},400)
    return send(await mySportsNews(topics))
   }
   if(p.startsWith('/api/tiles/'))return await tile(p)
   if(p==='/api/article'){
    const id=q.get('id'),url=q.get('url'),title=q.get('title')
    if(!Object.hasOwn(feeds,id)||(!url&&!titleKey(title||''))||url?.length>1600||title?.length>400)return send({},400)
    const xml=await publisherXml(id)
    const [story]=url?parse(xml,feeds[id][0],url):parse(xml,feeds[id][0],null,title)
    if(q.get('photo')==='1'){
     if(!story)return send({},404)
     const metadata=await publisherMetadata(id,story)
     return send({image:metadata?.image||''})
    }
    if(story&&(!story.body||titleKey(story.body)===titleKey(story.title))){
     story.body=''
     const {description}=await publisherMetadata(id,story)||{}
     if(description){story.body=description;story.excerpt=true;story.publisherDescription=true}
    }
    return story?send(story):send({},404)
   }
   if(p==='/api/publisher'){
    let id=q.get('id')
    if(!Object.hasOwn(feeds,id))return send({},404)
    try{let feed=await direct(id);console.info("Publisher",id,feed.items.length);return send(feed)}catch{console.warn("Publisher unavailable",id);return send({name:feeds[id][0],items:[]},503)}
   }
   if(p==='/api/place'){
    let s=q.get('q')?.trim().slice(0,100)
    if(!s)return send({},400)
    let [d]=await cached('loc'+s,43200000,()=>read('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=us&limit=1&addressdetails=1&q='+enc(s)))
    if(!d)return send({},404)
    return send({lat:+d.lat,lon:+d.lon,city:d.address.city||d.address.town||d.address.village||d.name,state:d.address.state||''})
   }
   let lat=Number(q.get('lat')),lon=Number(q.get('lon')),r=Number(q.get('radius'))
   if(!q.has('lat')||!q.has('lon')||!(Math.abs(lat)<=90&&Math.abs(lon)<=180&&Number.isInteger(r)&&r>=1&&r<=200))return send({},400)
   if(p==='/api/area-label'){
    const d=await cached('reverse-place:'+lat.toFixed(2)+','+lon.toFixed(2),86400000,()=>read('https://nominatim.openstreetmap.org/reverse?'+new URLSearchParams({format:'jsonv2',lat:lat.toFixed(2),lon:lon.toFixed(2),zoom:10,addressdetails:1}),3500))
    const a=d?.address||{}
    return send({city:a.city||a.town||a.village||a.municipality||'',state:a.state||''})
   }
   if(p==='/api/atmosphere')return send(await weatherStationForecast(lat,lon,q.get('provider')==='nws'))
   if(p==='/api/restaurants-nearby'){
    try{return send(await nearbyMappedRestaurants(lat,lon,r))}
    catch{return send({error:'Restaurant map data unavailable'},503)}
   }
   if(p==='/api/restaurant-status'){
    const mode=placesMode(env)
    return send({connected:mode!=='off',reviews:mode==='production',demo:mode==='demo'})
   }
   if(p==='/api/restaurant-ratings'){
    if(!placesEnabled(env))return send({error:'Google Places is not connected'},503)
    return send(await nearbyRatings(env,lat,lon,r))
   }
   if(p==='/api/restaurant-reviews'){
    if(!placesEnabled(env))return send({error:'Google Places is not connected'},503)
    if(placesMode(env)!=='production')return send({error:'Written reviews are not available in demo mode'},403)
    const id=q.get('id')
    if(!/^[A-Za-z0-9_-]{6,250}$/.test(id||''))return send({},400)
    return send(await placeReviewList(env,id))
   }
   if(p==='/api/local-events')return send(await eventsWithScout(lat,lon,r,q.get('city')||'',q.get('state')||''))
   if(p==='/api/weather-surface')return send(await weatherSurface(lat,lon))
   if(p==='/api/week')return send(await cached('week'+[lat,lon],900000,()=>read('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=7')))
   if(p==='/api/radar')return send(await cached('radar',240000,()=>read('https://api.rainviewer.com/public/weather-maps.json')))
   if(p==='/api/civic-directory')return send(await civicDirectory(lat,lon,q.get('city')||'',q.get('state')||''))
   if(p==='/api/civic')return send(await civic(lat,lon,r))
   if(p==='/api/cross')return send({cross:await locateCross(q.get('q'))})
   if(p==='/api/records')return send(await archive(q.get('city')||'',q.get('state')||'',lat,lon,r))
   if(p==='/api/locations')return send({pins:regionData.crashes.filter(x=>miles(lat,lon,x.lat,x.lon)<=r),cross:miles(lat,lon,35.8423,-90.7043)<r+18?regionData.cross:[]})
   let point=lat.toFixed(4)+','+lon.toFixed(4),nws='https://api.weather.gov/'
   if(p==='/api/alerts'){
    let d=await read(nws+'alerts/active?point='+point)
    return send(d.features.map(({properties:a})=>({title:a.event,body:a.headline||a.description,time:Date.parse(a.sent),expires:a.expires,url:'https://forecast.weather.gov/MapClick.php?lat='+lat+'&lon='+lon,category:'alerts',source:a.senderName||'NWS'})))
   }
   if(p==='/api/point'){
    let a=(await cached('pt'+point,43200000,()=>read(nws+'points/'+point))).properties
    let {city,state}=a.relativeLocation?.properties||{}
    return send({city,state,hourly:a.forecastHourly})
   }
   if(p==='/api/backup'){
    let w=(await read('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,wind_speed_10m,weather_code,is_day&temperature_unit=fahrenheit&wind_speed_unit=mph')).current
    let c=w.weather_code
    return send({temperature:w.temperature_2m,temperatureUnit:'F',isDaytime:w.is_day,shortForecast:c===0?'Clear':c<=3?'Cloudy':c<=48?'Fog':c>=95?'Thunderstorms':(c>=71&&c<=77)||c>=85?'Snow':'Rain',windSpeed:Math.round(w.wind_speed_10m)+' mph',backup:true})
   }
   if(p==='/api/weather'){
    let url=q.get('hourly')
    if(!url?.startsWith(nws+'gridpoints/'))return send({},400)
    return send((await read(url)).properties.periods[0])
   }
   if(p==='/api/news-agent'){
    if(q.get('kind')==='nearby-events'){
     const found=await localEvents(lat,lon,r)
     return send({...found,events:found.events.filter(e=>e.zone==='local'&&Number.isFinite(e.distance)&&e.distance<=r),sources:found.sources.filter(s=>s.zone==='local'),scope:'Calendar listings within the device radius'})
    }
    if(q.get('kind')==='local-sports')return send(await localTeamsForCity(q.get('city')||'',q.get('state')||'',q.get('refresh')==='1'))
    if(q.get('kind')==='events')return send(await eventsWithScout(lat,lon,r,q.get('city')||'',q.get('state')||''))
    if(q.get('kind')==='local-publishers')return send(await countyPublisherNews(lat,lon,q.get('city')||''))
    if(q.get('kind')==='sitemap-publishers')return send(await sitemapPublisherNews(lat,lon,r,q.get('city')||'',q.get('state')||''))
    if(q.get('kind')==='civic-updates')return send(await civicUpdates(lat,lon,q.get('city')||'',q.get('state')||''))
    if(q.get('kind')==='regional-backup')return send(await regionalNewsBackup(lat,lon,q.get('city')||'',q.get('state')||''))
    if(q.get('kind')==='scout-publishers')return send(await discoverPublisherArticles(lat,lon,r,q.get('city')||'',q.get('state')||''))
    if(q.get('kind')==='broadcast-publishers')return send(await broadcastPublisherNews(lat,lon,r,q.get('city')||'',q.get('state')||''))
    return send(await scan(lat,lon,r,q.get('city')||'',q.get('state')||''))
   }
   return send({},404)
  }catch{return send({error:'Service unavailable'},503)}
 }
 let path=p==='/'?'/index.html':p
 if(!Object.hasOwn(files,path))return new Response('Missing',{status:404})
 let ext=path.split('.').pop()
 return new Response(['png','jpg','ttf','woff2'].includes(ext)?decodeAsset(files[path]):files[path],{headers:{'Content-Type':({js:'text/javascript',css:'text/css',html:'text/html',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',ttf:'font/ttf',woff2:'font/woff2'})[ext]||'text/plain','Cache-Control':ext==='woff2'?'private, max-age=86400':'no-cache'}})
}}
