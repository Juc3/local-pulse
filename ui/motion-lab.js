;(()=>{
 if(!fullAppPreview||typeof Element.prototype.animate!=='function')return
 const root=document.documentElement, key='localPulseMotionB', media=matchMedia('(prefers-reduced-motion: reduce)')
 const options={expressive:{label:'Expressive',factor:1},quick:{label:'Quick',factor:.55},still:{label:'Still',factor:0}}
 const running=new Set(), arrivals=new Set(), playing=new WeakMap(), presented=new WeakMap()
 const maxArrivals=3
 let mode='expressive', lastRoute='', lastIndex=0, nextDirection=1, stagedTab='', nextFeedPass=false, settingsStamp='', tabSurface=null, tabVisit=false
 try{const saved=localStorage.getItem(key);if(Object.hasOwn(options,saved))mode=saved}catch{}
 root.classList.add('motion-b')
 const settings=document.querySelector('#settings')
 const lab=node('section','','motion-lab')
 const kicker=node('p','0.0.4 B · Private experiment','motion-kicker'), title=node('h2','Motion Lab')
 title.id='motionLabTitle';lab.setAttribute('aria-labelledby',title.id)
 const row=node('div','','motion-options'), caption=node('p','Change the feel of taps and screen changes without changing the feed.')
 const status=node('output','','motion-lab-output');status.setAttribute('aria-live','polite')
 const buttons=new Map()
 for(const [id,o] of Object.entries(options)){
  const button=node('button',o.label);button.type='button'
  button.addEventListener('click',()=>{mode=id;try{localStorage.setItem(key,id)}catch{};sync()})
  row.append(button);buttons.set(id,button)
 }
 lab.append(kicker,title,caption,row,status)
 settings?.querySelector('.settings-stack')?.prepend(lab)
 const systemReduced=()=>media.matches||document.body.classList.contains('reduce')
 const active=()=>options[mode].factor>0&&!systemReduced()
 function sync(){
  const stamp=mode+'/'+systemReduced()
  if(stamp===settingsStamp)return
  settingsStamp=stamp
  root.classList.toggle('motion-enabled',active())
  for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===mode))
  if(!active())for(const a of [...running])a.cancel()
  status.textContent=systemReduced()?'Reduce Motion is on. Extra animations are off.':mode==='still'?'Extra animations are off.':mode==='quick'?'Shorter transitions, with the same feedback.':'Full motion for taps, tabs, and screens.'
 }
 media.addEventListener?.('change',sync)
 new MutationObserver(sync).observe(document.body,{attributeFilter:['class']});sync()

 const out='cubic-bezier(.16,.84,.24,1)', spring='cubic-bezier(.2,.75,.32,1)', steady='cubic-bezier(.2,.55,.4,1)'
 function stop(animation){arrivals.delete(animation);running.delete(animation);animation.cancel()}
 function play(el,frames,duration,delay=0,kind='arrive',easing=out){
  if(!active()||!el?.isConnected||el.closest('[hidden],dialog:not([open])'))return
  const map=playing.get(el)||new Map();playing.set(el,map);map.get(kind)?.cancel()
  if(kind==='arrive')while(arrivals.size>=maxArrivals)stop(arrivals.values().next().value)
  let animation
  try{animation=el.animate(frames,{duration:Math.round(duration*options[mode].factor),delay:Math.round(delay*options[mode].factor),easing,fill:'none'})}catch{return}
  running.add(animation);if(kind==='arrive')arrivals.add(animation);map.set(kind,animation)
  const clean=()=>{running.delete(animation);arrivals.delete(animation);if(map.get(kind)===animation)map.delete(kind)}
  animation.addEventListener('cancel',clean,{once:true});animation.addEventListener('finish',clean,{once:true})
  return animation
 }
 const actionable='button,summary,a[href],input:not([type="text"]):not([type="search"]),select,[role="button"],[role="tab"]'
 // The existing click is never intercepted. Scrolling does not trigger press feedback.
 document.addEventListener('click',e=>{
  const hit=e.target instanceof Element?e.target:null
  const date=hit?.closest('#weather .ws-week-row, #weather .ws-hours li')
  if(date&&!hit.closest(actionable)){
   const detail=date.querySelector('.ws-range-track i,time, strong')||date
   play(detail,[{scale:'.93',opacity:.7},{scale:'1.06',opacity:1,offset:.55},{scale:'1',opacity:1}],260,0,'tap',spring)
  }
  const b=hit?.closest(actionable)
  if(!b||b.matches(':disabled,[aria-disabled="true"]'))return
  if(b.matches('#run')||b.matches('#more')||b.closest('.world-head')&&b.textContent==='Refresh headlines'||b.textContent==='Retry headlines')tabVisit=false
  if(b.matches('.headline-action'))return // Reader entrance gives feedback; never box a headline.
  const nav=b.closest('nav.filters, .ev-app-dock, .main-page-dock, .news-modes, .ev-filters, .road-tabs')
  const icon=b.querySelector('svg,[aria-hidden="true"]')
  if(nav&&icon&&!nav.matches('nav.filters,.ev-app-dock,.main-page-dock')){
   play(icon,[{scale:'.82'},{scale:'1.15',offset:.55},{scale:'1'}],225,0,'tap',spring)
  }else{
   const primary=nav?.matches('nav.filters,.ev-app-dock,.main-page-dock')
   play(b,[{scale:primary?'.91':'.94'},{scale:primary?'1.035':'1.03',offset:.62},{scale:'1'}],190,0,'tap',spring)
  }
  if(b.closest('#weather')&&b.textContent==='Refresh weather'){
   const title=document.querySelector('#weather .ws-temperature')
   if(title)reveal([title],{from:5,limit:1,duration:240,opacity:.64})
  }
  if(nav&&b.hasAttribute('data-filter')){
   const tabs=[...nav.querySelectorAll('[data-filter]')],to=tabs.indexOf(b)
   nextDirection=to===lastIndex?1:Math.sign(to-lastIndex);lastIndex=to
   stagedTab=b.dataset.filter
  }
  const panel=b.closest('dialog')
  if(panel&&(b.closest('.ev-filters,.ev-sport-modes')||b.id==='roadBtn'||b.id==='crashBtn')){
   requestAnimationFrame(()=>reveal(panel.querySelectorAll('.ev-section:not([hidden]) > *, .my-sports-panel:not([hidden]) > *'),{from:11,limit:2,duration:235}))
  }
  if(!panel&&(b.id==='roadBtn'||b.id==='crashBtn')){
   requestAnimationFrame(()=>reveal(document.querySelectorAll('#roads:not([hidden]),#crashes:not([hidden])'),{from:9,limit:1,duration:235}))
  }
 },true)
 document.addEventListener('submit',e=>{if(e.target?.id==='locationForm')tabVisit=false},true)
 document.addEventListener('focusin',e=>{
  if(e.target instanceof Element&&e.target.matches('#locationInput'))
   play(e.target,[{scale:'.985'},{scale:'1.01',offset:.6},{scale:'1'}],195,0,'tap',spring)
 },true)
 const locationPanel=document.querySelector('#locationPanel')
 if(locationPanel)new MutationObserver(()=>{
  if(!locationPanel.hidden)reveal([locationPanel],{from:9,limit:1,duration:235})
 }).observe(locationPanel,{attributes:true,attributeFilter:['hidden']})
 document.addEventListener('change',e=>{
  if(e.target instanceof Element&&e.target.matches('select,input[type="checkbox"],input[type="radio"]'))
   play(e.target,[{scale:'.93'},{scale:'1.04',offset:.62},{scale:'1'}],190,0,'tap',spring)
 },true)

 function visible(el){
  return el?.isConnected&&!el.closest('[hidden],dialog:not([open])')&&!el.matches('nav:not(.ev-filters),.main-masthead,.main-page-dock')
 }
 function reveal(nodes,{from=12,x=0,limit=3,duration=290,step=12,opacity=.58}={}){
  let i=0
  for(const el of nodes) {
   if(i>=limit)break
   if(!visible(el))continue
   play(el,[{opacity,translate:x+'px '+from+'px'},{opacity:1,translate:'0px 0px'}],duration,i++*step)
  }
 }
 function surfaceEntry(el,x){
  tabSurface?.cancel()
  for(const arrival of [...arrivals])stop(arrival)
  // Tabs have one bounded horizontal move. No vertical movement, scale, or child cascade.
  tabSurface=play(el,[{opacity:.77,translate:x+'px 0px'},{opacity:1,translate:'0px 0px'}],215,0,'tab-surface',steady)
 }
 function dialogChanged(dialog){
  if(dialog.open){
   if(presented.get(dialog))return
   presented.set(dialog,true)
   if(dialog.id==='eventsPreview'){
    tabVisit=true
    surfaceEntry(dialog.querySelector('.ev-motion-surface'),12)
    return
   }
   let elements=[]
   if(dialog.id==='weather')elements=[dialog.querySelector(':scope > .line'),dialog.querySelector('.ws-dashboard'),dialog.querySelector('.ws-week-panel')]
   else if(dialog.id==='reader')elements=[dialog.querySelector('#articlePicture:not(:empty)'),dialog.querySelector('.reader-copy')]
   else if(dialog.matches('.reader-quick-take'))elements=[dialog.querySelector('.quick-take-sheet')]
   else if(dialog.id==='settings')elements=[dialog.querySelector(':scope > .line'),dialog.querySelector('.motion-lab'),dialog.querySelector('.settings-group')]
   else elements=Array.from(dialog.children).filter(n=>!n.matches('.main-page-masthead,.masthead,.reader-actions,.ev-app-dock,nav.filters'))
   const prompt=dialog.id==='firstLocation'
   reveal(elements,{from:dialog.matches('.reader-quick-take')?-12:prompt?16:12,x:dialog.id==='reader'?6:0,limit:3,duration:prompt?315:295})
  }else if(presented.get(dialog)){
   presented.set(dialog,false)
   if(dialog.id==='eventsPreview'){
    // A dock click can close Events and switch the underlying tab in the same tick.
    // Leave the coming tab to animate once; Back to feed needs no rebound.
    tabSurface?.cancel()
    return
   }
   const beneath=[...document.querySelectorAll('dialog[open]')].at(-1)
   const target=beneath?.querySelector('h1,h2')||document.querySelector('main .section-head:not([hidden]),main #feed:not([hidden]) article')
   if(target)reveal([target],{from:-4,limit:1,duration:175,opacity:.8})
  }
 }
 const topRoute=()=>{
  const selected=document.querySelector('main nav.filters [data-filter][aria-pressed="true"], main nav.filters [data-filter].active')
  return (selected?.dataset.filter||'all')+'/'+(typeof localPulseNewsEdition==='string'&&selected?.dataset.filter==='news'?localPulseNewsEdition:'')
 }
 function tabChanged(){
  const route=topRoute()
  if(route===lastRoute)return
  lastRoute=route
  const x=stagedTab?nextDirection*12:10
  stagedTab='';tabVisit=true
  const panel=document.querySelector('#worldNews:not([hidden]),#mySportsNews:not([hidden])')
   ||document.querySelector('#traffic:not([hidden]),#gov:not([hidden])')
   ||document.querySelector('#feed:not([hidden])')
  surfaceEntry(panel,x)
  return true
 }
 const feedSignature=cards=>{
  if(!cards?.length)return ''
  return (cards[0]?.querySelector('h3')?.textContent||'')+'|'+(cards[1]?.querySelector('h3')?.textContent||'')
 }
 let raf=0
 function queueFeed(){
  if(raf)return
  raf=requestAnimationFrame(()=>{
   raf=0
   const changed=tabChanged()
   if(!nextFeedPass)return
   nextFeedPass=false
   if(changed||tabVisit||!active())return
   const feed=document.querySelector('#feed:not([hidden])')
   const cards=feed?.querySelectorAll(':scope > article')
   const signature=feedSignature(cards)
   if(signature&&signature!==presented.get(feed)){
    presented.set(feed,signature);reveal(cards,{from:8,limit:3,duration:285})
   }
  })
 }
 // Only watch openings globally; track feed/edition updates at their own roots.
 new MutationObserver(records=>{
  for(const e of new Set(records.map(r=>r.target))){
   if(e.matches('dialog'))dialogChanged(e)
   else if(e.matches('details[open]'))reveal([...e.children].filter(x=>x.tagName!=='SUMMARY'),{from:6,limit:2,duration:220})
  }
 }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
 const feed=document.querySelector('#feed')
 if(feed)new MutationObserver(()=>{nextFeedPass=true;queueFeed()}).observe(feed,{childList:true})
 const worldList=document.querySelector('.world-list')
 if(worldList)new MutationObserver(()=>requestAnimationFrame(()=>{if(!tabVisit)reveal(worldList.children,{from:8,limit:3,duration:275})})).observe(worldList,{childList:true})
 for(const nav of document.querySelectorAll('main nav.filters,main .news-modes'))
  new MutationObserver(queueFeed).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
 document.addEventListener('pulse:feed-render',queueFeed)
 document.querySelectorAll('dialog[open]').forEach(dialogChanged)
 lastRoute=topRoute()
})()
