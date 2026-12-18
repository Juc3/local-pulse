;(()=>{
 if(new URLSearchParams(location.search).get('eventsPreview')!=='1')return
 const mk=(tag,label='',cls='')=>node(tag,label,cls)
 const button=(label,cls='')=>{const b=mk('button',label,cls);b.type='button';return b}
 const detail=mk('dialog','','page events-preview');detail.id='eventsPreview';detail.setAttribute('aria-labelledby','eventsTitle')
 const open=button('Events','ev-open');open.setAttribute('aria-haspopup','dialog');open.setAttribute('aria-controls',detail.id)
 $('forecastBtn').after(open);document.body.append(detail)
 const head=mk('div','','ev-head'), title=mk('h1','Local events'), controls=mk('div','','ev-head-controls')
 title.id='eventsTitle'
 const layout=button('Layout'), back=button('Back to feed');controls.append(layout,back);head.append(title,controls)
 back.onclick=()=>detail.close()
 const locationLine=mk('div','','ev-area'), area=mk('p'), choose=button('Change area')
 choose.onclick=()=>{detail.close();setLocationPanel(true,true)}
 locationLine.append(area,choose)
 const filterRow=mk('nav','','ev-filters');filterRow.setAttribute('aria-label','Event filters')
 const refresh=button('Refresh listings'), summary=mk('p','','ev-summary');summary.setAttribute('role','status')
 const local=mk('section','','ev-section'), nearby=mk('section','','ev-section'), details=mk('details','','ev-sources')
 details.append(mk('summary','Sources and coverage'))
 detail.append(head,locationLine,filterRow,summary,local,nearby,details,refresh)
 let data=null,mode='weekend',job=0
 const options=[['weekend','This weekend'],['all','Upcoming'],['sports','Sports'],['opening','New & upcoming'],['rated','Top rated']];const googlePanel=mk('section','','ev-section ev-google-panel');googlePanel.hidden=true;nearby.after(googlePanel)
 const filters=options.map(([id,name])=>{const b=button(name);b.onclick=()=>{mode=id;draw();if(id==='rated')ratingsPanel()};filterRow.append(b);return [id,b]})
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
 function row(e){
  const item=mk('article','','ev-card'), tag=mk('span',e.openingStatus==='recent'?'Just opened':words[e.type]||'Event','ev-tag'), name=mk('h3',e.title)
  const when=e.timing||(Number.isFinite(e.start)?formatDay.format(e.start)+(e.hasTime?' · '+formatTime.format(e.start)+' CT':''):'Date not listed')
  const where=[e.venue,e.city].filter(Boolean).join(' · ')
  const whereLine=mk('p',where,'ev-place')
  const a=mk('a',e.type==='sports'||e.type==='result'?'Team schedule or results':'Source details')
  a.href=e.url;a.target='_blank';a.rel='noopener noreferrer'
  const meta=mk('div','','ev-meta')
  meta.append(mk('span',e.source+(e.checked?' · checked '+e.checked:'')),a)
  item.append(tag,name,mk('p',when+(e.price?' · '+e.price:''),'ev-when'),whereLine)
  if(e.zone==='drive')item.append(mk('p','About '+e.distance+' mi to the city center, straight line','ev-distance'))
  item.append(meta)
  return item
 }
 function group(target,label,list,empty){
  target.replaceChildren(mk('h2',label))
  if(!list.length){target.append(mk('p',empty,'ev-empty'));return}
  target.append(...list.slice(0,18).map(row))
 }
 function draw(){
  area.textContent=has()?[$('locationName').textContent,previewLocationLabel,prefs.radius+' mi radius'].filter(Boolean).join(' · '):'No area selected'
  for(const [id,b] of filters)b.setAttribute('aria-pressed',String(id===mode))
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
 let ratedArea='',ratedRows=null,connected=null
 function safeLink(label,url){const a=mk('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function creditBlock(credits){
  const p=mk('p','','ev-maps-credit');p.append(document.createTextNode('Google Maps'))
  for(const c of credits||[]){p.append(document.createTextNode(' · '),c.link?safeLink(c.name,c.link):document.createTextNode(c.name))}
  return p
 }
 function renderRatings(){
  const head=mk('h2','Top-rated nearby'), p=mk('p','','ev-summary'), go=button('Load Google ratings')
  googlePanel.replaceChildren(head,p)
  if(!has()||previewLocationPending){p.textContent='Choose a location first.';return}
  if(connected===null){p.textContent='Checking the Google Places connection…';return}
  if(!connected){p.textContent='Google Places isn’t connected for this preview. No ratings or reviews are shown.';return}
  p.textContent=ratedRows?'Sorted by Google star rating among the places returned, with at least '+ratedRows.minReviews+' reviews, within '+ratedRows.miles+' mi. This is not a ranking of every restaurant.':'Load a list of rated restaurants near the selected location.'
  go.textContent=ratedRows?'Refresh Google ratings':'Load Google ratings';googlePanel.append(go)
  go.onclick=async()=>{
   go.disabled=true;p.textContent='Loading Google ratings…'
   try{
    const rows=await api('restaurant-ratings');if(!detail.open||mode!=='rated')return
    ratedRows=rows;renderRatings()
   }catch{p.textContent='Google ratings couldn’t load. Try again.';go.disabled=false}
  }
  if(!ratedRows)return
  if(!ratedRows.places.length)googlePanel.append(mk('p','No restaurants met the review-count cutoff in these results.','ev-empty'))
  for(const x of ratedRows.places){
   const card=mk('article','','ev-card ev-google-card'), showReviews=button('What people are saying'), reviewsBox=mk('div','','ev-reviews')
   reviewsBox.hidden=true
   card.append(mk('h3',x.name),mk('p',x.address,'ev-place'),mk('p',x.rating.toFixed(1)+' / 5 · '+x.reviewCount.toLocaleString()+' reviews','ev-when'),creditBlock(x.credits))
   if(x.link)card.append(safeLink('Open in Google Maps',x.link))
   card.append(showReviews,reviewsBox);googlePanel.append(card)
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
  if(!has()||previewLocationPending||connected!==null)return
  try{const status=await api('restaurant-status');if(ratedArea===key)connected=!!status.connected}catch{if(ratedArea===key)connected=false}
  if(detail.open&&mode==='rated')renderRatings()
 }
 detail.addEventListener('close',()=>{ratedRows=null;connected=null;googlePanel.replaceChildren()})
 function show(){if(detail.open)return;detail.showModal();detail.scrollTop=0;load();if(mode==='rated')ratingsPanel()}
 open.onclick=show;refresh.onclick=load
 document.addEventListener('pulse:preview-area-ready',()=>{if(detail.open)load();else show()},{once:true})
 let last=''
 document.addEventListener('pulse:feed-render',()=>{if(previewLocationPending||!detail.open||!has())return;const next=[prefs.lat,prefs.lon,prefs.radius].join(':');if(last&&last!==next)load();last=next})
 const lab=mk('section','','ev-lab');lab.id='eventsLayout';lab.setAttribute('aria-label','Events layout');lab.hidden=true
 layout.setAttribute('aria-controls',lab.id);layout.setAttribute('aria-expanded','false');layout.onclick=()=>{lab.hidden=!lab.hidden;layout.setAttribute('aria-expanded',String(!lab.hidden))}
 head.after(lab)
 lab.append(mk('h2','Events layout'),mk('p','Preview only. Copy your values to share them; nothing is published.'))
 const fields=[
  ['title','Card title','--event-title',18,28,20],
  ['details','Details text','--event-subtitle',13,20,15],
  ['padding','Card padding','--event-padding',8,24,13],
  ['spacing','Card spacing','--event-gap',4,20,8],
  ['rounding','Corner radius','--event-radius',0,24,12]
 ]
 const edits={}, sliders={};let saved={}
 try{saved=JSON.parse(localStorage.getItem('localPulseEventsLayoutV1')||'{}')??{}}catch{}
 const grid=mk('div','','ev-lab-grid'), out=mk('input'), status=mk('p','','ev-layout-note'), copy=button('Copy values'), reset=button('Reset')
 out.type='text';out.readOnly=true;out.setAttribute('aria-label','Events layout values');status.setAttribute('role','status')
 function showValues(persist=false){
  for(const [id,_,prop] of fields){
   sliders[id].input.value=String(edits[id]);sliders[id].value.textContent=edits[id]+' px';sliders[id].input.setAttribute('aria-valuetext',edits[id]+' pixels')
   detail.style.setProperty(prop,edits[id]+'px')
  }
  out.value='Events v1 · '+fields.map(([id])=>id+'='+edits[id]+'px').join(' · ')
  if(persist)try{localStorage.setItem('localPulseEventsLayoutV1',JSON.stringify(edits))}catch{}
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
 if(!previewLocationPending)show()
})()
