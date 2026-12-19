;(()=>{
 const direct=previewQuery.get('eventsPreview')==='1'
 const ratingsDesign=fullAppPreview&&previewQuery.get('ratingsDesign')==='1'
 const designRatings={places:[
  {name:'Sample Corner Café',address:'Example only',rating:4.8,reviewCount:126},
  {name:'Sample Main Street Bistro',address:'Example only',rating:4.7,reviewCount:94},
  {name:'Sample Market Grill',address:'Example only',rating:4.6,reviewCount:211}
 ]}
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
 const layout=button('Layout'), back=button('Back to feed');controls.append(layout,back);head.append(title,controls)
 back.onclick=()=>detail.close()
 const locationLine=mk('div','','ev-area'), area=mk('p'), choose=button('Change area')
 choose.onclick=()=>{detail.close();setLocationPanel(true,true)}
 locationLine.append(area,choose)
 const filterRow=mk('nav','','ev-filters');filterRow.setAttribute('aria-label','Event filters')
 const refresh=button('Refresh listings'), summary=mk('p','','ev-summary');summary.setAttribute('role','status')
 const local=mk('section','','ev-section'), nearby=mk('section','','ev-section'), details=mk('details','','ev-sources')
 details.append(mk('summary','Sources and coverage'))
 const restaurantNav=mk('nav','','ev-filters ev-restaurant-nav');restaurantNav.setAttribute('aria-label','Restaurant filters');restaurantNav.hidden=true
 detail.append(head,locationLine,filterRow,restaurantNav,summary,local,nearby,details,refresh)
 if(fullAppPreview)pinInsideMainPage(detail)
 if(eventDock)detail.append(eventDock)
 let data=null,mode=ratingsDesign?'rated':'weekend',job=0
 const options=[['weekend','This weekend'],['all','Upcoming'],['sports','Sports']]
 options.push(...(fullAppPreview?[['restaurants','Near Me restaurants']]:[['opening','New & upcoming'],['rated','Top rated']]))
 const googlePanel=mk('section','','ev-section ev-google-panel');googlePanel.hidden=true;nearby.after(googlePanel)
 const isRestaurant=()=>mode==='opening'||mode==='rated'
 function switchMode(id){
  mode=id==='restaurants'?(isRestaurant()?mode:'opening'):id
  draw();if(mode==='rated')ratingsPanel()
 }
 const chipPaths={
  weekend:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v5m10-5v5M3 11h18m-14 5h3m4 0h3',
  all:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
  sports:'M3 16c-1-4 3-9 7-9l3 1 1 3c-1 4-5 8-9 7l-2-2Zm4-1 4-4m-4 0 3 3m-5-2 3 3m4 5 7-14c1-2 4-1 3 1l-8 14',
  restaurants:'M4 3v5a3 3 0 0 0 6 0V3M7 3v18m11-18c-2 2-3 5-3 9h4m0-9v18',
  opening:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v5m10-5v5M3 11h18m-9 2v6m-3-3h6',
  rated:'m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.7l6.4-.9L12 3Z'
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
 const restaurantFilters=fullAppPreview?makeFilters(restaurantNav,[['opening','New & upcoming'],['rated','Top rated & reviews']]):[]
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
 let directionsId=0, activeDirections=null
 function directions(destination,label){
  const wrapper=mk('div','','ev-directions'), navigate=button('Navigate','ev-nav-button'), options=mk('div','','ev-map-options')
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
   activeDirections?.(false);setOpen(true);activeDirections=setOpen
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
  const when=e.timing||(Number.isFinite(e.start)?formatDay.format(e.start)+(e.hasTime?' · '+formatTime.format(e.start)+' CT':''):'Date not listed')
  const where=[e.venue,e.city].filter(Boolean).join(' · ')
  const whereLine=mk('p',where,'ev-place')
  const a=mk('a',e.type==='sports'||e.type==='result'?'Team schedule or results':'Source details')
  a.href=e.url;a.target='_blank';a.rel='noopener noreferrer'
  const meta=mk('div','','ev-meta')
  meta.append(mk('span',e.source+(e.checked?' · checked '+e.checked:'')),a)
  item.append(tag,name,mk('p',when+(e.price?' · '+e.price:''),'ev-when'),whereLine)
  if(e.zone==='drive')item.append(mk('p','About '+e.distance+' mi to the city center, straight line','ev-distance'))
  const destination=fullAppPreview?destinationForEvent(e):''
  if(destination)item.append(directions(destination,e.title))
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
  restaurantNav.hidden=!fullAppPreview||!isRestaurant()
  for(const [id,b] of filters)b.setAttribute('aria-pressed',String(id==='restaurants'?isRestaurant():id===mode))
  for(const [id,b] of restaurantFilters)b.setAttribute('aria-pressed',String(id===mode))
  const [from,to]=dates(), list=(data?.events||[]).filter(e=>{
   if(mode==='opening')return e.type==='opening'
   if(mode==='sports')return e.type==='sports'||e.type==='result'
   if(mode==='weekend')return e.type!=='result'&&e.type!=='opening'&&iso(e.start)>=from&&iso(e.start)<=to
   return e.type!=='result'&&e.type!=='opening'
  })
  if(mode==='sports')list.sort((a,b)=>Number(a.type==='result')-Number(b.type==='result')||a.start-b.start)
  const h=mode==='opening'?'New & upcoming restaurants':mode==='sports'?'Local sports':mode==='all'?'Upcoming nearby':'This weekend nearby'
  const ls=list.filter(x=>x.zone==='local'), rs=list.filter(x=>x.zone==='drive')
  group(local,h,ls,data?'No matching listings from the sources checked.':'')
  group(nearby,'Worth the drive',rs,data?'No matching listings outside your radius.':'')
  nearby.hidden=!data||!rs.length
  local.hidden=!data
  details.hidden=!data
  googlePanel.hidden=mode!=='rated'
  if(mode==='rated'){local.hidden=true;nearby.hidden=true;details.hidden=true;refresh.hidden=true;summary.textContent='Restaurants, separate from new openings.';return}
  refresh.hidden=false
  if(data){
   summary.textContent=data.limited?'Coverage is limited. Some live feeds didn’t respond; checked listings are dated.':'From linked local sources. Confirm times, prices, and cancellations before leaving.'
   while(details.children.length>1)details.lastElementChild.remove()
   details.append(mk('p',data.scope+' · Radius uses straight-line distance to each listing’s city center. This is not a complete calendar.'))
   for(const s of data.sources||[]){
    const x=mk('p');const a=mk('a',s.name);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';x.append(a,document.createTextNode(' · '+s.status));details.append(x)
   }
  }
 }
 async function load(){
  const run=++job
  data=null;summary.textContent=previewLocationPending?'Getting your current location…':has()?'Checking local event and team calendars…':'Choose a city or use Locate me to see listings.'
  draw();if(!has()||previewLocationPending)return
  refresh.disabled=true
  try{const got=await api('local-events');if(run===job&&detail.open){data=got;draw()}}
  catch{if(run===job)summary.textContent='Listings could not load. Try Refresh listings.'}
  finally{if(run===job)refresh.disabled=false}
 }
 let ratedArea='',ratedRows=null,connected=null,supportsReviews=false,googleDemo=false
 function safeLink(label,url){const a=mk('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function creditBlock(credits){
  const p=mk('p','','ev-maps-credit');p.append(document.createTextNode('Google Maps'))
  for(const c of credits||[]){p.append(document.createTextNode(' · '),c.link?safeLink(c.name,c.link):document.createTextNode(c.name))}
  return p
 }
 function renderRatings(){
  const head=mk('h2','Top-rated nearby'), p=mk('p','','ev-summary'), go=button('Load Google ratings')
  googlePanel.replaceChildren(head,p)
  let rows=ratedRows
  if(ratingsDesign){
   p.textContent='Design preview. These restaurants, stars, and review counts are fictional. No live Google data.'
   rows=designRatings
  }else{
   if(!has()||previewLocationPending){p.textContent='Choose a location first.';return}
   if(connected===null){p.textContent='Checking the Google Places connection…';return}
   if(!connected){p.textContent='Google Places isn’t connected yet. Live ratings will appear here once it is enabled.';return}
   p.textContent=rows?'Sorted by Google star rating among the places returned, with at least '+rows.minReviews+' reviews, within '+rows.miles+' mi. This is not a ranking of every restaurant.':'Load a list of rated restaurants near the selected location.'
   if(googleDemo)googlePanel.append(mk('p','Private Google Places demo: written reviews aren’t included.','ev-summary'))
   googlePanel.append(safeLink('Google Maps review policy','https://support.google.com/contributionpolicy/answer/7400114'))
   go.textContent=rows?'Refresh Google ratings':'Load Google ratings';googlePanel.append(go)
   go.onclick=async()=>{
    const requestArea=ratedArea
    go.disabled=true;p.textContent='Loading Google ratings…'
    try{
     const response=await api('restaurant-ratings');if(!detail.open||mode!=='rated'||ratedArea!==requestArea)return
     ratedRows=response;renderRatings()
    }catch{p.textContent='Google ratings couldn’t load. Try again.';go.disabled=false}
   }
  }
  if(!rows)return
  if(!rows.places.length)googlePanel.append(mk('p','No restaurants met the review-count cutoff in these results.','ev-empty'))
  for(const x of rows.places){
   const card=mk('article','','ev-card ev-google-card'), showReviews=button('What people are saying'), reviewsBox=mk('div','','ev-reviews')
   reviewsBox.hidden=true
   const stars=mk('span','★','ev-rating-star');stars.setAttribute('aria-hidden','true')
   const rating=mk('p','','ev-when ev-rating-line');rating.append(stars,mk('strong',x.rating.toFixed(1)+' / 5'),mk('span',x.reviewCount.toLocaleString()+' ratings','ev-place'))
   card.append(mk('h3',x.name),rating,mk('p',x.address,'ev-place'))
   if(!ratingsDesign)card.append(creditBlock(x.credits))
   if(x.link)card.append(safeLink('Open in Google Maps',x.link))
   if(!ratingsDesign&&fullAppPreview&&x.address)card.append(directions(x.address,x.name))
   if(!ratingsDesign&&supportsReviews)card.append(showReviews,reviewsBox)
   googlePanel.append(card)
   let fetched=false
   showReviews.setAttribute('aria-expanded','false')
   showReviews.onclick=async()=>{
    reviewsBox.hidden=!reviewsBox.hidden;showReviews.setAttribute('aria-expanded',String(!reviewsBox.hidden))
    if(reviewsBox.hidden||fetched)return
    const wait=mk('p','Loading reviews…');reviewsBox.replaceChildren(wait);showReviews.disabled=true
    try{
     const d=await api('restaurant-reviews',{id:x.id})
     if(!detail.open||mode!=='rated')return
     fetched=true
     reviewsBox.replaceChildren(creditBlock(d.credits))
     reviewsBox.append(mk('p','Reviews shown in Google’s relevance order.','ev-summary'))
     if(!d.reviews.length)reviewsBox.append(mk('p','No attributed written reviews were returned.'))
     for(const r of d.reviews){
      const block=mk('figure','','ev-review'), author=mk('figcaption',r.author)
      if(r.profile)author.replaceChildren(safeLink(r.author,r.profile))
      if(r.avatar){const img=mk('img');img.src=r.avatar;img.alt='';img.referrerPolicy='no-referrer';author.prepend(img)}
      const stamp=[Number.isFinite(r.rating)?r.rating+' / 5':'',r.published?String(r.published).slice(0,10):'',r.visit?.year&&r.visit?.month?'Visited '+r.visit.year+'-'+String(r.visit.month).padStart(2,'0'):''].filter(Boolean).join(' · ')
      block.append(mk('blockquote',r.content),author,mk('p',stamp),safeLink('Read this review on Google Maps',r.link));reviewsBox.append(block)
     }
     if(d.link)reviewsBox.append(safeLink('View more on Google Maps',d.link))
    }catch{wait.textContent='Reviews couldn’t load. Close and reopen to retry.'}
    finally{showReviews.disabled=false}
   }
  }
 }
 async function ratingsPanel(){
  const key=[prefs.lat,prefs.lon,prefs.radius].join(':')
  if(key!==ratedArea){ratedArea=key;ratedRows=null;connected=null}
  renderRatings()
  if(ratingsDesign||!has()||previewLocationPending||connected!==null)return
  try{const status=await api('restaurant-status');if(ratedArea===key){connected=!!status.connected;supportsReviews=status.reviews===true;googleDemo=status.demo===true}}catch{if(ratedArea===key)connected=false}
  if(detail.open&&mode==='rated')renderRatings()
 }
 detail.addEventListener('close',()=>{activeDirections?.(false);activeDirections=null;ratedRows=null;connected=null;googlePanel.replaceChildren()})
 function show(){if(detail.open)return;detail.showModal();detail.scrollTop=0;load();if(mode==='rated')ratingsPanel()}
 open.onclick=show;refresh.onclick=load
 document.addEventListener('pulse:preview-area-ready',()=>{if(detail.open){load();if(mode==='rated')ratingsPanel()}else if(direct)show()},{once:true})
 let last=''
 document.addEventListener('pulse:feed-render',()=>{if(previewLocationPending||!detail.open||!has())return;const next=[prefs.lat,prefs.lon,prefs.radius].join(':');if(last&&last!==next){load();if(mode==='rated')ratingsPanel()}last=next})
 const lab=mk('section','','ev-lab');lab.id='eventsLayout';lab.setAttribute('aria-label','Events layout');lab.hidden=true
 layout.setAttribute('aria-controls',lab.id);layout.setAttribute('aria-expanded','false');layout.onclick=()=>{lab.hidden=!lab.hidden;layout.setAttribute('aria-expanded',String(!lab.hidden))}
 head.after(lab)
 lab.append(mk('h2','Events layout'),mk('p','Preview only. Copy your values to share them; nothing is published.'))
 const fields=[
  ['title','Card title','--event-title',18,28,20],
  ['details','Details text','--event-subtitle',13,20,fullAppPreview?17:15],
  ['padding','Card padding','--event-padding',8,24,fullAppPreview?15:13],
  ['spacing','Card spacing','--event-gap',4,20,fullAppPreview?14:8],
  ['rounding','Corner radius','--event-radius',0,24,fullAppPreview?24:12]
 ]
 const layoutKey=fullAppPreview?'localPulseEventsLayoutV003':'localPulseEventsLayoutV1'
 const edits={}, sliders={};let saved={}
 try{saved=JSON.parse(localStorage.getItem(layoutKey)||'{}')??{}}catch{}
 const grid=mk('div','','ev-lab-grid'), out=mk('input'), status=mk('p','','ev-layout-note'), copy=button('Copy values'), reset=button('Reset')
 out.type='text';out.readOnly=true;out.setAttribute('aria-label','Events layout values');status.setAttribute('role','status')
 function showValues(persist=false){
  for(const [id,_,prop] of fields){
   sliders[id].input.value=String(edits[id]);sliders[id].value.textContent=edits[id]+' px';sliders[id].input.setAttribute('aria-valuetext',edits[id]+' pixels')
   detail.style.setProperty(prop,edits[id]+'px')
  }
  out.value='Events v1 · '+fields.map(([id])=>id+'='+edits[id]+'px').join(' · ')
  if(persist)try{localStorage.setItem(layoutKey,JSON.stringify(edits))}catch{}
 }
 for(const [id,label,_,min,max,base] of fields){
  edits[id]=Number.isInteger(saved[id])&&saved[id]>=min&&saved[id]<=max?saved[id]:base
  const l=mk('label'),v=mk('output'),input=mk('input');input.type='range';input.min=min;input.max=max;input.step='1';input.setAttribute('aria-label',label)
  l.append(mk('span',label),v,input);grid.append(l);sliders[id]={input,value:v}
  input.oninput=()=>{edits[id]=+input.value;showValues(true);status.textContent=''}
 }
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(out.value);status.textContent='Copied. Paste these values into our chat.'}catch{out.focus();out.select();status.textContent='Select and copy this line to share your values.'}}
 reset.onclick=()=>{for(const [id,_,prop,min,max,base] of fields)edits[id]=base;showValues(true);status.textContent='Layout reset.'}
 const labButtons=mk('div','','ev-lab-buttons');labButtons.append(copy,reset)
 lab.append(grid,labButtons,out,status);showValues()
 if((direct||ratingsDesign)&&!previewLocationPending)show()
})()
