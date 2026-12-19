const mastheadSource=$('mainMasthead')
const mastheadMirrors=new Map()
const mastheadSlots=['pickArea','forecastBtn','readingListBtn','settingsBtn','alertBtn']
function scrollMastheadOffset(offset,delta,height,atTop){
 return atTop&&delta<0?0:Math.max(0,Math.min(height,offset+delta))
}
function followScroll(host,masthead,startHidden=false){
 const root=host===window
 const readY=()=>{
  const area=root?document.scrollingElement:host
  return Math.max(0,Math.min(area.scrollTop,Math.max(0,area.scrollHeight-area.clientHeight)))
 }
 let prior=0,offset=0,frame=0,isOpen=root
 const height=()=>Math.ceil(masthead.getBoundingClientRect().height)
 const paint=()=>{masthead.style.setProperty('--masthead-hide',offset+'px');if(startHidden)masthead.inert=offset>=height()}
 if(startHidden)masthead.inert=true
 function reset(){
  prior=readY();offset=startHidden?height():0;paint()
 }
 const changed=()=>{
  if(!isOpen||frame)return
  frame=requestAnimationFrame(()=>{
   frame=0;if(!isOpen)return
   const y=readY(),delta=y-prior
   if(Math.abs(delta)<.5)return
   prior=y;offset=scrollMastheadOffset(offset,delta,height(),y<=1);paint()
  })
 }
 host.addEventListener('scroll',changed,{passive:true})
 masthead.addEventListener('focusin',()=>{offset=0;prior=readY();paint()})
 new ResizeObserver(()=>{
  if(!isOpen)return
  if(startHidden&&prior===0&&offset>0)offset=height()
  else offset=Math.min(offset,height())
  paint()
 }).observe(masthead)
 if(root)reset()
 else new MutationObserver(()=>{
  isOpen=host.open
  if(isOpen)reset();else if(startHidden)masthead.inert=true
 }).observe(host,{attributes:true,attributeFilter:['open']})
}

function compactMasthead(){
 const header=mastheadSource.querySelector('.topbar'),brand=header.querySelector('.brand')
 const strip=mastheadSource.querySelector('.strip'),place=$('pickArea'),weather=$('forecastBtn')
 const weatherLabel=node('span','Weather','masthead-weather-label')
 for(const child of [...weather.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove()
 weather.insertBefore(weatherLabel,$('temperature'))
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const bars=document.createElementNS(svg.namespaceURI,'path')
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'21',height:'21','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round'}))svg.setAttribute(key,value)
 bars.setAttribute('d','M4 6h16M4 12h16M4 18h16');svg.append(bars);$('settingsBtn').replaceChildren(svg)
 brand.append(place);header.insertBefore(weather,$('readingListBtn')||$('alertBtn'));strip.remove()
 mastheadSource.classList.add('compact-masthead')
}
if(fullAppPreview)compactMasthead()
function updateMastheads(){
 for(const [page,controls] of mastheadMirrors){
  if(!page.open)continue
  for(const id of ['pickArea','forecastBtn']){
   const original=$(id),copy=controls.get(id)
   if(id==='pickArea')copy.textContent=original.textContent
   else{
    const nodes=[...original.children].map(n=>n.cloneNode(true))
    for(const n of nodes){n.removeAttribute('id');for(const child of n.querySelectorAll('[id]'))child.removeAttribute('id')}
    copy.replaceChildren(...nodes)
   }
  }
 }
}
function pinInsideMainPage(page){
 if(!fullAppPreview||mastheadMirrors.has(page))return
 const masthead=mastheadSource.cloneNode(true);masthead.removeAttribute('id')
 const controls=new Map()
 for(const id of mastheadSlots){
  const copy=masthead.querySelector('#'+id)
  controls.set(id,copy);copy.classList.add('masthead-'+id)
  for(const attr of ['id','data-filter','aria-pressed','aria-controls','aria-expanded'])copy.removeAttribute(attr)
  if(id==='readingListBtn'){copy.hidden=false;copy.setAttribute('aria-controls','signalSaved')}
  if(id==='alertBtn'){
   copy.setAttribute('aria-expanded','false');copy.setAttribute('aria-controls','weatherAlertsPopover')
  }
  copy.onclick=e=>{
   if(id==='alertBtn'){
    document.dispatchEvent(new CustomEvent('pulse:alerts-open',{detail:{trigger:copy,keyboard:e.detail===0}}))
    return
   }
   if(id==='readingListBtn'){
    if(page.id==='signalSaved')page.scrollTo({top:0,behavior:'instant'})
    else document.dispatchEvent(new CustomEvent('pulse:reading-list-open',{detail:{page,trigger:copy}}))
    return
   }
   if((id==='forecastBtn'&&page.id==='weather')||(id==='settingsBtn'&&page.id==='settings')){page.scrollTo(0,0);return}
   closeNavigationPage(page)
   if(id==='pickArea'){setLocationPanel(true,true);window.scrollTo(0,0)}
   else $(id).click()
  }
 }
 for(const n of masthead.querySelectorAll('[id]'))n.removeAttribute('id')
 masthead.querySelector('.private-build-label')?.remove()
 mastheadMirrors.set(page,controls);page.classList.add('main-page-masthead')
 if(page.id==='reader'){
  const wrap=node('div','','reader-masthead-slot')
  masthead.classList.add('reader-reveal-masthead')
  wrap.append(masthead);page.prepend(wrap)
 }else page.prepend(masthead)
 followScroll(page,masthead,page.id==='reader')
 new MutationObserver(()=>{if(page.open)updateMastheads()}).observe(page,{attributes:true,attributeFilter:['open']})
}
if(fullAppPreview){
 followScroll(window,mastheadSource)
 new MutationObserver(updateMastheads).observe(mastheadSource,{childList:true,subtree:true,characterData:true})
}

