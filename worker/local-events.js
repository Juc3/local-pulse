const eventMarkets={
 jonesboro:{name:'Jonesboro, AR',lat:35.8423,lon:-90.7043},
 paragould:{name:'Paragould, AR',lat:36.0584,lon:-90.4973},
 memphis:{name:'Memphis, TN',lat:35.1495,lon:-90.0490},
 batesville:{name:'Batesville, AR',lat:35.7698,lon:-91.6400},
 denver:{name:'Denver, CO',lat:39.7392,lon:-104.9903},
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
const kamuCalendarHost='calendar.tamu.edu'
const kamuCalendar='https://kamu.tamu.edu/news-events/community-calendar/'
const kamuEvents='https://'+kamuCalendarHost+'/live/json/events/group/KAMU%20Community%20Calendar'
function collegeStationRows(data){
 if(!Array.isArray(data))throw Error('Invalid community calendar')
 const zone=eventMarkets.collegeStation
 return data.slice(0,1000).flatMap(e=>{
  if(!e||e.is_canceled||e.is_online&&!e.location) return []
  const title=eventText(e.title),place=eventText(e.location),venue=eventText(e.location_title)||place
  const url=eventLink(e.url,kamuCalendarHost)
  const la=Number(e.location_latitude),lo=Number(e.location_longitude)
  const hasPoint=!!(e.location_latitude&&e.location_longitude)&&Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180
  const addressMatch=place.match(/\b(College Station|Bryan)\s*,?\s+(?:TX|Texas)\b/i)
  const inArea=hasPoint?miles(zone.lat,zone.lon,la,lo)<20:!!addressMatch
  const start=eventEpoch(e.date_iso),end=eventEpoch(e.date2_iso)
  if(!title||!url||!venue||!inArea||!Number.isFinite(start))return []
  const candidates=title+' '+eventText(e.event_types)
  const sport=inferEventSport({title,categories:candidates})
  const type=sport||/\b(?:athletics|sports|equestrian)\b/i.test(candidates)?'sports':/\b(?:live music|music|concert|recital|symphony|orchestra)\b/i.test(candidates)?'music':'community'
  return [{title,type,start,end:Number.isFinite(end)&&end>=start?end:null,hasTime:!e.is_all_day&&!!e.date_time,
   venue,market:'collegeStation',source:'KAMU Community Calendar',url,price:eventText(e.cost),
   ...(addressMatch?{eventCity:/^bryan$/i.test(addressMatch[1])?'Bryan, TX':'College Station, TX'}:{}),
   ...(hasPoint?{eventPoint:[la,lo]}:{}),...(sport?{sport}:{})}]
 })
}
const libraryBCS={name:'Bryan + College Station Public Library',market:'collegeStation',link:'https://tockify.com/bcslibrary',url:'https://tockify.com/api/feeds/ics/bcslibrary'}
const libraryMph={name:'Memphis Public Libraries',market:'memphis',link:'https://memphis.librarycalendar.com/events/upcoming'}
const cityDenver={name:'City and County of Denver',market:'denver',link:'https://www.denvergov.org/Events-directory'}
const libraryBates={name:'Independence County Library',market:'batesville',link:'https://indcolib.com/events/',url:'https://indcolib.com/wp-json/tribe/events/v1/events?per_page=30'}
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
function eventDateParts(year,month,day){
 const i=months.indexOf(month.toLowerCase().slice(0,3))
 return i<0?'':year+'-'+String(i+1).padStart(2,'0')+'-'+day.padStart(2,'0')
}
function bcsLibraryRows(raw){
 if(!/^BEGIN:VCALENDAR/m.test(raw))throw Error('Invalid library calendar')
 const ics=raw.replace(/\r?\n[ \t]/g,'').replace(/\r/g,'')
 return [...ics.matchAll(/BEGIN:VEVENT\n([\s\S]*?)\nEND:VEVENT/g)].slice(0,1000).flatMap(([,item])=>{
  const f={}
  for(const line of item.split('\n')){const i=line.indexOf(':');if(i>0)f[line.slice(0,i).split(';')[0]]=line.slice(i+1)}
  const date=v=>eventEpoch(v?.replace(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/,(_,y,m,d,h,n,s,z)=>y+'-'+m+'-'+d+(h?'T'+h+':'+n+':'+s+(z||''):'')))
  const venue=eventText(f.LOCATION),title=eventText(f.SUMMARY),start=date(f.DTSTART),end=date(f.DTEND)
  const eventCity=/\bBryan\s*,\s*TX\b/i.test(venue)?'Bryan, TX':/\bCollege Station\s*,\s*TX\b/i.test(venue)?'College Station, TX':''
  const url=eventLink(f.URL,'tockify.com')
  if(!eventCity||!url?.startsWith('https://tockify.com/bcslibrary/detail/')||!title||!Number.isFinite(start)||f.CLASS==='PRIVATE'||f.STATUS==='CANCELLED'||f.RRULE)return []
  return [{title,type:'community',start,end:Number.isFinite(end)?end:null,hasTime:/T/.test(f.DTSTART),venue,eventCity,market:libraryBCS.market,source:libraryBCS.name,url,price:''}]
 })
}
function memphisLibraryRows(raw){
 if(!raw.includes('lc-event__link'))throw Error('Invalid Memphis library calendar')
 return [...raw.matchAll(/<a\s+aria-label="([^"]+)"\s+href="(\/event\/[a-z\d-]+)"[^>]*class="lc-event__link"[^>]*>([\s\S]*?)<\/a>/gi)].slice(0,120).flatMap(([,label,path,heading])=>{
  const m=label.match(/ on \w+, (\w+) (\d{1,2}), (\d{4}) @ (\d{1,2}):(\d{2})(am|pm)\s*-\s*(.*)$/i)
  const title=eventText(heading)
  if(!m||!title||/cancelled|canceled|virtual|online/i.test(title+' '+m[7]))return []
  const [,month,day,year,h,min,mer,where]=m,venue=eventText(where)
  const start=eventEpoch(eventDateParts(year,month,day)+'T'+String(+h%12+(mer.toLowerCase()==='pm'?12:0)).padStart(2,'0')+':'+min)
  if(!venue||!Number.isFinite(start))return []
  return [{type:'community',title,start,end:null,hasTime:true,venue,market:libraryMph.market,source:libraryMph.name,url:'https://memphis.librarycalendar.com'+path,price:''}]
 })
}
function denverRows(raw){
 if(!raw.includes('list-item-block-date'))throw Error('Invalid Denver calendar')
 return [...raw.matchAll(/<article>([\s\S]*?)<\/article>/gi)].slice(0,80).flatMap(([,row])=>{
  const field=key=>row.match(new RegExp('class="'+key+'"[^>]*>([^<]+)<','i'))?.[1]?.trim()
  const title=eventText(field('list-item-title'))
  const date=eventDateParts(field('part-year')||'',field('part-month')||'',field('part-date')||'')
  const url=eventLink(row.match(/href="([^"]+)"/i)?.[1],'denvergov.org')
  // The listing only supplies dates. Anchor at local midday and don't display a made-up time.
  const start=Date.parse(date+'T12:00:00-07:00')
  if(!date||!Number.isFinite(start)||!url||!title||/\b(?:virtual|cancelled|canceled|survey)\b/i.test(title))return []
  return [{type:'community',title,start,end:null,hasTime:false,venue:'',market:cityDenver.market,source:cityDenver.name,url,price:''}]
 })
}
function batesvilleLibraryRows(data){
 if(!Array.isArray(data?.events))throw Error('Invalid Batesville library calendar')
 return data.events.flatMap(e=>{
  const v=Array.isArray(e.venue)?e.venue[0]:e.venue
  const title=eventText(e.title),url=eventLink(e.url,'indcolib.com'),start=eventEpoch(e.start_date),end=eventEpoch(e.end_date)
  if(!title||!url||!Number.isFinite(start)||String(v?.city||'').trim().toLowerCase()!=='batesville'||e.status&&e.status!=='publish')return []
  return [{type:'community',title,start,end:Number.isFinite(end)?end:null,hasTime:!e.all_day,venue:eventText(v.venue),market:libraryBates.market,source:libraryBates.name,url,price:eventText(e.cost)}]
 })
}
const bryanCalendar={name:'Destination Bryan',market:'collegeStation',link:'https://www.destinationbryan.com/events/'}
function bryanRows(raw,at){
 if(!raw.includes('card__date-heading'))throw Error('Destination Bryan calendar unavailable')
 const year=Number(eventDay(at).slice(0,4))
 return raw.split('class="card__heading"').slice(1,65).flatMap(card=>{
  const url=eventLink(card.match(/href="([^"]+)"/i)?.[1],'destinationbryan.com')
  const title=eventText(card.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1])
  const where=eventText(card.match(/class="card__address"[^>]*>([\s\S]*?)<\/p>/i)?.[1])
  const rawDate=eventText(card.match(/class="card__date-heading"[^>]*>([^<]+)</i)?.[1])
  const m=rawDate.match(/^(\w+) (\d{1,2})\b/)
  const eventCity=/\bBryan\s*,?\s+TX\b/i.test(where)?'Bryan, TX':/\bCollege Station\s*,?\s+TX\b/i.test(where)?'College Station, TX':''
  if(!m||!title||!url||!eventCity||/\bcancel(?:led|ed)\b/i.test(title))return []
  let start=eventEpoch(eventDateParts(String(year),m[1],m[2]))
  if(start<at-180*86400000)start=eventEpoch(eventDateParts(String(year+1),m[1],m[2]))
  if(!Number.isFinite(start))return []
  return [{type:/\b(?:concert|music|recital|symphony)\b/i.test(title)?'music':'community',title,start,end:null,hasTime:false,venue:where,eventCity,market:bryanCalendar.market,source:bryanCalendar.name,url,price:''}]
 })
}
function batesvilleFrontPage(raw){
 if(!raw.includes('class="events-list"'))throw Error('Library calendar unavailable')
 return [...raw.matchAll(/class="event-content"[^>]*>\s*<h6>([^<]+)<\/h6>\s*<p>(\d{1,2}) (\w+) (\d{4})<\/p>/gi)].flatMap(([,title0,day,month,year])=>{
  const title=eventText(title0),start=eventEpoch(eventDateParts(year,month,day))
  if(!title||!Number.isFinite(start)||/\b(cancel(?:led|ed)|closed)\b/i.test(title))return []
  return [{type:'community',title,start,end:null,hasTime:false,venue:'',market:libraryBates.market,source:libraryBates.name,url:'https://indcolib.com/events-calender/',price:''}]
 })
}
const denverGardens={name:'Denver Botanic Gardens',market:'denver',link:'https://www.botanicgardens.org/events/public-events'}
function gardenRows(raw){
 if(!raw.includes('field--name-field-date-general'))throw Error('Invalid garden calendar')
 const entries=new Map()
 for(const [,json] of raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)){
  try{const e=JSON.parse(json);if(e['@type']==='Event'&&/EventScheduled$/.test(e.eventStatus||''))entries.set(eventText(e.name),e)}catch{}
 }
 return [...raw.matchAll(/<h3>\s*<a href="(\/events\/public-events\/[a-z\d-]+)"[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<\/a>\s*<\/h3>\s*<div class="node-meta">([\s\S]*?)<\/div>\s*<div class="clearfix/gi)].flatMap(([,path,n,meta])=>{
  const title=eventText(n),e=entries.get(title)
  const date=eventText(meta.match(/field--name-field-date-general[^>]*>([^<]+)</i)?.[1])
  const venue=eventText(meta.match(/class="field field--location"[^>]*>([^<]+)</i)?.[1])
  // York Street is the Denver venue. Other campuses aren't attributed to Denver.
  if(!e||!date||!/^York Street$/i.test(venue))return []
  const start=Date.parse(e.startDate+'Z'),end=Date.parse(e.endDate+'Z')
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return []
  return [{type:'community',title,start,end,hasTime:false,multiDay:true,timing:date,venue:'Denver Botanic Gardens, York Street',market:denverGardens.market,source:denverGardens.name,url:'https://www.botanicgardens.org'+path,price:''}]
 })
}
const discoveredCalendar={name:'Analog public events',url:'https://analog.directory/',market:'discovered'}
const discoverySlug=/^[a-z0-9][a-z0-9-]{0,119}$/
function isoEventTime(raw){
 return typeof raw==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(raw)?Date.parse(raw):NaN
}
function discoveredEventRows(e,rows,{lat,lon,r,at}){
 return rows.slice(0,18).flatMap(x=>{
  if(!x||x.status&&x.status!=='scheduled')return []
  const p=x.location||e.location,la=Number(p?.latitude),lo=Number(p?.longitude)
  if(p?.mode!=='in_person'||p.country!=='US'||p.latitude==null||p.longitude==null||!Number.isFinite(la)||!Number.isFinite(lo)||Math.abs(la)>90||Math.abs(lo)>180||miles(lat,lon,la,lo)>r)return []
  const title=eventText(e.title),venue=eventText(p.placeName||p.formatted||p.address),eventCity=eventText([p.city,p.state].filter(Boolean).join(', '))
  const start=isoEventTime(x.startsAt),end=isoEventTime(x.endsAt)
  if(!title||!venue||!eventCity||!Number.isFinite(start)||start<at||start>at+31*86400000||/\b(?:canceled|cancelled)\b/i.test(title))return []
  let url='https://analog.directory/events/'+e.slug
  try{const link=new URL(e.externalUrl);if(link.protocol==='https:'&&!link.username&&!link.password)url=link.href}catch{}
  const tz=x.timezone||e.timezone
  let timing
  if(typeof tz==='string'&&tz.length<=64)try{
   timing=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(start)
  }catch{}
  if(!timing)timing=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(start)
  const sport=inferEventSport({title}),type=sport?'sports':/\b(?:concert|live music|recital)\b/i.test(title)?'music':'community'
  return [{type,title,start,end:Number.isFinite(end)&&end>=start?end:null,hasTime:true,timing,venue,eventCity,market:discoveredCalendar.market,source:discoveredCalendar.name,url,price:'',eventPoint:[la,lo],...(sport?{sport}:{})}]
 })
}
async function discoverLocalEvents(lat,lon,r,at){
 const base='https://api.analog.host/directory/events'
 // Send only approximate coordinates upstream; check each returned venue against the actual chosen radius.
 const la=lat.toFixed(2),lo=lon.toFixed(2),day=new Date(at).toISOString().slice(0,10)
 const parameters=new URLSearchParams({latitude:la,longitude:lo,radiusMeters:Math.ceil(r*1609.344+900),startsAfter:day+'T00:00:00Z',startsBefore:new Date(at+31*86400000).toISOString(),hitsPerPage:'30'})
 const data=await cached('analog:'+la+':'+lo+':'+r+':'+day,600000,()=>read(base+'?'+parameters,3800))
 if(!Array.isArray(data?.data?.items))throw Error('Event discovery unavailable')
 const candidates=data.data.items.slice(0,30).filter(e=>e&&discoverySlug.test(e.slug||''))
 const options={lat,lon,r,at}
 const singles=candidates.filter(e=>!e.isRecurring).flatMap(e=>discoveredEventRows(e,[e],options))
 const recurring=await Promise.all(candidates.filter(e=>e.isRecurring).slice(0,4).map(async e=>{
  const d=await cached('analog-event:'+e.slug,600000,()=>read(base+'/'+e.slug,2700)).catch(()=>null)
  return Array.isArray(d?.data?.occurrences)?discoveredEventRows(e,d.data.occurrences,options).slice(0,2):[]
 }))
 return [...singles,...recurring.flat()]
}
export async function localEvents(lat,lon,r,at=Date.now()){
 const maxDistance=Math.max(r,100),sources=[]
 const selected=new Map(Object.entries(eventMarkets).map(([id,m])=>[id,miles(lat,lon,m.lat,m.lon)]))
 const use=id=>selected.get(id)<=maxDistance
 const sports=[
  {host:'astateredwolves.com',market:'jonesboro',city:'Jonesboro',source:'Arkansas State Athletics',link:'https://astateredwolves.com/calendar'},
  {host:'gotigersgo.com',market:'memphis',city:'Memphis',source:'Memphis Athletics',link:memphisCalendar}
 ]
 const incoming=[[discoveredCalendar.name,discoveredCalendar.url,()=>discoverLocalEvents(lat,lon,r,at),discoveredCalendar.market]]
 const connect=(source,parser,json=false)=>{if(use(source.market))incoming.push([source.name,source.link,()=>cached('lp-event:'+source.name,720000,async()=>parser(await read(source.url||source.link,5500,json))),source.market])}
 connect(libraryBCS,bcsLibraryRows)
 connect(bryanCalendar,raw=>bryanRows(raw,at))
 connect(libraryMph,memphisLibraryRows)
 connect(cityDenver,denverRows)
 connect(denverGardens,gardenRows)
 if(use('batesville'))incoming.push([libraryBates.name,libraryBates.link,()=>cached('lp-event-batesville:'+eventDay(at),720000,async()=>{
  const records=await read(libraryBates.url,2300).then(batesvilleLibraryRows).catch(()=>[])
  return records.length?records:batesvilleFrontPage(await read('https://indcolib.com/',3500,false))
 }),'batesville'])
 if(use('batesville'))sources.push({name:'Batesville Chamber Community Calendar',url:'https://members.batesvillearea.com/communityevents',status:'browse official calendar'})
 if(use('collegeStation')){
  const start=eventDay(at)
  incoming.push(['KAMU Community Calendar',kamuCalendar,()=>cached('lp-event-kamu:'+start,720000,async()=>collegeStationRows(await read(kamuEvents,5500))),'collegeStation'])
  sources.push({name:'Visit College Station events calendar',url:collegeStationCalendar,status:'browse official calendar'})
 }
 if(use('jonesboro'))incoming.push(['Jonesboro A&P',eventCalendar,()=>cached('lp-event-tour:'+eventDay(at),720000,async()=>tourRows(await read('https://tourjonesboro.com/wp-json/tribe/events/v1/events?per_page=30&start_date='+eventDay(at),4200))),'jonesboro'])
 for(const s of sports)if(use(s.market))incoming.push([s.source,s.link,()=>cached('lp-event-sport:'+s.host,720000,async()=>sportsIcs(await read('https://'+s.host+'/calendar.ashx/calendar.ics',4200,false),s)),s.market])
 const live=(await Promise.all(incoming.map(async([name,url,load,market])=>{
  try{const list=await load();return {name,url,market,status:'connected',list}}catch{return {name,url,market,status:'unavailable',list:[]}}
 })))
 for(const s of live)sources.push({name:s.name,url:s.url,status:s.status,zone:s.market==='discovered'||selected.get(s.market)<=r?'local':'drive'})
 if(use('jonesboro'))sources.push({name:'Craighead County Jonesboro Public Library',url:'https://www.libraryinjonesboro.org/events/',status:'checked listings'})
 const nowDay=eventDay(at), upper=at+31*86400000
 const seen=new Set(), passed=[]
 for(const e of [...live.flatMap(s=>s.list),...checkedEvents]){
  if((e.market!=='discovered'&&!use(e.market))||e.start>upper)continue
  if(e.type==='result'?(at-e.start>10*86400000):(!e.hasTime?eventDay(e.multiDay?e.end:e.start)<nowDay:((e.end??e.start+2*3600000)<at)))continue
  const norm=e.title.toLowerCase().replace(/[^a-z0-9]+/g,' ')
  const key=[e.eventCity||e.market,e.type,e.start,norm].join('|')
  if(seen.has(key))continue;seen.add(key);passed.push(e)
 }
 const results=[]
 for(const e of [...passed,...openingNotices.filter(o=>use(o.market)&&o.reviewBy>=nowDay)]){
  const d=e.eventPoint?miles(lat,lon,...e.eventPoint):selected.get(e.market), market=eventMarkets[e.market]
  if(d>maxDistance)continue
  const {listedTickets,eventPoint,eventCity,...entry}=e, ticketUrl=sportsTicketLink(e,at)
  results.push({...entry,...(ticketUrl?{ticketUrl}:{}),city:eventCity||market?.name,zone:d<=r?'local':'drive',distance:Math.round(d),distanceKind:e.eventPoint?'venue, straight line':'city center, straight line'})
 }
 results.sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
 return {events:results.slice(0,90),sources,scope:'Calendars near the selected area',timeZone:eventTimeZone,verifiedAsOf,limited:live.some(s=>s.status==='unavailable'),hasCalendarSources:live.some(s=>s.market!=='discovered'),discovery:live[0].status,localCalendars:live.filter(s=>selected.get(s.market)<=r).length,localCalendarsReached:live.filter(s=>selected.get(s.market)<=r&&s.status==='connected').length}
}
