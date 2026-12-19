// Public headlines with publisher credit and the original links. Not a full-text mirror.
const worldFeeds=[
 ['BBC News','https://feeds.bbci.co.uk/news/world/rss.xml'],
 ['The Guardian','https://www.theguardian.com/world/rss'],
 ['PBS NewsHour','https://www.pbs.org/newshour/feeds/rss/world'],
 ['NPR','https://feeds.npr.org/1004/rss.xml'],
 ['DW','https://rss.dw.com/rdf/rss-en-world'],
 ['Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml',/^\/news\//],
 ['France 24','https://www.france24.com/en/rss',/^\/en\/(africa|americas|asia-pacific|europe|middle-east)\//],
 ['Google News World','https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en']
]
const worldStop=new Set('that this with from their about over into after before amid have says said will latest world news could would what when where which live updates update more than were against they while following'.split(' '))
function worldWords(s){return new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>x.length>3&&!worldStop.has(x)))}
const worldOrigin=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(breakingnews|worldnews|news|world)$/,'')
export function organizeWorld(rows,now=Date.now()){
 const groups=[]
 for(const row of rows.filter(r=>r.time<=now+300000&&r.time>=now-3*86400000).sort((a,b)=>Number(a.aggregated)-Number(b.aggregated)||a.order-b.order||b.time-a.time)){
  const words=worldWords(row.title), key=titleKey(row.title)
  if(!key)continue
  const cluster=groups.find(g=>{
   if(g.key===key)return true
   if(Math.abs(row.time-g.lead.time)>48*3600000)return false
   const overlap=[...words].filter(x=>g.words.has(x)).length
   return overlap>=3&&overlap/Math.max(words.size,g.words.size)>=.55
  })
  if(cluster){
   const publisher=worldOrigin(row.source)
   if(!cluster.sources.has(publisher))cluster.sources.set(publisher,{name:row.source,url:row.url})
   cluster.freshest=Math.max(cluster.freshest,row.time)
  }else groups.push({key,words,lead:row,sources:new Map([[worldOrigin(row.source),{name:row.source,url:row.url}]]),freshest:row.time})
 }
 const priority=g=>Math.min(4,g.sources.size-1)*7+Math.max(0,8-g.lead.order*.55)+Math.max(0,13-(now-g.freshest)/7200000)+(g.lead.aggregated?-5:0)
 return groups.sort((a,b)=>priority(b)-priority(a)||b.freshest-a.freshest).slice(0,32).map(g=>({
  title:g.lead.title,source:g.lead.source,url:g.lead.url,time:g.lead.time,category:'world',related:[...g.sources.values()].slice(1,4)
 }))
}
async function worldNews(){
 return cached('world-news-headlines-v1',300000,async()=>{
  const providers=await Promise.all(worldFeeds.map(async([name,url,path])=>{
   try{
    const raw=await read(url,4300,false)
    const isAggregate=name==='Google News World'
    const rows=parse(raw.replace(/<item\s[^>]*>/g,'<item>'),isAggregate?null:name).filter(r=>{
     try{
      const u=new URL(r.url)
      return u.protocol==='https:'&&!u.username&&!u.password&&(!path||path.test(u.pathname))
     }catch{return false}
    }).slice(0,isAggregate?30:18).map((r,order)=>({...r,order,aggregated:isAggregate}))
    return {name,rows,available:true}
   }catch{return {name,rows:[],available:false}}
  }))
  return {updated:Date.now(),providers:providers.map(p=>({name:p.name,available:p.available})),stories:organizeWorld(providers.flatMap(p=>p.rows))}
 })
}
