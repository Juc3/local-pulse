;(()=>{
 if(!fullAppPreview&&previewQuery.get('recapPreview')!=='1')return
 const box=node('section','','home-recap');box.id='homeRecap';box.setAttribute('aria-labelledby','recapTitle')
 const head=node('div','','recap-head'), label=node('div','NEARBY UPDATES','recap-eyebrow'), title=node('h2','Since you last checked'), body=node('ul','','recap-rows')
 title.id='recapTitle';head.append(label,title,node('p','News, alerts, and road updates','recap-deck'))
 const message=node('p','','recap-message'), meta=node('p','','recap-meta'), mark=node('button','Mark caught up','recap-mark')
 const demoButton=node('button','Try sample updates','recap-mark recap-demo');demoButton.type='button'
 let demo=false,demoDone=false
 demoButton.onclick=()=>{demo=!demo;demoDone=false;demoButton.textContent=demo?'Switch to live updates':'Try sample updates';renderRecap()}
 demoButton.hidden=fullAppPreview
 mark.type='button';message.setAttribute('role','status');body.setAttribute('aria-label','Nearby updates')
 const contents=node('div','','recap-contents');contents.id='recapContents'
 const footer=node('div','','recap-footer'),expand=node('button','','recap-expand')
 expand.type='button';expand.setAttribute('aria-controls',contents.id)
 const ns='http://www.w3.org/2000/svg',glyph=document.createElementNS(ns,'svg'),corners=document.createElementNS(ns,'path')
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'22',height:'22',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))glyph.setAttribute(key,value)
 glyph.append(corners);expand.append(glyph)
 function setExpanded(on){
  contents.hidden=!on;corners.setAttribute('d',on?'M5 15h4v4m10-10h-4V5':'M14 5h5v5M10 19H5v-5');expand.setAttribute('aria-expanded',String(on))
  expand.setAttribute('aria-label',(on?'Minimize':'Maximize')+' since you last checked')
 }
 expand.onclick=()=>setExpanded(contents.hidden)
 contents.append(message,body,meta,mark,demoButton);footer.append(expand);box.append(head,contents,footer)
 setExpanded(!fullAppPreview);$('feed').before(box)
 const storage='localPulseRecapV1';let saved={}
 try{const x=JSON.parse(localStorage.getItem(storage));if(x&&typeof x==='object'&&!Array.isArray(x))saved=x}catch{}
 const ttl=7*86400000
 const key=()=>[prefs.lat.toFixed(3),prefs.lon.toFixed(3),prefs.radius].join(',')
 const storyKey=x=>String(x.title||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,170)
 const alertKey=x=>[x.title,x.time,x.expires].join('|').slice(0,220)
 const closing=x=>x.category==='traffic'&&/\b(road|highway|street|bridge|interstate|route|lane|ramp)\b/i.test(x.title)&&/\b(closures?|closed|shut down|will close)\b/i.test(x.title)&&!/\b(reopen\w*|now open|reopened|no closures?|closures? lifted)\b/i.test(x.title)
 const areaAlerts=()=>Array.isArray(alerts)?alerts.filter(x=>!x.expires||x.expires>Date.now()):[]
 const areaStories=()=>items.filter(x=>x.title&&Number.isFinite(x.time)&&x.time>0&&x.time<=Date.now()+300000&&x.time>Date.now()-ttl)
 function storeBaseline(area,prior,manual=false){
  const now=Date.now(), next={...(prior??{}),date:now}
  if(news?.success&&(manual||!next.stories))next.stories={time:now,keys:[...new Set([...(next.stories?.keys??[]).slice(-65),...areaStories().map(storyKey)])].slice(-650)}
  if(Array.isArray(alerts)&&(manual||!next.alerts))next.alerts={time:now,keys:areaAlerts().map(alertKey).slice(0,100)}
  if(!next.stories&&!next.alerts)return
  delete saved[area];saved[area]=next
  const order=Object.keys(saved)
  if(order.length>8)for(const k of order.slice(0,-8))delete saved[k]
  try{localStorage.setItem(storage,JSON.stringify(saved))}catch{}
  return next
 }
 function renderRecap(){
  box.hidden=filter!=='all'||!!source
  if(box.hidden)return
  const set=(summary,note='',entries=[])=>{
   if(message.textContent!==summary)message.textContent=summary
   meta.textContent=note
   body.replaceChildren(...entries.map(({story,type})=>{
    const li=node('li',''), b=node('button','','recap-row'), kind=node('span',type,'recap-type'), word=node('strong',story.title,'recap-title'), origin=node('span',story.source||'Local source','recap-source')
    b.type='button';b.append(kind,word,origin);b.onclick=()=>openStory(story);li.append(b);return li
   }))
   body.hidden=!entries.length
  }
  mark.hidden=true
  if(demo){
   const demoStories=[
    {type:'Sample weather alert',story:{title:'Sample: Storm watch',source:'Demo · not a live alert',time:Date.now(),body:'This is a fictional update to demonstrate the home recap. Open the Weather Alerts tab to see official reports for your location.'}},
    {type:'Sample road notice',story:{title:'Sample: Temporary closure on Example Avenue',source:'Demo · not a real closure',time:Date.now(),body:'This is a fictional road notice to show what a reported closure looks like in the recap.'}},
    {type:'Sample local story',story:{title:'Sample: The library adds evening hours',source:'Demo · not a real story',time:Date.now(),body:'This is sample article text. The real recap opens stories from your local sources inside the app.'}}
   ]
   set(demoDone?'You’re caught up in the demo.':'Here’s what new updates could look like.','Sample data only. Your live check history won’t change.',demoDone?[]:demoStories)
   mark.hidden=demoDone;mark.onclick=()=>{demoDone=true;renderRecap()};return
  }
  if(!has()){set('Choose a city to start checking nearby updates.','This preview only saves your check history on this device.');return}
  const id=key();let prev=saved[id]
  // Never treat a pending or unavailable source as an empty, successful check.
  if(!busy&&((news?.success&&!prev?.stories)||(Array.isArray(alerts)&&!prev?.alerts)))prev=storeBaseline(id,prev)??prev
  const areaCurrent=areaAlerts(), storyHistory=new Set(prev?.stories?.keys||[]), alertHistory=new Set(prev?.alerts?.keys||[])
  const newAlerts=areaCurrent.filter(x=>!alertHistory.has(alertKey(x)))
  const fresh=prev?.stories?areaStories().filter(x=>x.time>prev.stories.time&&!storyHistory.has(storyKey(x))):[]
  const closures=fresh.filter(closing), ordinary=fresh.filter(x=>!closing(x))
  // Reserve space for distinct traffic and news items instead of letting one
  // source dominate the top of the feed.
  const featured=[...newAlerts.slice(0,2).map(story=>({story,type:'NWS alert'})),...closures.slice(0,1).map(story=>({story,type:'Reported closure'})),...ordinary.slice(0,2).map(story=>({story,type:story.category==='traffic'?'Traffic report':story.category==='government'?'Local government':story.category==='public'?'Public info':'Local story'}))].slice(0,4)
  const unavailable=busy?'Checking more sources…':[!Array.isArray(alerts)?'Weather alerts not checked.':'',!news?.success?'Some headlines are unavailable.':''].filter(Boolean).join(' ')
  const note=[prev?.date?'Last caught up '+stamp(prev.date)+'.':'First check for this area.',unavailable].filter(Boolean).join(' ')
  if(featured.length)set(prev?'New from your local sources.':'Current weather alerts.',note,featured)
  else set(!prev?(busy?'Checking nearby sources…':'Couldn’t complete the first check. Try refreshing.'):(busy?'Checking for new updates…':'No new updates from the sources checked.'),note)
  mark.hidden=busy||!featured.length||!(news?.success||Array.isArray(alerts))
  mark.onclick=()=>{storeBaseline(id,prev,true);renderRecap()}
 }
 document.addEventListener('pulse:feed-render',renderRecap)
 renderRecap()
})()