function closeNavigationPage(page){
 const underlying=page.id==='signalSaved'?page.returnPage:null
 page.close()
 if(underlying?.open)underlying.close()
}

// Install after Events has registered its normal navigation button. Temporary
// overlays (article summary, map choices) retain their own close controls.
function pinNavigationInsidePage(page){
 const original=document.querySelector('main > nav.filters')
 if(!page||!original||page.querySelector('.main-page-dock'))return
 pinInsideMainPage(page)
 const existing=page.querySelector('.ev-app-dock')
 const dock=existing||document.createElement('nav')
 dock.classList.add('filters','main-page-dock')
 dock.setAttribute('aria-label','Main navigation')
 const bindings=[]
 if(!existing){
  for(const originalButton of original.querySelectorAll('button')){
   const b=originalButton.cloneNode(true)
   for(const attr of ['id','data-filter','aria-pressed','aria-haspopup','aria-controls'])b.removeAttribute(attr)
   b.onclick=()=>{
    closeNavigationPage(page)
    originalButton.click()
    originalButton.focus({preventScroll:true})
   }
   bindings.push([originalButton,b]);dock.append(b)
  }
  page.append(dock)
 }
 page.classList.add('has-main-page-dock')
 function refreshDock(){
  if(!page.open)return
  const height=Math.ceil(dock.getBoundingClientRect().height)
  if(height)page.style.setProperty('--app-dock-height',height+'px')
  for(const [source,b] of bindings){
   const overEvents=page.id==='signalSaved'&&page.returnPage?.id==='eventsPreview'
   const current=overEvents?source.id==='eventsTab':source.classList.contains('active')
   b.classList.toggle('active',current)
   if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
  }
 }
 new ResizeObserver(refreshDock).observe(dock)
 new MutationObserver(()=>{if(page.open)refreshDock()}).observe(page,{attributes:true,attributeFilter:['open']})
}
if(fullAppPreview)document.addEventListener('DOMContentLoaded',()=>{
 for(const id of ['weather','settings','eventsPreview','dailyTools','reader'])pinNavigationInsidePage($(id))
},{once:true})
