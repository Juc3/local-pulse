// Search-backed event discovery. Display listings only from source calendars or schedules.
const scoutLeagues=[
 ['basketball/nba','basketball','nba/scoreboard'],['basketball/wnba','basketball','wnba/scoreboard'],
 ['basketball/mens-college-basketball','basketball','mens-college-basketball/scoreboard','50'],
 ['basketball/womens-college-basketball','basketball','womens-college-basketball/scoreboard','50'],
 ['football/nfl','football','nfl/scoreboard'],['football/college-football','football','college-football/scoreboard','80'],
 ['hockey/nhl','hockey','nhl/scoreboard'],['baseball/mlb','baseball','mlb/scoreboard'],
 ['soccer/usa.1','soccer','soccer/scoreboard/_/league/usa.1']
]
function eventScoutPlace(city,state){
 const selected=String(city||'').trim().slice(0,65)
 const pair=stateLabels.find(p=>p.some(v=>placeWords(v)===placeWords(state)))
 if(!pair||!/^[\p{L} .'-]{2,65}$/u.test(selected))return null
 const [code,name]=pair
 return {city:selected,code,name,key:placeWords(selected)}
}
function venueMatchesPlace(address,place){
 return teamCityKey(address?.city)===teamCityKey(place.city)&&[placeWords(place.code),placeWords(place.name)].includes(placeWords(address?.state))
}
function scheduleRows(data,place,[league,sport,link],at){
 if(!Array.isArray(data?.events))throw Error('Schedule unavailable')
 return data.events.slice(0,500).flatMap(event=>{
  if(!event||typeof event.id!=='string'||!/^\d+$/.test(event.id))return []
  const game=event.competitions?.[0], status=(game?.status||event.status)?.type
  if(!game||!venueMatchesPlace(game.venue?.address,place)||!status||status.state!=='pre'||!/scheduled/i.test(status.name||status.description||'')||game.timeValid===false)return []
  const start=isoEventTime(game.date||event.date),title=eventText(event.name||event.shortName),venue=eventText(game.venue?.fullName)
  if(!title||!venue||!Number.isFinite(start)||start<at||start>at+14*86400000)return []
  const href=event.links?.find(x=>(x.rel||[]).includes('summary'))?.href
  const url=eventLink(href,'espn.com')||'https://www.espn.com/'+link
  const coords=game.venue?.location, latitude=Number(coords?.latitude), longitude=Number(coords?.longitude)
  return [{type:'sports',sport,title,venue,city:place.city+', '+place.code,start,hasTime:true,
   timing:new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(start),
   source:'ESPN',url,zone:'local',distance:null,distanceKind:'city match; venue distance not available',id:league+':'+event.id,
   ...(coords?.latitude!=null&&coords?.longitude!=null&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180?{venuePoint:[latitude,longitude]}:{})}]
 })
}
const activeScoreboardReads=new Map()
function scoutScoreboard(api,day,groups){
 const key='city-sports:'+api+':'+day
 if(activeScoreboardReads.has(key))return activeScoreboardReads.get(key)
 const query=new URLSearchParams({dates:day,...(groups?{groups}:{})})
 const pending=cached(key,300000,()=>read('https://site.api.espn.com/apis/site/v2/sports/'+api+'/scoreboard?'+query,3500))
 activeScoreboardReads.set(key,pending)
 pending.then(()=>activeScoreboardReads.delete(key),()=>activeScoreboardReads.delete(key))
 return pending
}
async function getCitySports(place,lat,lon,r,at){
 const day=d=>d.toISOString().slice(0,10).replaceAll('-','')
 const days=[0,1,2].map(i=>day(new Date(at+i*86400000)))
 const month=new Date(at).getUTCMonth()+1
 const active=scoutLeagues.filter(([x])=>x!=='basketball/wnba'||month>=4&&month<=10)
  .filter(([x])=>x!=='baseball/mlb'||month>=2&&month<=11).filter(([x])=>x!=='soccer/usa.1'||month>=2&&month<=12)
 const tasks=days.flatMap(date=>active.map(league=>[date,league]))
 const results=[],deadline=Date.now()+11300
 let cursor=0,connected=0
 await Promise.all(Array.from({length:5},async()=>{
  while(cursor<tasks.length&&Date.now()<deadline){
   const [date,league]=tasks[cursor++],[api,,,groups]=league
   try{
    const d=await availableEventProbe(scoutScoreboard(api,date,groups),Math.max(1,deadline-Date.now()))
    const rows=scheduleRows(d,place,league,at)
    connected++
    results.push(...rows)
   }catch{}
  }
 }))
 const ids=new Set()
 return {events:results.flatMap(row=>{
  if(ids.has(row.id))return []
  ids.add(row.id)
  const {venuePoint,...event}=row
  if(!venuePoint)return [event]
  const distance=miles(lat,lon,...venuePoint)
  return distance<=r?[{...event,distance:Math.round(distance),distanceKind:'venue, straight line'}]:[]
 }),sources:connected?[{name:'ESPN · games at venues in '+place.city+', '+place.code,url:'https://www.espn.com/',status:results.length?'connected':'no scheduled matches',zone:'local'}]:[]}
}
async function localCalendarText(raw,host){
 let url=broadcastTarget(raw,host)
 if(!url)throw Error('Not an official source')
 const signal=AbortSignal.timeout(3900)
 for(let hop=0;hop<2;hop++){
  const response=await fetch(url.href,{redirect:'manual',signal,headers:{Accept:'text/calendar, text/html, text/plain','User-Agent':'LocalPulseScout/1.0 (official events reader)'}})
  if(response.status>=300&&response.status<400){
   const next=response.headers.get('location'), link=next&&broadcastTarget(new URL(next,url),host)
   if(!link)break
   await response.body?.cancel().catch(()=>{})
   url=link;continue
  }
  if(!response.ok||!response.body)break
  const reader=response.body.getReader(), dec=new TextDecoder()
  let output='',bytes=0
  try{
   for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>500000)throw Error('Calendar too large');output+=dec.decode(value,{stream:true})}
   return output+dec.decode()
  }finally{void reader.cancel().catch(()=>{})}
 }
 throw Error('Official calendar unavailable')
}
function officialCalendarLinks(page,host){
 return [...new Set([...page.matchAll(/href\s*=\s*["']([^"']{1,350})["']/gi)].flatMap(m=>{
  try{
   const link=broadcastTarget(new URL(decode(m[1]),'https://'+host+'/iCalendar.aspx'),host)
   if(link&&/^\/common\/modules\/icalendar\/icalendar\.aspx$/i.test(link.pathname)&&link.searchParams.get('feed')==='calendar'&&/^\d{1,6}$/.test(link.searchParams.get('catID')||''))return [link.href]
  }catch{}
  return []
 }))].slice(0,3)
}
function cityCalendarZone(raw){
 const aliases={'Eastern Standard Time':'America/New_York','Central Standard Time':'America/Chicago','Mountain Standard Time':'America/Denver','US Mountain Standard Time':'America/Phoenix','Pacific Standard Time':'America/Los_Angeles','Alaskan Standard Time':'America/Anchorage','Hawaiian Standard Time':'Pacific/Honolulu'}
 return Object.hasOwn(aliases,raw)?aliases[raw]:raw
}
function cityCalendarDate(value,zone){
 const m=String(value||'').match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/)
 if(!m)return NaN
 const day=m[1]+'-'+m[2]+'-'+m[3]
 if(!m[4])return Date.parse(day+'T12:00:00Z')
 const iso=day+'T'+m[4]+':'+m[5]+':'+m[6]+'Z', wall=Date.parse(iso)
 if(m[7])return wall
 if(!zone||!Number.isFinite(wall))return NaN
 try{
  const format=new Intl.DateTimeFormat('en-US',{timeZone:cityCalendarZone(zone),timeZoneName:'longOffset'})
  let time=wall
  for(let i=0;i<2;i++){
   const offset=format.formatToParts(time).find(x=>x.type==='timeZoneName')?.value?.match(/^GMT([+-])(\d\d):(\d\d)$/)
   time=offset?wall-(offset[1]==='-'?-1:1)*(+offset[2]*60+ +offset[3])*60000:wall
  }
  return time
 }catch{return NaN}
}
function officialCityCalendarRows(raw,host,place,at){
 if(!raw.startsWith('BEGIN:VCALENDAR'))throw Error('Invalid calendar')
 const text=raw.replace(/\r?\n[ \t]/g,'').replace(/\r/g,'')
 const source='City of '+place.city, fallback='https://'+host+'/iCalendar.aspx'
 return [...text.matchAll(/BEGIN:VEVENT\n([\s\S]*?)\nEND:VEVENT/g)].slice(0,450).flatMap(([,block])=>{
  const f={}
  for(const line of block.split('\n')){
   const i=line.indexOf(':');if(i<0)continue
   const [key,...params]=line.slice(0,i).split(';')
   if(!f[key])f[key]={value:line.slice(i+1),zone:params.find(p=>p.startsWith('TZID='))?.slice(5).replace(/^"|"$/g,'')}
  }
  if(/CANCELLED/i.test(f.STATUS?.value||'')||f.RRULE)return []
  const title=eventText(f.SUMMARY?.value),venue=eventText(f.LOCATION?.value)
  const start=cityCalendarDate(f.DTSTART?.value,f.DTSTART?.zone)
  const hasTime=f.DTSTART?.value?.includes('T')
  if(!title||/^(?:online|virtual|zoom|webinar)(?:\b|$)/i.test(venue)||!Number.isFinite(start)||start<at-(hasTime?0:86400000)||start>at+31*86400000||
   /\b(?:cancelled|canceled|road closure|closed for|office[s]? closed|bid opening|reservation hold|private event)\b/i.test(title))return []
  const scope=venue.match(/,\s*([A-Z]{2})(?:\s+\d{5})?$/)?.[1]
  if(scope&&scope!==place.code)return []
  const detail=eventLink(f.URL?.value,host)||fallback
  const sport=inferEventSport({title,categories:eventText(f.CATEGORIES?.value)})
  const timeZone=hasTime?cityCalendarZone(f.DTSTART?.zone)||'UTC':'UTC'
  const timing=new Intl.DateTimeFormat('en-US',{timeZone,weekday:'short',month:'short',day:'numeric',...(hasTime?{hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{})}).format(start)
  return [{title,venue:venue||place.city,city:place.city+', '+place.code,source,type:sport?'sports':/\b(?:music|concert|recital)\b/i.test(title)?'music':'community',sport,start,hasTime,timing,url:detail,zone:'local',distance:null,distanceKind:'city calendar; venue distance not available'}]
 })
}
async function getCityCalendars(place,at,radius){
 const verified=civicDomains[place.code+':city:'+place.key]||[]
 if(!verified.length)return {events:[],sources:[]}
 const [community,sports,nearby]=await Promise.all(['events','sports',radius].map(kind=>availableEventProbe(cached('city-calendar-discovery:'+place.code+':'+place.key+':'+kind,300000,()=>scoutSearchPublishers(place.city,place.name,kind)),3300)))
 const hosts=[...new Set([...[...(community||[]),...(sports||[]),...(nearby||[])].filter(x=>verified.includes(x)),...verified])].slice(0,2)
 const result=await Promise.all(hosts.map(async host=>{
  const url='https://'+host+'/iCalendar.aspx'
  const links=await cached('city-ical-links:'+host,43200000,async()=>officialCalendarLinks(await localCalendarText(url,host),host)).catch(()=>[])
  if(!links.length)return {events:[],source:null}
  const rows=await Promise.all(links.map(link=>cached('city-ical-feed:'+link,300000,()=>localCalendarText(link,host)).then(data=>officialCityCalendarRows(data,host,place,at)).catch(()=>null)))
  return {events:rows.flatMap(r=>r||[]),source:{name:'City of '+place.city+' · calendar',url,status:rows.some(Array.isArray)?'connected':'browse official calendar',zone:'local'}}
 }))
 return {events:result.flatMap(x=>x.events),sources:result.flatMap(x=>x.source?[x.source]:[])}
}
function availableEventProbe(promise,ms){
 return new Promise(resolve=>{
  const timer=setTimeout(()=>resolve(null),ms)
  promise.then(value=>{clearTimeout(timer);resolve(value)},()=>{clearTimeout(timer);resolve(null)})
 })
}
const activeCitySports=new Map()
async function localSportsForCity(lat,lon,r,city,state,at=Date.now()){
 const profile=eventScoutPlace(city,state)
 if(!profile)return {events:[],sources:[]}
 const key=['city-sports-results',profile.code,profile.key,lat,lon,r].join(':')
 if(activeCitySports.has(key))return activeCitySports.get(key)
 const pending=cached(key,180000,()=>getCitySports(profile,lat,lon,r,at))
 activeCitySports.set(key,pending)
 pending.then(()=>activeCitySports.delete(key),()=>activeCitySports.delete(key))
 return pending
}
async function eventsWithScout(lat,lon,r,city,state,at=Date.now()){
 const profile=eventScoutPlace(city,state)
 if(!profile)return localEvents(lat,lon,r,at)
 // Targeted sports search is scoped to the city and state; sports listings
 // are accepted only when the schedule itself names that city/state as venue.
 const [existing,community,sport]=await Promise.all([
  localEvents(lat,lon,r,at),getCityCalendars(profile,at,r),localSportsForCity(lat,lon,r,city,state,at)
 ])
 const seen=new Set()
 const events=[...existing.events,...community.events,...sport.events].filter(e=>{
  const id=[e.type,Math.floor((e.start||0)/60000),placeWords(e.title)].join('|')
  if(seen.has(id))return false;seen.add(id);return true
 }).sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
 return {...existing,events:events.slice(0,120),sources:[...existing.sources,...community.sources,...sport.sources],
  scout:{city:profile.city,state:profile.name,calendarListings:community.events.length,sportsListings:sport.events.length}}
}

// Teams and venues are separate concepts. Neutral-site games and away teams
// never establish a hometown; no radius is used for team association.
const teamLeagueNames={nba:'NBA',wnba:'WNBA',nfl:'NFL',nhl:'NHL',mlb:'MLB','usa.1':'MLS','mens-college-basketball':'Men’s college basketball','womens-college-basketball':'Women’s college basketball','college-football':'College football'}
function teamIdentity(team,league,sport){
 const id=String(team?.id||'')
 const name=eventText(team?.displayName||team?.longDisplayName||team?.name)
 if(!/^\d+$/.test(id)||!name||team?.isAllStar)return null
 const key=league.split('/').at(-1), source=team?.links?.find(x=>Array.isArray(x.rel)&&x.rel.includes('clubhouse'))?.href||team?.links?.[0]?.href
 const url=eventLink(source,'espn.com')||'https://www.espn.com/'+(key==='usa.1'?'soccer':key)+'/team/_/id/'+id
 return {id:league+':'+id,name,sport,league:teamLeagueNames[key]||key,url}
}
function teamDirectoryRows(d){
 return (d?.sports||[]).flatMap(s=>s.leagues||[]).flatMap(l=>l.teams||[]).map(r=>r.team).filter(Boolean).slice(0,100)
}
function teamHomeEvidence(d,place,league,sport){
 const rows=[]
 for(const game of (d?.events||[]).slice(0,500)){
  const match=game.competitions?.[0], home=match?.competitors?.find(c=>c.homeAway==='home')
  // A missing neutral-site flag cannot prove that a venue is truly a home one.
  if(match?.neutralSite!==false||!home||!venueMatchesPlace(match.venue?.address,place)||/cancelled|canceled|postponed/i.test(match.status?.type?.name||''))continue
  const item=teamIdentity(home.team,league,sport)
  if(item)rows.push({...item,homeCity:place.city,homeState:place.code,association:'home venue'})
 }
 return rows
}
async function discoverLocalTeams(place,at){
 const rows=[],keyDate=d=>d.toISOString().slice(0,10).replaceAll('-','')
 const officialTasks=scoutLeagues.filter(([api])=>!api.includes('college')).map(([league,sport])=>async()=>{
  const root='https://site.api.espn.com/apis/site/v2/sports/'+league+'/teams'
  const directory=await cached('team-catalog:'+league,21600000,()=>read(root,2400)).catch(()=>null)
  if(!directory)return
  const viable=teamDirectoryRows(directory).filter(team=>teamCityKey(team.location)===teamCityKey(place.city)||
   teamCityKey(team.displayName).startsWith(teamCityKey(place.city)+' ')||placeWords(team.location)===placeWords(place.name)||venueMatchesPlace(team.franchise?.venue?.address||team.venue?.address,place)).slice(0,4)
  await Promise.all(viable.map(async team=>{
   const id=String(team.id||'');if(!/^\d+$/.test(id))return
   const profile=team.franchise?.venue?.address||team.venue?.address?team:
    (await cached('team-profile:'+league+':'+id,21600000,()=>read(root+'/'+id,2700)).catch(()=>null))?.team
   const addr=profile?.franchise?.venue?.address||profile?.venue?.address
   const branded=teamCityKey(team.location)===teamCityKey(place.city)||teamCityKey(team.displayName).startsWith(teamCityKey(place.city)+' ')
   if(!addr||(!venueMatchesPlace(addr,place)&&!(branded&&[placeWords(place.code),placeWords(place.name)].includes(placeWords(addr.state)))))return
   const item=teamIdentity(profile||team,league,sport)
   if(item)rows.push({...item,homeCity:place.city,homeState:place.code,association:'team directory'})
  }))
 })
 const month=new Date(at).getUTCMonth()+1
 const calendars=scoutLeagues.filter(([l])=>l!=='baseball/mlb'||month>=2&&month<=11).filter(([l])=>l!=='basketball/wnba'||month>=4&&month<=10)
 const dates=[0,1,2,-2,-5].map(d=>keyDate(new Date(at+d*86400000)))
 const proofTasks=dates.flatMap(date=>calendars.map(([league,sport,,groups])=>async()=>{
  const d=await scoutScoreboard(league,date,groups).catch(()=>null)
  if(d)rows.push(...teamHomeEvidence(d,place,league,sport))
 }))
 // Interleave catalog lookups with schedule evidence; no one upstream is required.
 const tasks=proofTasks.flatMap((task,i)=>i<officialTasks.length?[officialTasks[i],task]:[task])
 const deadline=Date.now()+10300
 let cursor=0
 await Promise.all(Array.from({length:6},async()=>{
  while(cursor<tasks.length&&Date.now()<deadline){
   await availableEventProbe(tasks[cursor++](),Math.max(1,deadline-Date.now()))
  }
 }))
 const best=new Map()
 for(const row of rows)if(!best.has(row.id)||row.association==='team directory')best.set(row.id,row)
 return [...best.values()].sort((a,b)=>a.sport.localeCompare(b.sport)||a.name.localeCompare(b.name)||a.league.localeCompare(b.league)).slice(0,40)
}
async function localTeamsForCity(city,state,refresh=false){
 const place=eventScoutPlace(city,state)
 if(!place)return {teams:[]}
 const known=verifiedTeamsForPlace(place)
 const cacheKey='local-teams:'+place.code+':'+teamCityKey(place.city)
 if(refresh&&!memory.has(cacheKey+':retry')){memory.delete(cacheKey);if(memory.size>=99)memory.delete(memory.keys().next().value);memory.set(cacheKey+':retry',{until:Date.now()+30000,data:true})}
 if(refresh&&memory.get(cacheKey+':retry')?.until<=Date.now()){memory.delete(cacheKey);memory.set(cacheKey+':retry',{until:Date.now()+30000,data:true})}
 const teams=await cached(cacheKey,900000,()=>discoverLocalTeams(place,Date.now())).catch(()=>[])
 const college=collegeDirectoryTeams(place)
 const stateTeams=[...known.stateTeams,...excludeKnownSchoolSports(college.stateTeams,known.stateTeams)].slice(0,22)
 const local=[...dedupeDirectoryTeams(known.teams,teams),...excludeKnownSchoolSports(college.teams,known.teams)].slice(0,50)
 return {city:place.city,state:place.name,teams:local,stateTeams,sourceSeason:collegeSportDirectory.sourceAcademicYear}
}
