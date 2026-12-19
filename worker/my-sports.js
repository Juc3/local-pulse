// Publisher-attributed headline links, not copied article bodies.
const sportsNormalize=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const sportsDirectory=new Map(JSON.parse(files['/sports-topics.json']).map(x=>[sportsNormalize(x.label),x]))
function cleanSportsTopic(raw){
 const topic=String(raw??'').normalize('NFC').trim().replace(/\s+/g,' ')
 return /^[\p{L}\p{N} .’'&()+-]{2,70}$/u.test(topic)&&/\p{L}/u.test(topic)?topic:''
}
function sportsArticleLink(raw){
 try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}
}
export function sportsStoryMatches(title,terms){
 const normalized=' '+sportsNormalize(title)+' '
 return terms.some(term=>{const name=sportsNormalize(term);return !!name&&normalized.includes(' '+name+' ')})
}
async function mySportsNews(requested){
 const topics=[...new Map(requested.map(cleanSportsTopic).filter(Boolean).map(text=>[sportsNormalize(text),sportsDirectory.get(sportsNormalize(text))?.label||text])).values()].slice(0,8)
 const results=await Promise.all(topics.map(async topic=>{
  try{
   const known=sportsDirectory.get(sportsNormalize(topic))
   const terms=[topic,...(known?.aliases||[])]
   if(topic==='Athletics')terms[0]='MLB Athletics'
   const search=terms.map(x=>'"'+x+'"').join(' OR ')
   const url='https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q='+enc('('+search+') sports when:14d')
   const rows=await cached('followed-sports-v1:'+sportsNormalize(topic),300000,async()=>{
    const now=Date.now()
    return parse(await read(url,7000,false)).filter(row=>row.time>=now-14*86400000&&row.time<=now+300000&&sportsArticleLink(row.url)&&sportsStoryMatches(row.title,terms)).slice(0,14)
   })
   return {topic,available:true,rows}
  }catch{return {topic,available:false,rows:[]}}
 }))
 const unique=new Map()
 for(const {topic,rows} of results)for(const row of rows){
  const key=titleKey(row.title)
  if(!key)continue
  if(unique.has(key)){unique.get(key).topics.push(topic);continue}
  unique.set(key,{title:row.title,url:sportsArticleLink(row.url),source:row.source,time:row.time,category:'sports',topics:[topic]})
 }
 return {topics:results.map(({topic,available})=>({topic,available})),stories:[...unique.values()].sort((a,b)=>b.time-a.time).slice(0,36)}
}
