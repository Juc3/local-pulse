const eventMarkets={
 jonesboro:{name:'Jonesboro, AR',lat:35.8423,lon:-90.7043},
 paragould:{name:'Paragould, AR',lat:36.0584,lon:-90.4973},
 memphis:{name:'Memphis, TN',lat:35.1495,lon:-90.0490},
 collegeStation:{name:'College Station, TX',lat:30.6280,lon:-96.3344}
}
const eventCalendar='https://tourjonesboro.com/events/'
const redWolves='https://astateredwolves.com/sports/mens-basketball/schedule/2026-27'
const redWolvesWomen='https://astateredwolves.com/sports/wbball/schedule/'
const memphisCalendar='https://gotigersgo.com/calendar'
const eventTimeZone='America/Chicago'
const eventDayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:eventTimeZone,year:'numeric',month:'2-digit',day:'2-digit'})
function eventDay(t){const f=Object.fromEntries(eventDayFmt.formatToParts(t).map(p=>[p.type,p.value]));return f.year+'-'+f.month+'-'+f.day}
function eventEpoch(value){
 const v=String(value||'').replace(' ','T')
 if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d\d:\d\d)?)?$/.test(v))return NaN
 if(/(?:Z|[+-]\d\d:\d\d)$/.test(v))return Date.parse(v)
 const wall=Date.parse((v.includes('T')?v:v+'T00:00')+'Z')
 if(!Number.isFinite(wall))return NaN
 const tz=new Intl.DateTimeFormat('en-US',{timeZone:eventTimeZone,timeZoneName:'longOffset'}).formatToParts(wall).find(x=>x.type==='timeZoneName')?.value
 const m=tz?.match(/GMT([+-])(\d\d):(\d\d)/)
 return m?wall-(m[1]==='-'?-1:1)*(+m[2]*60+ +m[3])*60000:wall
}
const sportAliases=[
 ['football',/\b(?:american[- ]football|football|fb)\b/i],
 ['basketball',/\b(?:basketball|[mw]bball|[mw]bb)\b/i],
 ['baseball',/\b(?:baseball|bsb)\b/i],['softball',/\b(?:softball|sball)\b/i],
 ['soccer',/\b(?:soccer|[mw]soc|[mw]soccer)\b/i],['volleyball',/\b(?:volleyball|[mw]vball|wvball|wvb)\b/i],
 ['tennis',/\b(?:tennis|[mw]ten)\b/i],['golf',/\b(?:golf|[mw]golf)\b/i],
 ['track',/\b(?:track(?:[- &]+(?:and[- ]+)?field)?|cross[- ]country|[mw]?xc)\b/i],
 ['hockey',/\b(?:ice[- ]hockey|hockey)\b/i],['swimming',/\b(?:swimming|diving|swim)\b/i],
 ['bowling',/\bbowling\b/i]
]
export function inferEventSport({title='',url='',categories=''}) {
 let path=''
 try{path=new URL(url).pathname.replaceAll('_','-')}catch{}
 const sportPath=path.match(/^\/sports\/([^/]+)/i)?.[1]
 const newsSlug=path.match(/^\/news\/\d+\/\d+\/\d+\/([^/]+)/i)?.[1]
 const titlePrefix=title.split(/\bvs\.?\s/i)[0]
 for(const input of [sportPath,categories,titlePrefix,newsSlug]){
  if(!input)continue
  const found=sportAliases.filter(([,rx])=>rx.test(input))
  if(found.length===1)return found[0][0]
 }
 return null
}
const verifiedAsOf='2026-12-18'
const checkedEvents=[
 ['music','Dalanie Taylor at Abe’s Place','2026-12-19T19:00','2026-12-19T21:30','Abe’s Place','jonesboro','Free','Jonesboro A&P','https://tourjonesboro.com/event/dalanie-taylor-live-at-abes-place-december-19-2026-7pm/'],
 ['community','Scrooge The Musical','2026-12-19T19:00','2026-12-19T21:00','The Forum','jonesboro','','Jonesboro A&P','https://tourjonesboro.com/venue/the-forum/'],
 ['community','Scrooge The Musical','2026-12-20T14:00','2026-12-20T16:00','The Forum','jonesboro','','Jonesboro A&P','https://tourjonesboro.com/venue/the-forum/'],
 ['community','Christmas at the Park','2026-12-20T17:30','','Joe Mack Campbell Park','jonesboro','','Jonesboro A&P','https://tourjonesboro.com/series/christmas-at-the-park/'],
 ['community','Pre-K Sensory Playdate','2026-12-21T10:00','2026-12-21T11:00','Craighead County Jonesboro Public Library','jonesboro','','CCJPL','https://www.libraryinjonesboro.org/events/39810'],
 ['sports','Arkansas State men vs. Georgia Southern','2026-12-19T14:00','','First National Bank Arena','jonesboro','','Arkansas State Athletics',redWolves],
 ['sports','Arkansas State women vs. Southern Indiana','2026-12-22T17:00','','First National Bank Arena','jonesboro','','Arkansas State Athletics',redWolvesWomen],
 ['sports','Arkansas State men vs. Crowley’s Ridge','2026-12-22T19:30','','First National Bank Arena','jonesboro','','Arkansas State Athletics',redWolves],
 ['sports','Arkansas State women vs. James Madison','2026-12-30T19:00','','First National Bank Arena','jonesboro','','Arkansas State Athletics',redWolvesWomen],
 ['sports','Arkansas State men vs. App State','2027-01-07T19:00','','First National Bank Arena','jonesboro','','Arkansas State Athletics',redWolves],
 ['sports','Memphis women vs. Fisk','2026-12-20','','Elma Roane Fieldhouse','memphis','','Memphis Athletics','https://gotigersgo.com/game-center/20311'],
 ['result','Arkansas State men 83–53 South Alabama','2026-12-16','','First National Bank Arena','jonesboro','','Arkansas State Athletics','https://astateredwolves.com/news/2026/12/16/mens-basketball-a-state-opens-conference-play-with-commanding-83-53-victory-over-south-alabama.aspx']
].map(([type,title,start,end,venue,market,price,source,url])=>({type,title,start:eventEpoch(start),end:end?eventEpoch(end):null,hasTime:start.includes('T'),venue,market,price,source,url,checked:verifiedAsOf,
 ...(type==='sports'||type==='result'?{sport:url==='https://gotigersgo.com/game-center/20311'?'basketball':inferEventSport({title,url})}:{})}))
