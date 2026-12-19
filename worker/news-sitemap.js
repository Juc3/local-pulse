// First-party publisher feeds and sitemaps. Never fetch user-supplied URLs.
const publishedNewsMaps=[
 ['Frederick','MD',39.4338,-77.4145,'DC News Now','https://www.dcnewsnow.com/news-sitemap.xml'],
 ['Hagerstown','MD',39.6404,-77.7201,'DC News Now','https://www.dcnewsnow.com/news-sitemap.xml'],
 ['Conway','AR',35.0778,-92.4697,'Log Cabin Democrat','https://www.thecabin.net/search/?f=rss&t=article','rss',['Faulkner County']],
 ['Conway','AR',35.0778,-92.4697,'UCA News','https://uca.edu/news/feed/','rss',[]],
 ['Conway','AR',35.0778,-92.4697,'KARK','https://www.kark.com/news-sitemap.xml'],
 ['New Braunfels','TX',29.6996,-98.1149,'KSAT','https://www.ksat.com/arc/outboundfeeds/news-sitemap/?outputType=xml'],
 ['New Braunfels','TX',29.6996,-98.1149,'Comal.News','https://comal.news/news-sitemap.xml'],
 ['Peoria','IL',40.7474,-89.6205,'Central Illinois Proud','https://www.centralillinoisproud.com/news-sitemap.xml'],
 ['New Haven','CT',41.3109,-72.9241,'News 8 WTNH','https://www.wtnh.com/news-sitemap.xml'],
 ['Lancaster','PA',40.042,-76.301,'WGAL News 8','https://www.wgal.com/sitemap_google_news.xml'],
]
function parseNewsSitemap(xml,source,host,now){
 const out=[]
 if(!/<urlset(?:\s|>)/i.test(xml))return out
 for(const m of xml.matchAll(/<url(?:\s[^>]*)?>([\s\S]*?)<\/url>/gi)){
  const row=m[1]
  if(!/<news:news(?:\s|>)/i.test(row))continue
  const field=name=>row.match(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+name+'>','i'))?.[1]?.trim()||''
  const title=decode(field('news:title')).replace(/<[^>]*>/g,'').trim().slice(0,220)
  const url=broadcastTarget(decode(field('loc')),host)
  const time=Date.parse(field('news:publication_date'))
  if(!title||!url||!Number.isFinite(time)||time<now-3*86400000||time>now+3600000)continue
  if(/\/(?:national|world|international|entertainment|sponsored)(?:[/-]|$)/i.test(url.pathname)||/\b(?:sponsored content|paid advertisement)\b/i.test(title))continue
  out.push({title,source,time,url:url.href,category:'news'})
 }
 return out
}
async function sitemapPublisherNews(lat,lon,radius,city,state){
 const cityKey=marketCityKey(city), stateKey=placeWords(state)
 if(!cityKey||!stateKey)return {items:[],outlets:[],success:false}
 const seen=new Set(), now=Date.now()
 const qualifier=new RegExp('\\b'+escapePlace(city.trim())+'\\s+(?:city|county)\\b','gi')
 const candidates=publishedNewsMaps.filter(row=>{
  const code=row[1], stateName=stateLabels.find(([n])=>n===code)?.[1]||code
  if(row[6]==='rss'&&marketCityKey(row[0])!==cityKey)return false
  if(![placeWords(code),placeWords(stateName)].includes(stateKey)||miles(lat,lon,row[2],row[3])>Math.min(55,Math.max(radius,12))||seen.has(row[5]))return false
  seen.add(row[5]);return true
 }).slice(0,4)
 const results=await Promise.all(candidates.map(async row=>{
  const [,,,,name,raw,kind='sitemap',areas=[]]=row,host=new URL(raw).hostname.replace(/^www\./,'')
  const target=broadcastTarget(raw,host)
  const rawFeed=await cached('publisher-news:'+raw,120000,()=>readStationRss(target,host,kind)).catch(()=>({status:'unavailable'}))
  let items=[]
  if(rawFeed.status==='ok'){
   const rows=kind==='rss'?parse(rawFeed.xml,name).filter(x=>{
    const link=broadcastTarget(x.url,host)
    return link&&link.pathname.startsWith('/news/')&&x.time>=now-3*86400000&&x.time<=now+3600000&&
      !/\/(?:national|world|international|entertainment|sponsored)(?:[/-]|$)/i.test(link.pathname)&&
      !/\b(?:sponsored content|paid advertisement)\b/i.test(x.title)
   }):parseNewsSitemap(rawFeed.xml,name,host,now)
   items=rows.filter(x=>{
    const text=kind==='rss'?x.title+' · '+(x.body||''):x.title
    const evidence=name==='UCA News'?text.replace(/\bConway Area Leadership Institute\b/gi,'Conway Leadership Institute'):text
    return localStoryEvidence({...x,title:evidence.replace(qualifier,city)},[city,...areas],city,state)
   }).slice(0,18)
  }
  return {name,status:items.length?'connected':rawFeed.status==='ok'?'empty':'unavailable',items}
 }))
 const items=merge(results.map(x=>x.items))
 return {items,outlets:results.map(({name,status})=>({name,status})),success:!!items.length}
}
