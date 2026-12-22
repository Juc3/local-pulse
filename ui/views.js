let localPulseNewsEdition='local'
const newsHeading=()=>localPulseNewsEdition==='world'?'World News':localPulseNewsEdition==='my-sports'?'My Sports':'Local News'
let currentF=null,areaName=prefs.city||'',areaState=prefs.state||'',lastView='',contextId=0
const temp=f=>Number.isFinite(f)?Math.round(prefs.tempUnit==='C'?(f-32)/1.8:f)+'°'+(prefs.tempUnit||'F'):'—'
const privateUIFont='Barlow Semi Condensed'
const fonts=['Inter','Manrope','Public Sans','Source Sans 3','Atkinson Hyperlegible Next','DM Sans','Work Sans','Lora','Literata','Newsreader']
let fontStyle, systemDark=matchMedia('(prefers-color-scheme: dark)')
function ensureFonts(){
 if(fontStyle)return
 fontStyle=document.createElement('link');fontStyle.rel='stylesheet';fontStyle.href='/fonts.css';document.head.append(fontStyle)
}
function makeFontPreviews(){
 if($('fonts').children.length)return
 ensureFonts()
 for(let name of fullAppPreview?[privateUIFont,...fonts]:fonts){
  const b=node('button','','font-option');b.type='button';b.dataset.font=name
  const sample=node('span','Your city, in focus','font-sample');sample.style.fontFamily='"'+name+'", system-ui'
  b.append(node('small',name),sample)
  b.onclick=()=>{if(fullAppPreview)prefs.previewUiFont=name;else prefs.headlineFont=name;theme();save()}
  $('fonts').append(b)
 }
 theme()
}
if(fullAppPreview){
 $('fontPicker').querySelector('summary').textContent='App font · previews'
 $('fontPicker').querySelector('p').textContent='Choose a font for the app. The top and bottom navigation keep their existing type.'
}
$('fontPicker').ontoggle=()=>{if($('fontPicker').open)makeFontPreviews()}
systemDark.addEventListener?.('change',()=>{if(prefs.displayMode==='system')theme()})
const palettes=[
['Cobalt','#1227d8','#ff891c','#ffffff','#0a1022'],
['Carbon','#111416','#cbff13','#181b1e','#fafafa'],
['Tide','#004b56','#58ffcf','#f4fffa','#092d32'],
['Racing','#c80d16','#fff3df','#fff9ef','#1b1111'],
['Violet','#3b116b','#dd92ff','#1c0f31','#faf4ff'],
['Ember','#292b2f','#ff872c','#17181c','#f5f4ef'],
['Arctic','#c4ecff','#1063da','#f5fcff','#081e45'],
['Forest','#073d2a','#ffcd21','#fffcef','#102f22'],
['Cherry','#770c31','#ffadd2','#fff1f6','#340e22'],
['Ultraviolet','#0c1441','#fe45af','#070d28','#dcfcff']]
function theme(){
 let [name,head,accent,paper,ink]=palettes[prefs.theme]||palettes[0]
 const dark=prefs.displayMode==='dark'||prefs.displayMode==='system'&&systemDark.matches
 const naturalDark=[1,4,5,9].includes(Number(prefs.theme))
 if(dark&&!naturalDark){paper='#101725';ink='#f2f5fb'}
 if(!dark&&naturalDark){paper='#f7f9fd';ink='#151b29'}
 const selectedFont=fullAppPreview?(prefs.previewUiFont||privateUIFont):prefs.headlineFont
 const font=selectedFont===privateUIFont?'"Barlow Semi Condensed", system-ui, sans-serif':selectedFont==='Literata'?'"Quiet Literata", Georgia, serif':fonts.includes(selectedFont)?'"'+selectedFont+'", system-ui':'system-ui, sans-serif'
 for(let [k,v] of Object.entries({head,accent,paper,ink,onhead:name==='Arctic'?'#081e45':'#fff',onaccent:name==='Arctic'?'white':'#090e1a',size:prefs.size||1,space:prefs.compact?'11px':'21px','headline-font':font}))document.documentElement.style.setProperty('--'+k,v)
 document.documentElement.dataset.mode=dark?'dark':'light'
 if(fonts.includes(selectedFont)&&selectedFont!=='Literata')ensureFonts()
 $('displayMode').value=prefs.displayMode
 for(const b of $('fonts').children)b.setAttribute('aria-pressed',String(b.dataset.font===selectedFont))
 document.querySelector('meta[name=theme-color]').content=head
 document.body.classList.toggle('reduce',!!prefs.motion)
 document.body.classList.toggle('compact',!!prefs.compact)
 for(let b of $('themes').children)b.setAttribute('aria-pressed',b.dataset.name===name)
 for(let id of ['compact','motion'])$(id).checked=!!prefs[id]
 $('tempUnit').value=prefs.tempUnit||'F';$('size').value=prefs.size||'1'
 if(currentF!==null){put('temperature',temp(currentF));document.dispatchEvent(new Event('pulse:local-weather'))}
}
palettes.forEach(([name,h,a,p,i],j)=>{
 let b=node('button','');b.dataset.name=name;b.style.background=p;b.style.color=i
 let strip=node('div','','settings-swatch');strip.setAttribute('aria-hidden','true');strip.style.background='linear-gradient(120deg,'+h+' 58%,'+a+' 58%)'
 b.append(strip,node('span',name));b.onclick=()=>{prefs.theme=j;theme();save()};$('themes').append(b)
})
for(let id of ['tempUnit','compact','motion','size','displayMode'])$(id).onchange=e=>{prefs[id]=e.target.type==='checkbox'?e.target.checked:e.target.value;theme();save()}
$('reset').onclick=()=>{Object.assign(prefs,{theme:0,size:1,compact:false,motion:false,displayMode:'system',headlineFont:'',fullPreviewFont:'Literata',previewUiFont:privateUIFont});theme();save()}
$('settingsBtn').onclick=()=>{
 const settings=$('settings');if(settings.open)return
 settings.showModal()
 $('settingsTitle').focus({preventScroll:true})
}
document.querySelectorAll('.done').forEach(b=>b.onclick=()=>b.closest('dialog').close())
const firstLocation=$('firstLocation'), firstLocationPanel=$('locationPanel')
const firstLocationHome=document.createComment('Location controls')
firstLocationPanel.before(firstLocationHome)
function promptForLocation(){
 if(has()||previewLocationPending||firstLocation.open)return
 firstLocation.append(firstLocationPanel);firstLocationPanel.hidden=false
 firstLocation.showModal();$('firstLocationTitle').focus({preventScroll:true})
}
function finishLocationPrompt(){
 if(!firstLocation.open)return
 firstLocationHome.after(firstLocationPanel)
 firstLocation.close()
}
firstLocation.addEventListener('cancel',e=>e.preventDefault())
function setLocationPanel(show,focus=false){
 $('locationPanel').hidden=!show;$('pickArea').setAttribute('aria-expanded',String(show))
 if(show&&focus){$('locationPanel').scrollIntoView({block:'nearest'});$('locationInput').focus({preventScroll:true})}
}
$('pickArea').onclick=()=>setLocationPanel($('locationPanel').hidden,true)
$('settingsArea').onclick=()=>{$('settings').close();setLocationPanel(true,true)}
function view(){
 let key=[prefs.lat,prefs.lon,prefs.radius,filter].join('/')
 $('gov').hidden=filter!=='government';$('traffic').hidden=filter!=='traffic'
 $('feedTitle').closest('.section-head').hidden=filter==='all'
 put('feedTitle',({all:'',news:newsHeading(),government:'Latest local Government news',traffic:'Traffic',alerts:'Weather alerts',public:'Public info'})[filter])
 if(filter!=='traffic')clearLiveTraffic()
 if(!has())return
 put('pickArea',(areaName||prefs.city||'Current location')+'  ·  '+prefs.radius+' mi')
 if(key===lastView)return
 lastView=key;contextId++;resetMap()
 if(filter==='traffic')roadView()
}
let trafficMapKey='',trafficTimer,trafficAreaKey='',trafficZoom=12,trafficMapInteractive=true
const trafficZoomBounds=[7,17]
function trafficMode(interactive){
 trafficMapInteractive=interactive
 const map=$('trafficMap'),frame=map.querySelector('iframe')
 map.classList.toggle('traffic-page-scroll',!interactive)
 if(frame)frame.tabIndex=interactive?0:-1
 $('trafficTouchToggle').setAttribute('aria-pressed',String(interactive))
 put('trafficTouchToggle',interactive?'Scroll page':'Move map')
 put('trafficTouchHint',interactive?'Drag to move around the map. Tap Scroll page to swipe past it.':'Swipe over the map to scroll the page. Tap Move map to pan.')
}
function syncTrafficButtons(){
 $('trafficZoomOut').disabled=trafficZoom<=trafficZoomBounds[0]
 $('trafficZoomIn').disabled=trafficZoom>=trafficZoomBounds[1]
}
$('trafficTouchToggle').onclick=()=>trafficMode(!trafficMapInteractive)
function stepTrafficZoom(delta){
 const target=Math.max(trafficZoomBounds[0],Math.min(trafficZoomBounds[1],trafficZoom+delta))
 if(target===trafficZoom)return
 trafficZoom=target;roadView()
}
$('trafficZoomOut').onclick=()=>stepTrafficZoom(-1)
$('trafficZoomIn').onclick=()=>stepTrafficZoom(1)
function clearLiveTraffic(resetMode=true){
 clearTimeout(trafficTimer)
 trafficMapKey=''
 $('trafficMap').replaceChildren()
 if(resetMode){trafficMode(true);$('trafficTouchTools').hidden=true;$('trafficTouchHint').hidden=true}
}
function roadView(reload=false){
 $('roads').hidden=false;$('crashes').hidden=true;$('roadBtn').setAttribute('aria-pressed',true);$('crashBtn').setAttribute('aria-pressed',false)
 if(!has()){
  clearLiveTraffic();put('trafficMapStatus','Choose a location to load live traffic.');$('trafficRetry').hidden=true
  return
 }
 // Use the chosen city's map center, not a precise GPS fix.
 const lat=prefs.lat.toFixed(prefs.gps?1:2),lon=prefs.lon.toFixed(prefs.gps?1:2)
 const url=new URL('https://embed.waze.com/iframe')
 const area=[lat,lon,prefs.radius].join('|')
 if(area!==trafficAreaKey){
  trafficAreaKey=area;trafficZoom=prefs.radius<=8?13:prefs.radius<=30?12:prefs.radius<=60?11:10
  trafficMode(true)
 }
 url.search=new URLSearchParams({lat,lon,zoom:trafficZoom})
 $('trafficTouchTools').hidden=false;$('trafficTouchHint').hidden=false;syncTrafficButtons()
 if(!reload&&trafficMapKey===url.href)return
 clearLiveTraffic(false);trafficMapKey=url.href
 const frame=document.createElement('iframe')
 frame.title='Waze live traffic map'
 frame.referrerPolicy='no-referrer'
 frame.setAttribute('sandbox','allow-scripts allow-same-origin')
 $('trafficRetry').hidden=false
 put('trafficMapStatus','Loading live traffic…')
 trafficTimer=setTimeout(()=>{
  if(frame.isConnected)put('trafficMapStatus','The map is taking longer than expected. You can reload it here.')
 },12000)
 frame.onload=()=>{
  if(!frame.isConnected)return
  clearTimeout(trafficTimer)
  put('trafficMapStatus','Map by Waze. If it does not display, reload it here.')
 }
 frame.onerror=()=>{
  if(!frame.isConnected)return
  clearTimeout(trafficTimer)
  put('trafficMapStatus','Live traffic could not load. Try reloading the map.')
 }
 frame.src=url.href
 $('trafficMap').replaceChildren(frame);trafficMode(trafficMapInteractive)
}
$('roadBtn').onclick=()=>roadView()
$('trafficRetry').onclick=()=>roadView(true)
$('crashBtn').onclick=()=>{
 if(!has())return toast('Choose a location first.')
 clearLiveTraffic()
 $('roads').hidden=true;$('crashes').hidden=false;$('roadBtn').setAttribute('aria-pressed',false);$('crashBtn').setAttribute('aria-pressed',true)
 if(crashMap)requestAnimationFrame(()=>crashMap.invalidateSize())
}
let civicDrawerRequest=0
$('closeDrawer').onclick=()=>{civicDrawerRequest++;$('drawer').close()}
async function menu(vote){
 if(!has())return toast('Choose a location first.')
 const el=$('drawerContent');put('drawerTitle',vote?'Register to vote':'Contact');el.textContent='Checking your selected area…';$('drawer').showModal()
 const request=++civicDrawerRequest, locationKey=()=>[prefs.lat,prefs.lon,prefs.city,prefs.state].join('|'), requestedLocation=locationKey()
 const [data,directory]=await Promise.all([api('civic').catch(()=>({officials:[]})),api('civic-directory',{city:prefs.city||areaName,state:prefs.state||areaState}).catch(()=>null)])
 if(request!==civicDrawerRequest||requestedLocation!==locationKey()||!$('drawer').open)return
 el.replaceChildren()
 const add=(label,url,detail)=>{
 let button=node('button',label);button.append(node('small',detail||new URL(url).hostname))
 button.onclick=()=>{
 el.replaceChildren(node('h3',label),node('p',url.replace('mailto:','')))
 let a=node('a',detail?'Open email draft':'Continue to website','confirm');a.href=url
 if(!detail){a.target='_blank';a.rel='noopener'}
 let back=node('button','Back');back.onclick=()=>menu(vote);el.append(a,back)
 };el.append(button)
 }
 let ar=data.ar||/^(AR|Arkansas)$/i.test(areaState)
 if(vote){
 if(ar){
 add('Arkansas Secretary of State','https://www.sos.arkansas.gov/elections/voter-information/voter-registration-information/')
 add('Arkansas application · PDF','https://www.sos.arkansas.gov/uploads/elections/ArkansasVoterRegistrationApplication.pdf')
 if(data.near)add('Craighead County elections','https://www.craigheadcountyar.gov/residential/elections')
 }
 add(directory?.voting?.name||'Vote.gov · Choose your state',directory?.voting?.url||'https://vote.gov/register')
 add('Find your state or local election office','https://www.usa.gov/state-election-office')
 add('National mail-in form','https://vote.gov/register/mail-in-form-filler')
 }else{
 el.append(node('p','Districts are estimated from the selected point. A city search uses the city center. Confirm your district before emailing.'))
 for(let [office,name,email] of data.officials)add(name+' · '+office,'mailto:'+email,email)
 if(data.near){add('Jonesboro council directory · July 2025','https://www.jonesboro.org/DocumentCenter/View/6461/City-Council-Contact-2025');add('Craighead County officials','https://craigheadcountyar.gov/government/elected-officials')}
 for(const office of directory?.agencies||[])add(office.name+(office.contact?' · Contact':' · Official website'),office.contact||office.website)
 if(ar)add('Arkansas legislature','https://www.arkleg.state.ar.us/Legislators')
 add('Find your local government','https://www.usa.gov/local-governments')
 add('Look up elected officials','https://www.usa.gov/elected-officials')
 }}