const openingNotices=[{type:'opening',title:'Tropical Smoothie Café',venue:'2700 W. Kingshighway',market:'paragould',timing:'Planned for 2027 · date not announced',source:'NEA Report · LRG Commercial announcement',url:'https://neareport.com/2026/12/14/tropical-smoothie-cafe-plans-to-open-in-paragould-in-2027/',checked:verifiedAsOf,reviewBy:'2027-02-01'},
 {type:'opening',title:'Walk-On’s Sports Bistreaux',venue:'Jonesboro location',market:'jonesboro',openingStatus:'recent',timing:'Opening reported October 26, 2026',source:'Jonesboro Right Now · ribbon cutting coverage',url:'https://jonesbororightnow.com/news/268862-walk-ons-sports-bistreaux-celebrates-grand-opening-of-jonesboro-restaurant/',checked:verifiedAsOf,reviewBy:'2026-12-25'}]
function eventText(v){return String(v??'').replace(/<[^>]*>/g,'').replace(/&amp;/gi,'&').replace(/&#0*39;|&apos;|&#8217;/gi,'’').replace(/&quot;|&#0*34;/gi,'"').replace(/&nbsp;/gi,' ').replace(/\\[nN]/g,' ').replace(/\\([,;\\])/g,'$1').trim().slice(0,150)}
function eventLink(v,host){try{const u=new URL(v);return u.protocol==='https:'&&(u.hostname===host||u.hostname==='www.'+host)?u.href:null}catch{return null}}
// Exact matchups checked on the official venue's Ticketmaster page or
// University of Memphis Athletics' ticket office. No price or inventory claims.
const confirmedSportsTickets=[
 ['jonesboro','2026-12-19','georgia southern','men','https://www.ticketmaster.com/event/1B00654FDB2E67C7'],
 ['jonesboro','2026-12-22','southern indiana','women','https://www.ticketmaster.com/event/1B00654FDF0974EA'],
 ['jonesboro','2026-12-22','crowley s ridge','men','https://www.ticketmaster.com/event/1B00654FDB3367D3'],
 ['jonesboro','2026-12-30','james madison','women','https://www.ticketmaster.com/event/1B00654FDF0E74ED'],
 ['jonesboro','2027-01-07','app state','men','https://www.ticketmaster.com/event/1B00654FDAE166A3'],
 ['memphis','2026-12-20','fisk','women','https://gotigersgo.evenue.net/event/WB26/WBK8',eventEpoch('2026-12-20T14:00')]
]
function officialSportsTicketUrl(input,market){
 try{
  const url=new URL(input)
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null
  if(market==='jonesboro'&&['ticketmaster.com','www.ticketmaster.com'].includes(url.hostname)){
   const id=url.pathname.match(/\/event\/([0-9a-f]{16})\/?$/i)?.[1]
   return id?'https://www.ticketmaster.com/event/'+id.toUpperCase():null
  }
  if(market==='memphis'&&url.hostname==='gotigersgo.evenue.net'&&/^\/event\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(url.pathname))return url.origin+url.pathname
 }catch{}
 return null
}
export function sportsTicketLink(e,at){
 if(e.type!=='sports'||!Number.isFinite(e.start))return null
 const day=eventDay(e.start)
 if(e.hasTime?e.start<=at:day<eventDay(at))return null
 const teams=String(e.title).toLowerCase().replace(/[’']/g,' ').replace(/[^a-z0-9]+/g,' ').trim()
 const matchup=confirmedSportsTickets.find(([market,date,opponent,team])=>e.market===market&&date===day&&(' '+teams+' ').includes(' '+opponent+' ')&&
  (team==='women'?/\b(?:women|womens|wbball)\b/.test(teams):/\b(?:men|mens|mbball)\b/.test(teams)))
 if(matchup?.[5]&&matchup[5]<=at)return null
 return officialSportsTicketUrl(e.listedTickets,e.market)||matchup?.[4]||null
}
function calendarTickets(fields,market){
 const description=String(fields.DESCRIPTION||'').replace(/\\[nN]/g,'\n')
 const label=description.match(/(?:^|\n)\s*(?:buy tickets|tickets)\s*:\s*(https:\/\/[^\s<>]+)/i)?.[1]
 return [fields['X-TICKETS-URL'],fields['X-TICKET-URL'],label].map(value=>officialSportsTicketUrl(value,market)).find(Boolean)||null
}
function tourRows(data){
 if(!Array.isArray(data?.events))throw Error('Tourism feed unavailable')
 return data.events.flatMap(e=>{
  const title=eventText(e.title),venue=Array.isArray(e.venue)?e.venue[0]:e.venue
  if(!title||e.status&&e.status!=='publish'||!/^Jonesboro$/i.test(eventText(venue?.city)))return []
  // Sports use the team schedule as authority; do not surface conflicting tip-off times.
  const categories=(e.categories||[]).map(c=>c.name).join(' ')
  if(/\b(sports|basketball|shooting|football)\b/i.test(categories+' '+title))return []
  const start=eventEpoch(e.utc_start_date?e.utc_start_date.replace(' ','T')+'Z':e.start_date)
  const end=eventEpoch(e.utc_end_date?e.utc_end_date.replace(' ','T')+'Z':e.end_date)
  const url=eventLink(e.url,'tourjonesboro.com')
  if(!url||!Number.isFinite(start))return []
  return [{type:/\b(music|concert|karaoke|live at)\b/i.test(categories+' '+title)?'music':'community',title,start,end:Number.isFinite(end)?end:null,hasTime:!e.all_day,venue:eventText(venue.venue)||'Jonesboro',market:'jonesboro',price:eventText(e.cost),source:'Jonesboro A&P',url}]
 })
}
function sportsIcs(raw,{host,market,city,source,link}){
 if(!/^BEGIN:VCALENDAR/m.test(raw))throw Error('Sports calendar unavailable')
 const ics=raw.replace(/\r?\n[ \t]/g,'').replace(/\r/g,'')
 const date=(value)=>{
  const m=value?.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/)
  return m?eventEpoch(m[1]+'-'+m[2]+'-'+m[3]+(m[4]?'T'+m[4]+':'+m[5]+':'+m[6]+(m[7]||''):'')):NaN
 }
 return [...ics.matchAll(/BEGIN:VEVENT\n([\s\S]*?)\nEND:VEVENT/g)].slice(0,1200).flatMap(([,item])=>{
  const f={}
  for(const line of item.split('\n')){const i=line.indexOf(':');if(i>0)f[line.slice(0,i).split(';')[0]]=line.slice(i+1)}
  const title=eventText(f.SUMMARY),venue=eventText(f.LOCATION),start=date(f.DTSTART),end=date(f.DTEND)
  if(!title||!venue.toLowerCase().includes(city.toLowerCase())||!/\bvs\.?\s/i.test(title)||!Number.isFinite(start)||/CANCELLED/i.test(f.STATUS||'')||f.RRULE)return []
  const url=eventLink(f.URL,host)||link
  return [{type:'sports',sport:inferEventSport({title,url,categories:eventText(f.CATEGORIES)}),title,venue,start,end:Number.isFinite(end)?end:null,hasTime:String(f.DTSTART).includes('T'),market,source,url,listedTickets:calendarTickets(f,market),price:''}]
 })
}
const collegeStationCalendar='https://visit.cstx.gov/events/'
const tamuCalendarHost='localist.marcomm.tamu.edu'
const tamuCalendar='https://'+tamuCalendarHost+'/'
function collegeStationRows(data){
 if(!Array.isArray(data?.events))throw Error('Invalid event calendar')
 const zone=eventMarkets.collegeStation
 return data.events.slice(0,100).flatMap(({event:e}={})=>{
  if(!e||e.canceled||e.cancelled||e.visibility&&e.visibility!=='public')return []
  const title=eventText(e.title), venue=eventText(e.location_name), address=eventText(e.address)
  const url=eventLink(e.localist_url,tamuCalendarHost)
  const rawLat=e.geo?.latitude,rawLon=e.geo?.longitude
  const la=Number(rawLat),lo=Number(rawLon),hasPoint=rawLat!=null&&rawLat!==''&&rawLon!=null&&rawLon!==''&&Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180
  const inArea=hasPoint?miles(zone.lat,zone.lon,la,lo)<20:/\b(?:College Station|Bryan)\b/i.test(address)
  if(!title||!url||!inArea||!venue||!Array.isArray(e.event_instances))return []
  const labels=Object.values(e.filters||{}).flat().map(x=>eventText(x?.name)).join(' ')
  const candidates=title+' '+labels
  const type=/\b(?:athletics|sports|basketball|football|baseball|volleyball|softball|soccer|vs\.?)\b/i.test(candidates)?'sports':/\b(?:music|concert|recital)\b/i.test(candidates)?'music':'community'
  return e.event_instances.slice(0,40).flatMap(({event_instance:x}={})=>{
   if(!x||x.canceled||x.cancelled)return []
   const start=eventEpoch(x.start),end=eventEpoch(x.end)
   if(!Number.isFinite(start))return []
   return [{title,type,start,end:Number.isFinite(end)?end:null,hasTime:!x.all_day&&!e.all_day&&/T/.test(x.start),
    venue,market:'collegeStation',source:'Texas A&M University Events',url,price:'',
    ...(hasPoint?{eventPoint:[la,lo]}:{}),...(type==='sports'?{sport:inferEventSport({title,categories:labels})}:{})}]
  })
 })
}
export async function localEvents(lat,lon,r,at=Date.now()){
 const maxDistance=Math.max(r,100),sources=[]
 const selected=new Map(Object.entries(eventMarkets).map(([id,m])=>[id,miles(lat,lon,m.lat,m.lon)]))
 const use=id=>selected.get(id)<=maxDistance
 const sports=[
  {host:'astateredwolves.com',market:'jonesboro',city:'Jonesboro',source:'Arkansas State Athletics',link:'https://astateredwolves.com/calendar'},
  {host:'gotigersgo.com',market:'memphis',city:'Memphis',source:'Memphis Athletics',link:memphisCalendar}
 ]
 const incoming=[]
 if(use('collegeStation')){
  const start=eventDay(at)
  const q=new URLSearchParams({start,days:'31',pp:'100'})
  incoming.push(['Texas A&M University Events',tamuCalendar,()=>cached('lp-event-tamu:'+start,720000,async()=>collegeStationRows(await read('https://'+tamuCalendarHost+'/api/2/events?'+q,5500)))])
  sources.push({name:'Visit College Station events calendar',url:collegeStationCalendar,status:'browse official calendar'})
 }
 if(use('jonesboro'))incoming.push(['Jonesboro A&P',eventCalendar,()=>cached('lp-event-tour:'+eventDay(at),720000,async()=>tourRows(await read('https://tourjonesboro.com/wp-json/tribe/events/v1/events?per_page=30&start_date='+eventDay(at),4200)))])
 for(const s of sports)if(use(s.market))incoming.push([s.source,s.link,()=>cached('lp-event-sport:'+s.host,720000,async()=>sportsIcs(await read('https://'+s.host+'/calendar.ashx/calendar.ics',4200,false),s))])
 const live=(await Promise.all(incoming.map(async([name,url,load])=>{
  try{const list=await load();return {name,url,status:'connected',list}}catch{return {name,url,status:'unavailable',list:[]}}
 })))
 for(const s of live)sources.push({name:s.name,url:s.url,status:s.status})
 if(use('jonesboro'))sources.push({name:'Craighead County Jonesboro Public Library',url:'https://www.libraryinjonesboro.org/events/',status:'checked listings'})
 const nowDay=eventDay(at), upper=at+31*86400000
 const seen=new Set(), passed=[]
 for(const e of [...live.flatMap(s=>s.list),...checkedEvents]){
  if(!use(e.market)||e.start>upper)continue
  if(e.type==='result'?(at-e.start>10*86400000):(!e.hasTime?eventDay(e.start)<nowDay:((e.end??e.start+2*3600000)<at)))continue
  const norm=e.title.toLowerCase().replace(/[^a-z0-9]+/g,' ')
  const key=[e.market,e.type,e.start,norm].join('|')
  if(seen.has(key))continue;seen.add(key);passed.push(e)
 }
 const results=[]
 for(const e of [...passed,...openingNotices.filter(o=>use(o.market)&&o.reviewBy>=nowDay)]){
  const d=e.eventPoint?miles(lat,lon,...e.eventPoint):selected.get(e.market), market=eventMarkets[e.market]
  if(d>maxDistance)continue
  const {listedTickets,eventPoint,...entry}=e, ticketUrl=sportsTicketLink(e,at)
  results.push({...entry,...(ticketUrl?{ticketUrl}:{}),city:market.name,zone:d<=r?'local':'drive',distance:Math.round(d),distanceKind:e.eventPoint?'venue, straight line':'city center, straight line'})
 }
 results.sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
 return {events:results.slice(0,90),sources,scope:'Calendars near the selected area',timeZone:eventTimeZone,verifiedAsOf,limited:sources.some(s=>s.status==='unavailable')||!incoming.length,hasCalendarSources:incoming.length>0}
}
