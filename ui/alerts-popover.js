;(()=>{
 const bell=$('alertBtn')
 if(!bell)return
 const bellSelector='#alertBtn,.masthead-alertBtn'
 const popup=node('section','','alert-popover')
 popup.id='weatherAlertsPopover';popup.hidden=true;popup.setAttribute('aria-labelledby','weatherAlertsTitle')
 const surface=node('div','','alert-popover-surface'), header=node('header','','alert-popover-heading')
 const title=node('h2','Alerts');title.id='weatherAlertsTitle';title.tabIndex=-1
 const status=node('p','','alert-popover-status');status.setAttribute('role','status')
 const list=node('ul','','alert-popover-list'), close=node('button','×','alert-popover-close')
 close.type='button';close.setAttribute('aria-label','Close alerts')
 const school=node('div','','alert-popover-school')
 const schoolTitle=node('h3','School Closures')
 const schoolLink=node('a','','alert-popover-school-link')
 schoolLink.target='_blank';schoolLink.rel='noopener noreferrer'
 const schoolNote=node('p','','alert-popover-school-note')
 school.append(schoolTitle,schoolLink,schoolNote)
 header.append(title,close);surface.append(header,school,status,list);popup.append(surface)
 document.body.append(popup)
 let trigger=null,keyboard=false,raf=0
 // The initial scan may already be underway when this script loads.
 let state=Array.isArray(alerts)?'ready':has()?(busy?'checking':'unavailable'):'idle'
 function prepare(button){
  button.removeAttribute('aria-pressed')
  button.setAttribute('aria-expanded','false')
  button.setAttribute('aria-controls',popup.id)
 }
 prepare(bell);document.querySelectorAll('.masthead-alertBtn').forEach(prepare)
 function paintSchoolClosures(){
  const city=String(prefs.city||areaName||'').trim(), stateName=String(prefs.state||areaState||'').trim()
  if(!has()||!city||!stateName){
   schoolLink.hidden=true;schoolLink.removeAttribute('href')
   schoolNote.textContent=has()?'A city and state are needed. Set them manually if current location is not identified.':'Set your city and state to check school closures.'
   return
  }
  const place=[city,stateName].join(', ')
  const cityKey=city.toLowerCase().replace(/[^a-z]/g,'')
  const stateKey=stateName.toLowerCase().replace(/[^a-z]/g,'')
  // Exact city/state only. This source covers its named district, not every school in the area.
  const slps=['stlouis','saintlouis'].includes(cityKey)&&['mo','missouri'].includes(stateKey)
  const search=new URL('https://www.google.com/search')
  search.searchParams.set('q', 'school district closings and delays in '+place)
  schoolLink.hidden=false
  schoolLink.href=slps?'https://www.slps.org/community/inclement-weather-and-emergency-guidelines':search.href
  schoolLink.textContent=slps?'Saint Louis Public Schools · Official guidance':'Search school closures'
  schoolNote.textContent=slps?place+' · Check your district for current status.':place+' · Confirm results with your school district.'
 }
 function paint(){
  paintSchoolClosures()
  list.replaceChildren()
  if(!has()){status.textContent='Set a location to check for weather alerts.';return}
  if(state==='checking'){status.textContent='Checking National Weather Service…';return}
  if(!Array.isArray(alerts)){status.textContent='Weather alerts are unavailable right now.';return}
  const rows=alerts.filter(a=>!a.expires||Date.parse(a.expires)>Date.now()).sort((a,b)=>b.time-a.time)
  if(!rows.length){status.textContent='No active weather alerts for your area.';return}
  status.textContent=rows.length+' active weather alert'+(rows.length===1?'':'s')+' for your area.'
  for(const a of rows){
   const item=node('li','','alert-popover-item'),name=node('h3',a.title||'Weather alert'),msg=node('p',a.body||''),meta=node('p',a.source||'National Weather Service','alert-popover-meta')
   if(a.expires&&Number.isFinite(Date.parse(a.expires)))meta.textContent+=' · Expires '+stamp(a.expires)
   item.append(name,msg,meta)
   try{
    const url=new URL(a.url)
    if(url.protocol==='https:'&&url.hostname==='forecast.weather.gov'){
     const link=node('a','Official alert information');link.href=url.href;link.target='_blank';link.rel='noopener';item.append(link)
    }
   }catch{}
   list.append(item)
  }
 }
 function place(){
  raf=0
  if(!trigger||popup.hidden)return
  const owner=trigger.closest('dialog'), nav=trigger.closest('.main-masthead')
  if(!trigger.isConnected||owner&&!owner.open||nav?.inert){dismiss(false);return}
  const p=trigger.getBoundingClientRect()
  const leftEdge=window.visualViewport?.offsetLeft||0, topEdge=window.visualViewport?.offsetTop||0
  const available=window.visualViewport?.width||document.documentElement.clientWidth
  const bottomEdge=topEdge+(window.visualViewport?.height||window.innerHeight)
  if(p.bottom<=topEdge||p.top>=bottomEdge){dismiss(false);return}
  const gutter=12,width=Math.min(360,available-2*gutter)
  const left=Math.max(leftEdge+gutter,Math.min(leftEdge+available-gutter-width,p.right-width+24))
  const top=Math.max(topEdge+gutter,p.bottom+10)
  popup.style.setProperty('--alert-left',left+'px')
  popup.style.setProperty('--alert-top',top+'px')
  popup.style.setProperty('--alert-width',width+'px')
  popup.style.setProperty('--alert-max',Math.max(44,Math.min(420,bottomEdge-top-gutter))+'px')
  popup.style.setProperty('--alert-arrow',Math.max(18,Math.min(width-18,p.left+p.width/2-left))+'px')
 }
 function queuePlace(){if(trigger&&!raf)raf=requestAnimationFrame(place)}
 function dismiss(restore){
  if(!trigger)return
  const prev=trigger;trigger=null
  prev.setAttribute('aria-expanded','false');prev.classList.remove('active')
  popup.hidden=true
  if(restore&&prev.isConnected)prev.focus({preventScroll:true})
 }
 function open(button,fromKey=false){
  if(trigger===button){dismiss(fromKey);return}
  if(trigger)dismiss(false)
  trigger=button;keyboard=fromKey
  const host=trigger.closest('dialog')||document.body
  host.append(popup)
  popup.hidden=false;prepare(button)
  button.setAttribute('aria-expanded','true');button.classList.add('active')
  paint();place()
  if(fromKey&&!popup.hidden)title.focus({preventScroll:true})
 }
 bell.onclick=e=>open(bell,e.detail===0)
 document.addEventListener('pulse:alerts-open',e=>open(e.detail.trigger,e.detail.keyboard))
 document.addEventListener('pulse:alerts-status',e=>{state=e.detail;if(trigger)paint()})
 document.addEventListener('pulse:alerts-location',()=>{if(trigger)paintSchoolClosures()})
 close.onclick=e=>dismiss(keyboard||e.detail===0)
 document.addEventListener('pointerdown',e=>{
  if(!trigger||popup.contains(e.target)||e.target.closest?.(bellSelector))return
  dismiss(false)
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!trigger)return
  e.preventDefault();e.stopImmediatePropagation();dismiss(true)
 },true)
 document.addEventListener('focusin',e=>{
  if(!trigger||e.target===trigger||popup.contains(e.target))return
  dismiss(false)
 })
 document.addEventListener('close',e=>{if(trigger&&e.target.contains(trigger))dismiss(false)},true)
 window.addEventListener('scroll',queuePlace,{capture:true,passive:true})
 window.addEventListener('resize',queuePlace,{passive:true})
 window.visualViewport?.addEventListener('scroll',queuePlace,{passive:true})
 window.visualViewport?.addEventListener('resize',queuePlace,{passive:true})
})()