$('vote').onclick=()=>menu(true);$('contact').onclick=()=>menu(false)
let start=null,distance=0,armed=false,pullRaf,refreshing=false
const pulse=ms=>navigator.vibrate?.(ms)
function pullLabel(label){if($('pullText').textContent!==label)put('pullText',label)}
function paintPull(){
 pullRaf=0;const indicator=$('pull')
 indicator.style.setProperty('--pull-travel',Math.min(13,distance*.12)+'px')
 indicator.style.setProperty('--pull-progress',Math.min(100,distance/90*100)+'%')
 indicator.classList.toggle('armed',armed)
 pullLabel(armed?'Release to refresh':'Pull to refresh')
}
document.addEventListener('touchstart',e=>{
 if(refreshing)return
 distance=0;armed=false
 start=scrollY<=0&&e.touches.length===1&&!e.target.closest('dialog,input,button,.leaflet-container,iframe')?[e.touches[0].clientX,e.touches[0].clientY]:null
 if(start){const head=$('mainMasthead')?.getBoundingClientRect().bottom
  $('pull').style.setProperty('--pull-top',Math.max(0,head||0)+2+'px')}
},{passive:true})
document.addEventListener('touchmove',e=>{
 if(!start||scrollY>0||e.touches.length!==1)return
 const dx=Math.abs(e.touches[0].clientX-start[0]),dy=e.touches[0].clientY-start[1]
 if(!distance&&(dx>12&&dx>Math.abs(dy)||dy < -8)){start=null;return}
 if(dy<8&&!distance)return
 distance=Math.max(0,dy)
 if(e.cancelable)e.preventDefault()
 const next=distance>=90
 if(next&&!armed)pulse(12)
 armed=next;$('pull').classList.add('dragging')
 if(!pullRaf)pullRaf=requestAnimationFrame(paintPull)
},{passive:false})
function hidePull(){
 if(pullRaf)cancelAnimationFrame(pullRaf)
 pullRaf=0;distance=0;armed=false;start=null
 $('pull').classList.remove('dragging','busy','armed');$('pull').style.removeProperty('--pull-travel');$('pull').style.removeProperty('--pull-progress')
}
async function manual(){
 if(!has()){hidePull();return toast('Select a location first.')}
 if(busy){hidePull();return toast('Already checking for updates.')}
 refreshing=true
 if(pullRaf)cancelAnimationFrame(pullRaf);pullRaf=0
 $('pull').classList.remove('dragging','armed');pullLabel('Refreshing Local Pulse…');$('pull').classList.add('busy');$('pull').style.setProperty('--pull-progress','100%')
 try{await scan()}finally{refreshing=false;hidePull()}
}
document.addEventListener('touchend',e=>{if(!start)return;if(e.touches.length){hidePull();return}start=null;if(armed)manual();else hidePull()})
document.addEventListener('touchcancel',()=>{if(!refreshing)hidePull()})
const paths=[
'M3 10L12 3l9 7v11h-6v-7H9v7H3z',
'M3 18h18l-2-4V9a7 7 0 0 0-14 0v5zM10 21h4',
'M3 4h15v16H3zM18 8h3v12h-3M6 8h9M6 12h4M6 16h9',
'M2 9l10-6 10 6zM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
'M3 18v-6l3-7h12l3 7v6zM3 12h18M6 15h2m8 0h2M5 18v3m14-3v3',
'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v6m0-10v1']
document.querySelectorAll('nav [data-filter]').forEach((b,i)=>{
 b.setAttribute('aria-label',b.textContent);b.setAttribute('aria-pressed',String(b.classList.contains('active')));b.textContent=['Feed','News','Gov','Traffic'][i]
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(icon.namespaceURI,'path')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:19,height:19,stroke:'currentColor','stroke-width':2,fill:'none'}))icon.setAttribute(k,v)
 path.setAttribute('d',paths[[0,2,3,4][i]]);icon.append(path);b.prepend(icon)
 b.addEventListener('click',()=>{if(has())window.scrollTo(0,0)})
})
theme();if(has()&&!previewLocationPending)apply(prefs);else if(!previewLocationPending){render();promptForLocation()}else put('statusBanner','Getting your current location for this preview…')
