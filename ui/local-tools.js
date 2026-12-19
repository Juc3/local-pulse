;(()=>{
 if(!localToolsPreview)return
 const mk=(tag,label='',cls='')=>node(tag,label,cls)
 function button(label,fn,cls=''){const b=mk('button',label,cls);b.type='button';b.onclick=fn;return b}
 const dateText=t=>new Intl.DateTimeFormat([], {weekday:'short',month:'short',day:'numeric'}).format(t)
 const viewport=mk('section','','local-tools daily-report-home');viewport.id='localTools';viewport.setAttribute('aria-label','Your Daily Report')
 const dialog=mk('dialog','','page local-tools-page');dialog.id='dailyTools';dialog.setAttribute('aria-labelledby','dailyToolTitle')
 const title=mk('h1');title.id='dailyToolTitle';title.tabIndex=-1;title.setAttribute('autofocus','')
 const head=mk('div','','daily-tool-head'), sub=mk('p','','daily-tool-sub'), body=mk('div','','daily-tool-body')
 head.append(title,button('Back to feed',()=>dialog.close(),'daily-close'))
 dialog.append(head,sub,body);document.body.append(dialog);pinInsideMainPage(dialog)
 const specs={
  report:['Your Daily Report','Weather, roads, news, and events.'],
  trip:['Before You Leave','Weather and road reports for your destination.']
 }
 function icon(path,cls=''){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:cls}))svg.setAttribute(k,v)
  const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);return svg
 }
 const icons={trip:'M5 20 10 4m4 0 5 16m-7-14v3m0 3v3m0 3v2',report:'M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h4'}
 let current='',openFrom=null,serial=0,redraw=()=>{}
 function opener(mode,eyebrow){
  const [name,description]=specs[mode]
  const b=button('',()=>{openFrom=b;openTool(mode)},'daily-feature-open')
  b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',dialog.id)
  const copy=mk('span','','daily-entry-copy')
  if(eyebrow)copy.append(mk('span',eyebrow,'daily-feature-kicker'))
  copy.append(mk('strong',name),mk('span',description,'daily-entry-description'))
  b.append(icon(icons[mode],'daily-entry-icon'),copy,icon('m10 6 6 6-6 6','daily-entry-chevron'))
  return b
 }
 viewport.append(opener('report','TODAY NEAR YOU'));$('feed').before(viewport)
 const tripEntry=opener('trip','');tripEntry.id='trafficBeforeLeave'
 $('roads').before(tripEntry)
 dialog.addEventListener('close',()=>{++serial;current='';redraw=()=>{};openFrom?.focus({preventScroll:true})})
 document.addEventListener('pulse:feed-render',()=>{viewport.hidden=filter!=='all'||!!source;if(dialog.open)redraw()})
 document.addEventListener('pulse:preview-area-ready',()=>{if(dialog.open)openTool(current)})
 document.addEventListener('pulse:local-weather',()=>{if(dialog.open&&current==='report')redraw()})
 const error=()=>mk('p','Unavailable from the sources checked.','daily-muted')
 const note=t=>mk('p',t,'daily-muted')
 const storeKey='localPulseDailyToolsV1'
 let saved={}
 try{const data=JSON.parse(localStorage.getItem(storeKey));if(data&&typeof data==='object')saved=data}catch{}
 let trip=saved.trip&&Number.isFinite(saved.trip.lat)&&Number.isFinite(saved.trip.lon)?saved.trip:null
 function persist(){
  try{localStorage.setItem(storeKey,JSON.stringify({...saved,trip}));return true}catch{return false}
 }
 const areaLabel=()=>previewLocationLabel.startsWith('Saved area')?('Saved area: '+(areaName||prefs.city||'selected area')):(areaName||prefs.city||'Selected area')
 const pollScan=()=>{if(has()&&!previewLocationPending&&!busy)void scan()}
 const newest=(a,b)=>b.time-a.time
 const recent=(x,days=7)=>typeof x?.title==='string'&&Number.isFinite(x.time)&&x.time>=Date.now()-days*86400000&&x.time<=Date.now()+300000
 const closure=x=>x.category==='traffic'&&/\b(clos(?:ed|ure[s]?)|detours?|blocked)\b/i.test(x.title)&&!/\b(reopen\w*|now open|no closures?)\b/i.test(x.title)
 const safe=async(route,query)=>{try{return await api(route,query)}catch{return null}}
 function section(label,cls=''){
  const el=mk('section','','daily-block '+cls);el.append(mk('h2',label));return el
 }
 function show(slot,...children){slot.replaceChildren(...children)}
 function cardAction(label,story){
  const b=button(story.title,()=>{dialog.close();openStory(story)},'daily-result')
  return mkRow(label,b)
 }
 function mkRow(label,action){const row=mk('div','','daily-result-row');row.append(action,mk('small',label));return row}
 function link(label,href){
  const a=mk('a',label,'daily-link')
  try{const u=new URL(href);if(u.protocol==='https:'){a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}
  return a
 }
 function weatherRainChance(value){
  const data=value?.current
  if(!data)return ''
  const hourly=value.hourly
  const when=data.time&&hourly?.time?.findIndex(x=>x>=data.time)
  const chances=Number.isInteger(when)&&when>=0?(hourly.precipitation_probability||[]).slice(when,when+4).filter(Number.isFinite):[]
  return chances.length?'Peak rain or snow chance in the next four forecast hours: '+Math.max(...chances)+'%':''
 }
 function weatherSummary(value){
  const data=value?.current
  if(!Number.isFinite(data?.temperature_2m))return null
  return [temp(data.temperature_2m)+' · '+(Number.isFinite(data.weather_code)?sky(data.weather_code):'Current temperature'),weatherRainChance(value)].filter(Boolean).join('. ')
 }
 function currentAlerts(values){return Array.isArray(values)?values.filter(x=>!x.expires||Date.parse(x.expires)>Date.now()):null}
 function renderAlerts(slot,values){
  const active=currentAlerts(values)
  if(active===null){show(slot,note('Weather alerts unavailable.'));return}
  show(slot,...(active.length?active.slice(0,2).map(x=>cardAction(x.source||'NWS',x)):[note('No active NWS alerts returned for this point.')]))
 }
 function addOpenTab(block,label,fn){block.append(button(label,()=>{dialog.close();fn()},'daily-inline'))}
 function byDay(t,z){
  try{return new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).format(t)}catch{return ''}
 }
 function report(token){
  if(!has()||previewLocationPending){body.append(note(previewLocationPending?'Checking your current location…':'Choose your location on Home first.'));return}
  sub.textContent=areaLabel()+' · '+dateText(Date.now())
  const status=note('Checking sources…');status.setAttribute('role','status')
  const reportBanner=mk('section','','daily-report-banner')
  reportBanner.append(icon(icons.report,'daily-report-emblem'),mk('div','Today around '+areaLabel(),'daily-report-label'),status)
  const w=section('Weather'), roads=section('Roads'), local=section('Local news'), events=section('Events')
  const wx=mk('div');wx.id='dailyReportTemperature'
  const precipitation=mk('div'), warnings=mk('div'), road=mk('div'), newsSlot=mk('div'), eventSlot=mk('div')
  wx.append(note('Checking forecast…'));warnings.append(note('Checking alerts…'));eventSlot.append(note('Checking local calendars…'))
  w.append(wx,precipitation,warnings);roads.append(road);local.append(newsSlot);events.append(eventSlot)
  addOpenTab(w,'Open Weather',()=>$('forecastBtn').click())
  addOpenTab(roads,'Open live traffic map',()=>document.querySelector('[data-filter=traffic]').click())
  addOpenTab(events,'Open Events',()=>$('eventsTab').click())
  const glance=mk('div','','daily-report-glance');glance.append(w,roads)
  body.append(reportBanner,glance,local,events)
  let queried=false,checkedAt=0
  const draw=()=>{
   if(token!==serial)return
   if(Number.isFinite(currentF)){
    const heading=mk('p',temp(currentF)+' · '+$('weatherCondition').textContent)
    show(wx,heading,note($('weatherUpdated').textContent))
   }else show(wx,note($('weatherCondition').textContent==='Forecast unavailable'?'Local temperature is unavailable.':'Checking local temperature…'))
   const current=items.filter(x=>recent(x)).sort(newest)
   const reports=current.filter(closure).slice(0,2), headlines=current.filter(x=>['news','government','public'].includes(x.category)).slice(0,2)
   show(road,...(reports.length?reports.map(x=>cardAction(x.source+' · '+stamp(x.time),x)):[note(busy?'Checking local reports…':news?.success?'No recent closure headlines in the sources checked.':'Road reports unavailable.')]))
   show(newsSlot,...(headlines.length?headlines.map(x=>cardAction(x.source+' · '+stamp(x.time),x)):[note(busy?'Checking local publishers…':news?.success?'No recent stories found.':'Headlines unavailable.')]))
   if(!busy&&queried&&!checkedAt)checkedAt=Date.now()
   status.textContent=!checkedAt?'Checking sources…':'Checked '+stamp(checkedAt)+' · Source coverage varies'
  }
  redraw=()=>{
   const nextArea=[prefs.lat,prefs.lon,prefs.radius].join('|')
   if(key!==nextArea){openTool('report');return}
   draw()
  }
  const key=[prefs.lat,prefs.lon,prefs.radius].join('|')
  pollScan();draw()
  Promise.all([
   safe('atmosphere').then(x=>{if(token!==serial)return;const chance=weatherRainChance(x);show(precipitation,...(chance?[note(chance+' · Open-Meteo')]:[]))}),
   safe('alerts').then(x=>{if(token===serial)renderAlerts(warnings,x)}),
   safe('news-agent',{kind:'events'}).then(x=>{
    if(token!==serial)return
    if(!x){show(eventSlot,error());return}
    const today=byDay(Date.now(),x.timeZone)
    const upcoming=(x.events||[]).filter(e=>e.zone==='local'&&['music','sports','community'].includes(e.type)&&Number.isFinite(e.start))
    const todayRows=upcoming.filter(e=>today&&byDay(e.start,x.timeZone)===today)
    const rows=(todayRows.length?todayRows:upcoming).slice(0,2)
    show(eventSlot,...(rows.length?rows.map(e=>mkRow((todayRows.length?'Today':dateText(e.start))+' · '+e.city+' · '+e.source+(e.checked?' · Checked '+e.checked:''),link(e.title,e.url))):[note(x.limited?'Limited calendar coverage for this area.':'No upcoming local listings from the calendars checked.')]))
   })
  ]).then(()=>{if(token===serial){queried=true;draw()}})
 }
 function beforeLeave(token){
  const form=mk('form','','daily-form'), label=mk('label','Destination city'), input=mk('input'), save=mk('button','Save destination'), feedback=note(''), summary=mk('div','','daily-trip-results')
  input.id='tripCity';input.required=true;input.maxLength=100;input.placeholder='e.g. Memphis, TN';input.value=trip?.label||'';label.htmlFor=input.id
  feedback.setAttribute('role','status');form.append(label,input,save);body.append(form,feedback,note('City-level check: weather and reports near your destination, not turn-by-turn coverage or an ETA.'),summary)
  let request=0
  async function loadDestination(){
   if(!trip){show(summary,note('Save a destination to check it before you leave.'));return}
   const n=++request,d=trip, params={lat:d.lat,lon:d.lon,radius:prefs.radius,city:d.city,state:d.state}
   const forecast=section(d.label), reports=section('Reported road issues')
   const wx=mk('div'), warnings=mk('div'), roads=mk('div')
   wx.append(note('Checking forecast…'));warnings.append(note('Checking alerts…'));roads.append(note('Checking nearby reports…'))
   forecast.append(wx,warnings);reports.append(roads)
   const mapLinks=mk('div','','daily-map-links')
   mapLinks.append(link('Apple Maps','https://maps.apple.com/?daddr='+encodeURIComponent(d.label)),link('Google Maps','https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(d.label)))
   const clear=button('Remove destination',()=>{
    request++;trip=null;input.value='';feedback.textContent=persist()?'Destination removed.':'Destination cleared for this session only.';loadDestination();input.focus()
   },'daily-inline')
   show(summary,forecast,reports,mapLinks,clear)
   if(has())addOpenTab(reports,'Live traffic near your selected area',()=>document.querySelector('[data-filter=traffic]').click())
   const active=()=>token===serial&&n===request
   void safe('atmosphere',params).then(x=>{if(active()){const v=weatherSummary(x);show(wx,v?mk('p',v+' · Open-Meteo'):error())}})
   void safe('alerts',params).then(x=>{if(active())renderAlerts(warnings,x)})
   void safe('news-agent',params).then(x=>{
    if(!active())return
    const rows=(x?.items||[]).filter(s=>recent(s,3)&&closure(s)).sort(newest).slice(0,3)
    show(roads,...(rows.length?rows.map(s=>cardAction(s.source+' · '+stamp(s.time),s)):[note(x?.success?'No recent closure headlines around this city in the sources checked.':'No road reports available. Check a maps app for your route.')]))
   })
  }
  form.onsubmit=async e=>{
   e.preventDefault();const q=input.value.trim()
   if(!q)return
   save.disabled=true;feedback.textContent='Looking up the destination city…'
   const d=await safe('place',{q})
   if(token!==serial)return
   save.disabled=false
   if(!d?.city||!Number.isFinite(d.lat)||!Number.isFinite(d.lon)){feedback.textContent='City not found. Try a US city and state.';return}
   trip={city:d.city,state:d.state||'',label:[d.city,d.state].filter(Boolean).join(', '),lat:+d.lat.toFixed(3),lon:+d.lon.toFixed(3)}
   input.value=trip.label;feedback.textContent=persist()?'Destination saved on this device.':'Destination saved for this session only.'
   loadDestination()
  }
  loadDestination()
 }
 function openTool(mode){
  if(!Object.hasOwn(specs,mode))return
  current=mode;dialog.dataset.tool=mode;const token=++serial
  redraw=()=>{};title.textContent=specs[mode][0];sub.textContent=specs[mode][1]
  body.replaceChildren()
  if(!dialog.open){dialog.showModal();title.focus({preventScroll:true})}
  dialog.scrollTop=0
  if(mode==='report')report(token)
  else beforeLeave(token)
 }
})()
