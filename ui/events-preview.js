// Restaurants Near Me uses an on-demand device fix, never the saved news area.
async function currentDevicePoint(gps=globalThis.navigator?.geolocation){
 if(!gps)throw Object.assign(Error('Device location is unavailable'),{locationFailure:'unavailable'})
 const coordinate=await new Promise((resolve,reject)=>{
  gps.getCurrentPosition(({coords})=>resolve(coords),error=>reject(Object.assign(Error('Device location was not provided'),{locationFailure:error?.code===1?'denied':'unavailable'})),
   {maximumAge:0,timeout:10000,enableHighAccuracy:false})
 })
 if(!Number.isFinite(coordinate?.latitude)||!Number.isFinite(coordinate?.longitude)||Math.abs(coordinate.latitude)>90||Math.abs(coordinate.longitude)>180)
  throw Object.assign(Error('Invalid device location'),{locationFailure:'unavailable'})
 return {lat:coordinate.latitude.toFixed(4),lon:coordinate.longitude.toFixed(4)}
}
async function restaurantsFromDevice(radius,gps=globalThis.navigator?.geolocation,request=fetch){
 const query=new URLSearchParams({...await currentDevicePoint(gps),radius})
 const response=await request('/api/restaurants-nearby?'+query,{cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Restaurant source unavailable')
 return response.json()
}
;(()=>{
 const direct=previewQuery.get('eventsPreview')==='1'
 if(!fullAppPreview&&!direct)return
 const mk=(tag,label='',cls='')=>node(tag,label,cls)
 const button=(label,cls='')=>{const b=mk('button',label,cls);b.type='button';return b}
 const detail=mk('dialog','','page events-preview');detail.id='eventsPreview';detail.setAttribute('aria-labelledby','eventsTitle')
 const open=button('Events','ev-open');open.setAttribute('aria-haspopup','dialog');open.setAttribute('aria-controls',detail.id)
 let eventDock=null
 if(fullAppPreview){
  const homeDock=document.querySelector('main > nav.filters')
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
  icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','21');icon.setAttribute('height','21')
  icon.setAttribute('aria-hidden','true');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','2')
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d','M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v5m10-5v5M3 11h18m-13 5h3');icon.append(path)
  open.classList.add('filter');open.id='eventsTab';open.replaceChildren(icon,mk('span','Events'))
  homeDock.append(open)
  eventDock=mk('nav','','filters ev-app-dock');eventDock.setAttribute('aria-label','Main navigation')
  for(const original of homeDock.querySelectorAll('button')){
   const navButton=original.cloneNode(true);for(const attr of ['id','data-filter','aria-pressed','aria-haspopup','aria-controls'])navButton.removeAttribute(attr)
   const current=original===open;navButton.classList.toggle('active',current)
   if(current){navButton.setAttribute('aria-current','page');navButton.onclick=()=>detail.scrollTo({top:0,behavior:'instant'})}
   else navButton.onclick=()=>{detail.close();original.click();original.focus({preventScroll:true})}
   eventDock.append(navButton)
  }
  homeDock.setAttribute('aria-label','Main navigation')
 }else $('forecastBtn').after(open)
 document.body.append(detail)
 const head=mk('div','','ev-head'), title=mk('h1','Local events'), controls=mk('div','','ev-head-controls')
 title.id='eventsTitle'
 if(fullAppPreview){title.tabIndex=-1;title.setAttribute('autofocus','')}
 const back=button('Back to feed');controls.append(back);head.append(title,controls)
 back.onclick=()=>detail.close()
 const locationLine=mk('div','','ev-area'), area=mk('p'), choose=button('Change area')
 choose.onclick=()=>{detail.close();setLocationPanel(true,true)}
 const useNear=button('Events Near Me');useNear.setAttribute('aria-pressed','false')
 locationLine.append(area,choose,useNear)
 const filterRow=mk('nav','','ev-filters');filterRow.setAttribute('aria-label','Event filters')
 const refresh=button('Refresh listings'), summary=mk('p','','ev-summary');summary.setAttribute('role','status')
 const local=mk('section','','ev-section'), nearby=mk('section','','ev-section'), details=mk('details','','ev-sources')
 details.append(mk('summary','Sources and coverage'))
 const sportNav=mk('div','','news-modes ev-sport-modes'),localSports=button('Local Sports'),mineSports=button('My Sports'),sportsPanel=mk('section','','my-sports-panel')
 sportNav.setAttribute('role','group');sportNav.setAttribute('aria-label','Sports edition');sportNav.hidden=true;sportsPanel.hidden=true;sportsPanel.id='eventsMySports'
 localSports.onclick=()=>switchMode('local-sports');mineSports.onclick=()=>switchMode('my-sports')
 mineSports.setAttribute('aria-controls',sportsPanel.id);sportNav.append(localSports,mineSports)
 const restaurantNav=mk('nav','','ev-filters ev-restaurant-nav');restaurantNav.setAttribute('aria-label','Restaurant filters');restaurantNav.hidden=true
 const content=mk('div','','ev-motion-surface')
 content.append(head,locationLine,filterRow,restaurantNav,sportNav,summary,local,nearby,sportsPanel,details,refresh)
 detail.append(content)
 if(fullAppPreview)pinInsideMainPage(detail)
 if(eventDock)detail.append(eventDock)
 let data=null,mode='weekend',job=0,sportMode='local-sports',deviceEventMode=false,deviceEvents=null,deviceEventRun=0
 const syncMySports=mySports.mount(sportsPanel,()=>detail.open&&!sportsPanel.hidden,()=>detail.close())
 const options=[['weekend','This weekend'],['all','Upcoming'],['sports','Sports']]
 options.push(...(fullAppPreview?[['restaurants','Near Me restaurants']]:[['opening','New & upcoming'],['nearest','Restaurants Near Me']]))
 const proximity=mk('section','','ev-section ev-nearby-list');proximity.hidden=true;nearby.after(proximity)
 const isRestaurant=()=>mode==='opening'||mode==='nearest'
 function switchMode(id){
  const wasNearest=mode==='nearest'
  if(id==='local-sports'||id==='my-sports')sportMode=id
  mode=id==='sports'?sportMode:id==='restaurants'?(isRestaurant()?mode:'nearest'):id
  if(wasNearest&&mode!=='nearest'){++nearestRun;nearest=null}
  draw();if(mode==='nearest'&&!wasNearest)loadNearest();if(mode==='my-sports')syncMySports();if(mode==='local-sports')void prefetchLocalSports()
 }
 const chipPaths={
  weekend:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v5m10-5v5M3 11h18m-14 5h3m4 0h3',
  all:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
  sports:'M3 16c-1-4 3-9 7-9l3 1 1 3c-1 4-5 8-9 7l-2-2Zm4-1 4-4m-4 0 3 3m-5-2 3 3m4 5 7-14c1-2 4-1 3 1l-8 14',
  restaurants:'M4 3v5a3 3 0 0 0 6 0V3M7 3v18m11-18c-2 2-3 5-3 9h4m0-9v18',
  opening:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v5m10-5v5M3 11h18m-9 2v6m-3-3h6',
  nearest:'M12 22s7-7 7-13a7 7 0 1 0-14 0c0 6 7 13 7 13Zm0-10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'
 }
 if(fullAppPreview){filterRow.classList.add('ev-icon-chips','ev-primary-chips');restaurantNav.classList.add('ev-icon-chips','ev-secondary-chips')}
 function chipIcon(id,shape=chipPaths[id]){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path')
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v)
  path.setAttribute('d',shape);svg.append(path);return svg
 }
 const makeFilters=(target,pairs)=>pairs.map(([id,label])=>{
  const b=button(label)
  if(fullAppPreview&&chipPaths[id]){
   const icon=chipIcon(id),copy=mk('span',label,'ev-chip-label')
   if(id==='restaurants'){
    const group=mk('span','','ev-restaurant-chip-content')
    group.append(icon,copy);b.classList.add('ev-restaurant-chip');b.replaceChildren(group)
   }else b.replaceChildren(icon,copy)
  }
  b.onclick=()=>switchMode(id);target.append(b);return [id,b]
 })
 const filters=makeFilters(filterRow,options)
 const restaurantFilters=fullAppPreview?makeFilters(restaurantNav,[['opening','New & upcoming'],['nearest','Restaurants Near Me']]):[]
 const zone='America/Chicago'
 const formatDay=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric'})
 const formatTime=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'})
 const isoFmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
 function iso(t){const f=Object.fromEntries(isoFmt.formatToParts(t).map(p=>[p.type,p.value]));return f.year+'-'+f.month+'-'+f.day}
 function dates(){
  let d=new Date(iso(Date.now())+'T12:00:00Z'),day=d.getUTCDay(),shift=day===0?-2:day===6?-1:(5-day+7)%7
  d.setUTCDate(d.getUTCDate()+shift);const begin=d.toISOString().slice(0,10)
  d.setUTCDate(d.getUTCDate()+2);return [begin,d.toISOString().slice(0,10)]
 }
 const words={community:'Community',music:'Live music',sports:'Sports',result:'Final score',opening:'Opening soon'}
 const sportIcons={
  football:['Football','M3 17C2 10 10 2 17 3l4 4c1 7-7 15-14 14l-4-4Zm6-2 6-6m-6 1 5 5m-3-7 5 5'],
  basketball:['Basketball','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3v18M6 5.5c5 3 5 10 0 13m12-13c-5 3-5 10 0 13'],
  baseball:['Baseball','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM7 4.5c5 4 5 11 0 15m10-15c-5 4-5 11 0 15'],
  softball:['Softball','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5 7c3 0 4 .2 5 1m-6 3 5 1m-4 3 5 1m9-9c-3 0-4 .2-5 1m6 3-5 1m4 3-5 1'],
  soccer:['Soccer','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4 4 3-1.5 4.8h-5L8 10l4-3Zm0 0V3m4 7 4-1m-5.5 5.8 2.5 4m-7.5-4L7 19m1-9L4 9'],
  volleyball:['Volleyball','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 9c-1-4-3-6-5-7m5 7c4 .5 6 2 7 5m-7-5c-3 1-6 3-6 6m7-11c4 0 6 2 8 4M10 16c1 2 3 4 5 5'],
  tennis:['Tennis','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM7 4.5c-.5 6 5 12 12.5 12M4.5 7c6-.5 12 5 12 12.5'],
  golf:['Golf','M11 18V3l8 4-8 3m-4 6c-3 0-4 1-4 2 0 2 4 3 9 3s9-1 9-3c0-1-2-2-4-2'],
  track:['Track or cross country','M19 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM4 10l5-4 6 3-4 5 4 2v4m-4-6-4 5H3m12-10 2 3h5'],
  hockey:['Hockey','M16 3h3l-5 13c-1 3-3 4-5 4H3v-3h6c1 0 2-1 2-2L16 3Zm1 18h4m-4-2h4'],
  swimming:['Swimming or diving','M17 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM4 14l5-5 6 4m-13 4c2 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2m-20 4c2 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2'],
  bowling:['Bowling','M9 3h4v3l-1 3 3 5v5l-2 2H9l-2-2v-5l3-5-1-3V3Zm1 5h2m5 9a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z']
 }
 const listingIcons={
  community:'M8.2 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.6 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 19v-1.4a4 4 0 0 1 4-4h3.4a4 4 0 0 1 4 4V19m1-5.4h2.6a4 4 0 0 1 4 4V19',
  music:'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-6 8a6 6 0 0 0 12 0m-6 6v4m-3 0h6'
 }
 // Explicit brand matches only: never infer a logo URL from a venue name.
 // Assets: Tropical Smoothie Cafe's navigation mark and the Walk-On's
 // partner location listing at The Avenue West Cobb.
 const openingLogos=new Map([
  ['tropical smoothie cafe','https://www.tropicalsmoothiecafe.com/assets/icons/TSCLogoNav.svg'],
  ['walk on s sports bistreaux','https://www.avenuewestcobb.com/media/v1/755/2023/06/walkonslogo-e1762827007155.jpg']
 ])
 function restaurantMark(name){
  const key=String(name??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  const mark=mk('span','','ev-restaurant-mark'),fallback=chipIcon('restaurants')
  mark.append(fallback)
  const url=openingLogos.get(key)
  if(url){
   const image=mk('img','','ev-restaurant-logo')
   image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';image.hidden=true
   image.onload=()=>{image.hidden=false;fallback.remove()}
   image.onerror=()=>image.remove()
   mark.append(image);image.src=url
  }
  return mark
 }
 let directionsId=0, activeDirections=null
 function directions(destination,label,side=false){
  const wrapper=mk('div','','ev-directions'), navigate=button('Navigate','ev-nav-button'), options=mk('div','','ev-map-options')
  if(side){
   wrapper.classList.add('ev-side-disclosure');navigate.classList.add('ev-side-toggle');options.classList.add('ev-side-panel')
   wrapper.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||options.hidden)return
    e.preventDefault();e.stopPropagation();setOpen(false);activeDirections=null
    navigate.focus({preventScroll:true})
   })
  }
  options.id='event-directions-'+(++directionsId);options.hidden=true
  options.setAttribute('role','group');options.setAttribute('aria-label','Directions to '+label)
  navigate.setAttribute('aria-label','Navigate to '+label);navigate.setAttribute('aria-controls',options.id)
  navigate.setAttribute('aria-expanded','false')
  function setOpen(on){options.hidden=!on;navigate.setAttribute('aria-expanded',String(on))}
  const apple=safeLink('Apple Maps','https://maps.apple.com/directions?'+new URLSearchParams({destination}))
  const google=safeLink('Google Maps','https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination}))
  options.append(apple,google);wrapper.append(navigate,options)
  navigate.onclick=()=>{
   if(!options.hidden){setOpen(false);activeDirections=null;return}
   activeDirections?.(false)
   setOpen(true);activeDirections=setOpen
  }
  return wrapper
 }
 function destinationForEvent(e){
  if(e.type==='result')return ''
  const venue=String(e.venue||'').trim(),city=String(e.city||'').trim()
  if(!city)return ''
  const town=city.split(',')[0].trim()
  const generic=!venue||[town,town+' location',city,'Location TBD','TBD'].some(x=>x.toLowerCase()===venue.toLowerCase())
  if(generic&&e.type!=='opening')return ''
  return [generic?e.title:venue,city].filter(Boolean).join(', ')
 }
 function row(e){
  const item=mk('article','','ev-card'), tag=mk('span',e.openingStatus==='recent'?'Just opened':words[e.type]||'Event','ev-tag'), name=mk('h3',e.title)
  if(e.type==='sports'||e.type==='result'){
   const sport=Object.hasOwn(sportIcons,e.sport)?sportIcons[e.sport]:null
   tag.classList.add('ev-sport-tag')
   if(sport)tag.setAttribute('aria-label',(words[e.type]||'Sports')+': '+sport[0])
   tag.prepend(chipIcon('sports',sport?.[1]??chipPaths.sports))
  }
  if(Object.hasOwn(listingIcons,e.type)){
   tag.classList.add('ev-sport-tag')
   tag.prepend(chipIcon(e.type,listingIcons[e.type]))
  }
  if(e.type==='opening'){
   tag.classList.add('ev-sport-tag')
   tag.prepend(restaurantMark(e.title))
  }
  const when=e.timing||(Number.isFinite(e.start)?formatDay.format(e.start)+(e.hasTime?' · '+formatTime.format(e.start)+' CT':''):'Date not listed')
  const where=[e.venue,e.city].filter(Boolean).join(' · ')
  const whereLine=mk('p',where,'ev-place')
  const a=mk('a',e.type==='sports'||e.type==='result'?'Team schedule or results':'Source details')
  a.href=e.url;a.target='_blank';a.rel='noopener noreferrer'
  const meta=mk('div','','ev-meta')
  meta.append(mk('span',e.source+(e.checked?' · checked '+e.checked:'')),a)
  item.append(tag,name,mk('p',when+(e.price?' · '+e.price:''),'ev-when'),whereLine)
  if(e.zone==='drive')item.append(mk('p','About '+e.distance+' mi to the city center, straight line','ev-distance'))
  const destination=fullAppPreview&&e.venue?destinationForEvent(e):''
  if(destination)item.append(directions(destination,e.title))
  if(e.type==='sports'&&e.ticketUrl){
   const tickets=safeLink('Tickets',e.ticketUrl)
   tickets.classList.add('ev-ticket-link')
   tickets.setAttribute('aria-label','Tickets for '+e.title+' (opens ticket seller)')
   item.append(tickets)
  }
  item.append(meta)
  return item
 }
 function group(target,label,list,empty){
  target.replaceChildren(mk('h2',label))
  if(!list.length){target.append(mk('p',empty,'ev-empty'));return}
  target.append(...list.slice(0,18).map(row))
 }
 function draw(){
  activeDirections?.(false);activeDirections=null
  area.textContent=has()?[$('locationName').textContent,previewLocationLabel,prefs.radius+' mi radius'].filter(Boolean).join(' · '):'No area selected'
  const inSports=mode==='local-sports'||mode==='my-sports'
  sportNav.hidden=!inSports;sportsPanel.hidden=mode!=='my-sports'
  localSports.setAttribute('aria-pressed',String(mode==='local-sports'));mineSports.setAttribute('aria-pressed',String(mode==='my-sports'))
  restaurantNav.hidden=!fullAppPreview||!isRestaurant()
  for(const [id,b] of filters)b.setAttribute('aria-pressed',String(id==='restaurants'?isRestaurant():id==='sports'?inSports:id===mode))
  for(const [id,b] of restaurantFilters)b.setAttribute('aria-pressed',String(id===mode))
  const teamMode=mode==='local-sports', sportsScope=teamLocationKey()
  const sportState=teamMode&&localSportScout?.key===sportsScope?localSportScout:null
  refresh.textContent=teamMode?'Search teams again':'Search listings again'
  useNear.hidden=inSports||isRestaurant()
  useNear.textContent=deviceEventMode?'Use selected city':'Events Near Me'
  useNear.setAttribute('aria-pressed',String(deviceEventMode))
  if(teamMode){
   nearby.hidden=true;details.hidden=true;proximity.hidden=true;local.hidden=false;refresh.hidden=false
   refresh.disabled=!!sportState?.pending
   const rows=sportState?.response?.teams||[], stateRows=sportState?.response?.stateTeams||[]
   local.replaceChildren(mk('h2','Local Teams'))
   if(!rows.length)local.append(mk('p',!has()?'Choose a city to find its teams.':!sportState||sportState.pending?'Looking up teams for this city…':!sportState.response?'Team sources couldn’t load. Try Refresh listings.':'No teams verified for this city yet.','ev-empty'))
   const card=team=>{
    const item=mk('article','','ev-card'),icon=Object.hasOwn(sportIcons,team.sport)?sportIcons[team.sport]:null
    const tag=mk('span',icon?.[0]||'Sports','ev-tag ev-sport-tag')
    tag.prepend(chipIcon('sports',icon?.[1]??chipPaths.sports))
    const label=mk('h3',team.name)
    item.append(tag,label,mk('p',[team.league,team.homeCity+', '+team.homeState].filter(Boolean).join(' · '),'ev-place'),safeLink(team.association==='NCAA school directory'?'School website':'Team page',team.url))
    return item
   }
   local.append(...rows.map(card))
   if(!rows.length&&has()&&!sportState?.pending)local.append(safeLink('Browse the official NCAA school directory','https://www.ncaa.org/about-us/membership-directory/'))
   if(stateRows.length){
    local.append(mk('h2','State Teams · '+sportState.response.state))
    local.append(mk('p','These teams are in your state, not in your selected city.','ev-empty'),...stateRows.map(card))
   }
   summary.textContent=rows.length||stateRows.length?'League and school sources. NCAA directory snapshot: '+(sportState.response.sourceSeason||'not dated')+'.':''
   return
  }
  const showingDevice=deviceEventMode&&!isRestaurant()&&!inSports
  const shown=showingDevice?deviceEvents?.data:data
  if(showingDevice&&!shown){
   local.hidden=false;nearby.hidden=true;details.hidden=true;proximity.hidden=true;refresh.hidden=false;refresh.disabled=!!deviceEvents?.loading
   group(local,'Events Near Me',[],deviceEvents?.error||'Checking your device location and looking for events…')
   summary.textContent=''
   return
  }
  const currentEvents=shown?.events||[]
  const [from,to]=dates(), list=currentEvents.filter(e=>{
   if(mode==='opening')return e.type==='opening'
   if(mode==='local-sports')return e.type==='sports'||e.type==='result'
   if(mode==='weekend')return e.type!=='result'&&e.type!=='opening'&&(e.multiDay?iso(e.end)>=from:iso(e.start)>=from)&&iso(e.start)<=to
   return e.type!=='result'&&e.type!=='opening'
  })
  if(mode==='local-sports')list.sort((a,b)=>Number(a.type==='result')-Number(b.type==='result')||a.start-b.start)
  const h=mode==='opening'?'New & upcoming restaurants':mode==='local-sports'?'Local sports':mode==='all'?'Upcoming nearby':'This weekend nearby'
  const ls=list.filter(x=>x.zone==='local'), rs=list.filter(x=>x.zone==='drive')
  group(local,h,ls,shown?(shown.discovery==='connected'?'No matching listings from the sources checked.':shown.localCalendarsReached===0?'No local source returned listings.':'No matching listings from the local calendars checked.'):'')
  group(nearby,'Worth the drive',rs,shown?'No matching listings outside your radius.':'')
  if(shown&&!ls.length&&!rs.length){
   for(const office of shown.civicCalendars||[]){
    const link=mk('a',office.name+(office.calendar?' · Calendar':' · Official website'));link.href=office.calendar||office.website;link.target='_blank';link.rel='noopener noreferrer';
    const card=mk('p','', 'ev-empty');card.append(link);local.append(card)
   }
  }
  nearby.hidden=!rs.length
  local.hidden=!shown
  details.hidden=!shown
  proximity.hidden=mode!=='nearest'
  if(mode==='my-sports'){local.hidden=true;nearby.hidden=true;details.hidden=true;refresh.hidden=true;summary.textContent='';return}
  if(mode==='nearest'){local.hidden=true;nearby.hidden=true;details.hidden=true;renderNearest();return}
  refresh.hidden=false
  if(shown){
   summary.textContent=showingDevice?'Within '+prefs.radius+' miles of your device location.':shown.saved?'Showing recently loaded listings. The latest refresh didn’t finish.':shown.localCalendarsReached===0&&shown.discovery!=='connected'?'No local source responded. Check the source links below or refresh.':shown.limited?'Some sources didn’t refresh. Any listings shown are from sources that responded.':'From linked local sources. Confirm times, prices, and cancellations before leaving.'
   details.open=!!(shown.sources?.length&&!ls.length&&(shown.limited||!shown.localCalendarsReached||!list.length))
   while(details.children.length>1)details.lastElementChild.remove()
   details.append(mk('p',shown.scope+' · Radius uses straight-line distance to the venue or city center. This is not a complete calendar.'))
   for(const s of shown.sources||[]){
    const x=mk('p');const a=mk('a',s.name);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';x.append(a,document.createTextNode(' · '+s.status));details.append(x)
   }
  }
 }
 const eventSnapshots=new Map()
 async function load(){
  const run=++job,key=areaKey()
  data=null;summary.textContent=previewLocationPending?'Getting your current location…':has()?'Checking local event and team calendars…':'Choose a city or use Locate me to see listings.'
  draw();if(!has()||previewLocationPending)return
  refresh.disabled=true
  const restore=()=>{const saved=eventSnapshots.get(key);return saved&&Date.now()-saved.at<1800000?{...saved.data,saved:true}:null}
  const addCalendars=async()=>{
   const result=await api('civic-directory',{city:prefs.city||areaName,state:prefs.state||areaState}).catch(()=>null)
   if(run!==job||key!==areaKey()||!detail.open||!data||!result?.agencies?.length)return
   data={...data,civicCalendars:result.agencies};draw()
  }
  try{
   let got
   const selected={city:prefs.city||areaName,state:prefs.state||areaState}
   try{got=await api('news-agent',{kind:'events',...selected})}
   catch{if(run!==job||key!==areaKey()||!detail.open)return;got=await api('local-events',selected)}
   if(run===job&&key===areaKey()&&detail.open){
    data=!got.events?.length&&got.localCalendars>0&&!got.localCalendarsReached&&restore()||got
    if((got.localCalendarsReached||got.discovery==='connected')&&got.events?.some(x=>x.zone==='local')){
     if(eventSnapshots.size>=5)eventSnapshots.delete(eventSnapshots.keys().next().value)
     eventSnapshots.set(key,{at:Date.now(),data:got})
    }
    draw()
    if(!data.events?.length)void addCalendars()
   }
  }catch{
   if(run===job&&key===areaKey()&&detail.open){
    data=restore()||{events:[],sources:[],scope:'Selected area',localCalendarsReached:0,limited:true};draw()
    if(!data.events?.length)void addCalendars()
   }
  }
  finally{if(run===job)refresh.disabled=false}
 }
 function safeLink(label,url){const a=mk('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 const areaKey=()=>[prefs.lat,prefs.lon,prefs.radius,prefs.city||areaName,prefs.state||areaState].join(':')
 let localSportScout=null
 const teamLocationKey=()=>[prefs.city||areaName,prefs.state||areaState].join(':')
 async function loadEventsNearDevice(){
  const run=++deviceEventRun,radius=prefs.radius
  deviceEvents={loading:true};draw()
  try{
   const position=await currentDevicePoint()
   if(run!==deviceEventRun||!detail.open||!deviceEventMode)return
   const response=await fetch('/api/news-agent?'+new URLSearchParams({kind:'nearby-events',...position,radius}),{cache:'no-store',signal:AbortSignal.timeout(18000)})
   if(!response.ok)throw Error('Event listings unavailable')
   const data=await response.json()
   if(run!==deviceEventRun||!detail.open||!deviceEventMode)return
   deviceEvents={data};draw()
  }catch(error){
   if(run!==deviceEventRun||!detail.open||!deviceEventMode)return
   deviceEvents={error:error.locationFailure==='denied'?'Allow location access in your browser to see events near you.':'Device location or nearby listings were unavailable. Try Refresh listings.'};draw()
  }
 }
 useNear.onclick=()=>{
  deviceEventMode=!deviceEventMode
  if(deviceEventMode){void loadEventsNearDevice();return}
  ++deviceEventRun;deviceEvents=null;draw()
 }
 async function prefetchLocalSports(force=false){
  if(!has()||previewLocationPending)return
  const city=prefs.city||areaName,state=prefs.state||areaState
  if(!city||!state)return
  const key=teamLocationKey()
  if(!force&&localSportScout?.key===key&&(localSportScout.pending||Date.now()-localSportScout.at<180000))return
  const request={key,at:Date.now(),pending:true,response:null}
  localSportScout=request
  if(detail.open&&mode==='local-sports')draw()
  const result=await api('news-agent',{kind:'local-sports',city,state,...(force?{refresh:'1'}:{})}).catch(()=>null)
  if(localSportScout!==request||key!==teamLocationKey())return
  request.pending=false;request.response=result
  if(detail.open&&mode==='local-sports')draw()
 }

 let nearest=null,nearestRun=0,last=areaKey()
 function renderNearest(){
  proximity.replaceChildren(mk('h2','Restaurants Near Me'))
  refresh.hidden=false;refresh.disabled=!!nearest?.loading
  const state=nearest
  if(!state||state.loading){summary.textContent='Checking your device location for nearby restaurants…';return}
  if(state.locationFailure){summary.textContent=state.locationFailure==='denied'?'Allow location access in your browser to see restaurants near you.':'Your device location is unavailable. Try Refresh listings.';return}
  if(state.error){summary.textContent='Nearby restaurant data couldn’t load. Try Refresh listings.';return}
  const rows=state.data.places
  summary.textContent='Closest first · straight-line distance from your device location.'
  const attribution=mk('p','','ev-place');attribution.append(safeLink('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright'));proximity.append(attribution)
  if(!rows.length){proximity.append(mk('p','No mapped restaurants found within '+state.data.miles+' miles.','ev-empty'));return}
  for(const x of rows){
   const item=mk('article','','ev-card'),title=mk('h3',x.name,'ev-restaurant-name')
   title.prepend(restaurantMark(x.name))
   item.append(title,mk('p',(x.distance<.05?'Less than 0.1':x.distance.toFixed(1))+' mi away'+(x.cuisine?' · '+x.cuisine:''),'ev-distance'))
   if(x.address)item.append(mk('p',x.address,'ev-place'))
   item.append(directions(x.lat+','+x.lon,x.name,true))
   proximity.append(item)
  }
 }
 async function loadNearest(force=false){
  if(nearest?.loading&&!force)return
  const run=++nearestRun
  nearest={loading:true};renderNearest()
  try{
   const found=await restaurantsFromDevice(prefs.radius)
   if(run!==nearestRun||!detail.open||mode!=='nearest')return
   nearest={data:found}
  }catch(error){
   if(run!==nearestRun||!detail.open||mode!=='nearest')return
   nearest={error:true,locationFailure:error?.locationFailure}
  }
  renderNearest()
 }
 detail.addEventListener('close',()=>{activeDirections?.(false);activeDirections=null;++nearestRun;nearest=null;++deviceEventRun;deviceEventMode=false;deviceEvents=null;proximity.replaceChildren()})
 function show(){
  if(detail.open)return
  detail.showModal();detail.scrollTop=0;last=areaKey();load()
  if(mode==='nearest')loadNearest();if(mode==='my-sports')syncMySports()
 }
 open.onclick=show
 refresh.onclick=()=>{if(mode==='nearest')return loadNearest(true);if(mode==='local-sports')return prefetchLocalSports(true);if(deviceEventMode&&!isRestaurant()&&mode!=='my-sports')return loadEventsNearDevice();return load()}
 document.addEventListener('pulse:preview-area-ready',()=>{if(detail.open){last=areaKey();load();if(mode==='nearest')loadNearest()}else if(direct)show()},{once:true})
 document.addEventListener('pulse:feed-render',()=>{
  void prefetchLocalSports()
  if(previewLocationPending||!detail.open||!has())return
  const next=areaKey()
  if(last!==next){last=next;if(deviceEventMode&&!isRestaurant()&&mode!=='local-sports'&&mode!=='my-sports')void loadEventsNearDevice();else load()}
 })
 void prefetchLocalSports()
 if(direct&&!previewLocationPending)show()
})()
