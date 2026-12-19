;(()=>{
 if(!fullAppPreview)return
 const B=(label,action,cls='')=>{const b=node('button',label,cls);b.type='button';b.addEventListener('click',action);return b}
 const E=(tag,text='',cls='')=>node(tag,text,cls)
 const front=E('section','','signal-front');front.id='signalFront';front.setAttribute('aria-labelledby','signalTitle')
 const hero=E('section','','signal-hero'),scope=E('div','','signal-orbit');scope.setAttribute('aria-hidden','true')
 hero.append(scope)
 const label=E('p','NIGHT SIGNAL  /  0.0.3 B','signal-kicker'),heading=E('h1','Your local signal.');heading.id='signalTitle'
 const desk=E('p','Weather and headlines for your selected area.','signal-sub'), weather=E('div','','signal-weather-lockup')
 const temperature=E('strong','—'),conditions=E('span','Set an area to see conditions.');weather.append(temperature,conditions)
 const heroActions=E('div','','signal-actions')
 const go=(id)=>$(id)?.click()
 heroActions.append(B('Open radar',()=>go('forecastBtn'),'signal-primary'),B('Reading list',()=>showSaved(),'signal-secondary'))
 hero.append(label,heading,desk,weather,heroActions)
 const jump=E('nav','','signal-jump');jump.setAttribute('aria-label','Quick links')
 const commands=[['01','News',()=>document.querySelector('main [data-filter="news"]').click()],['02','Traffic',()=>document.querySelector('main [data-filter="traffic"]').click()],['03','Events',()=>go('eventsTab')],['04','Alerts',()=>go('alertBtn')]]
 for(const [n,l,f] of commands){const b=B('',f);b.append(E('span',n),E('strong',l));jump.append(b)}
 const horizon=E('section','','signal-horizon'),sectionHead=E('div','','signal-section-head')
 sectionHead.append(E('div','OUTLOOK','signal-kicker'),E('h2','Next 12 hours'))
 const plot=E('div','','signal-plot'),horizonNote=E('p','Pick a location to load a forecast.','signal-caption');horizonNote.setAttribute('role','status')
 const points=E('div','','signal-hour-tabs'),horizonView=E('p','','signal-hour-detail');horizonView.setAttribute('aria-live','polite')
 horizon.append(sectionHead,plot,points,horizonView,horizonNote)
 const pulse=E('section','','signal-next'),pulseCopy=E('div')
 pulseCopy.append(E('p','ON THE CALENDAR','signal-kicker'),E('h2','Next nearby'))
 const eventName=E('strong','Pick a location to check events.'),eventMeta=E('span','');eventMeta.setAttribute('role','status')
 pulseCopy.append(eventName,eventMeta);pulse.append(pulseCopy,B('All events',()=>go('eventsTab'),'signal-secondary'))
 const latest=E('div','','signal-feed-heading');latest.append(E('p','THE WIRE','signal-kicker'),E('h2','Latest near you'))
 front.append(hero,jump,horizon,pulse);const section=document.querySelector('main > .section-head')
 section.before(front);$('feed').before(latest)

 const savedKey='localPulseBReadingList';let saved=[],selectedStory=null
 try{const value=JSON.parse(localStorage.getItem(savedKey)||'[]');if(Array.isArray(value))saved=value.filter(s=>s&&typeof s.title==='string'&&safeOriginalArticle(s.url)).slice(0,80)}catch{}
 const savedId=s=>safeOriginalArticle(s?.url)
 const onList=s=>saved.some(row=>row.url===savedId(s))
 const panel=E('dialog','','page signal-saved');panel.id='signalSaved';panel.setAttribute('aria-labelledby','signalSavedTitle')
 const panelHead=E('header','','signal-sheet-head'),savedTitle=E('h1','Reading list');savedTitle.id='signalSavedTitle'
 const close=B('Close',()=>panel.close(),'signal-secondary');close.autofocus=true;panelHead.append(savedTitle,close)
 const note=E('p','Saved on this device. Saves the link and a short excerpt, not a full offline copy.','signal-caption'), savedItems=E('div','','signal-saved-rows')
 const savedStatus=E('p','','signal-caption');savedStatus.setAttribute('role','status')
 panel.append(panelHead,note,savedStatus,savedItems);document.body.append(panel)
 pinNavigationInsidePage(panel)
 function persist(next){
  try{localStorage.setItem(savedKey,JSON.stringify(next));saved=next;return true}
  catch{toast('Could not save on this device.');return false}
 }
 function updateSaved(){
  savedItems.replaceChildren();savedStatus.textContent=saved.length?saved.length+' saved '+(saved.length===1?'story':'stories'):''
  if(!saved.length){savedItems.append(E('p','Nothing saved yet. Open any readable story and choose Save story.','signal-empty'));return}
  for(const story of saved){
   const row=E('article','','signal-saved-row'),copy=E('div')
   const open=B(story.title,()=>{panel.close();openStory(story,{fromFeed:true})},'signal-story-button')
   copy.append(open,E('p',story.source||'Publisher','signal-caption'))
   const remove=B('Remove',()=>{if(!persist(saved.filter(s=>s.url!==story.url)))return;updateSaved();syncSave();(savedItems.querySelector('button')||close).focus()},'signal-secondary')
   remove.setAttribute('aria-label','Remove '+story.title);row.append(copy,remove);savedItems.append(row)
  }
 }
 function showSaved(){updateSaved();if(!panel.open)panel.showModal()}
 const readerSave=B('Save story',()=>{
  const url=savedId(selectedStory);if(!url)return
  if(onList(selectedStory)){if(!persist(saved.filter(s=>s.url!==url)))return;toast('Removed from your reading list.')}
  else{
   const {title,source,category,time,publisher,body}=selectedStory
   const excerpt=typeof body==='string'?body.trim().slice(0,240):''
   if(!persist([{url,title,source,category,time,publisher,body:excerpt},...saved].slice(0,80)))return
   toast('Saved to your reading list.')
  }
  syncSave()
 },'signal-save-story')
 readerSave.hidden=true
 $('articleCredit').after(readerSave)
 function syncSave(){const saved=onList(selectedStory);readerSave.hidden=!savedId(selectedStory)||!!selectedStory?.sample;readerSave.textContent=saved?'Saved · Remove':'Save story';readerSave.setAttribute('aria-pressed',String(saved))}
 document.addEventListener('pulse:story-open',e=>{selectedStory=e.detail.story;syncSave()})

 const formatHour=t=>{const n=Number(String(t).slice(11,13));return Number.isInteger(n)&&n>=0&&n<24?(n%12||12)+(n<12?' AM':' PM'):'—'}
 const prettyTime=(t,tz,hasTime)=>{try{return new Intl.DateTimeFormat(undefined,{weekday:'short',...(hasTime===false?{month:'short',day:'numeric'}:{hour:'numeric',minute:'2-digit'}),timeZone:tz}).format(t)}catch{return hasTime===false?new Date(t).toLocaleDateString():stamp(t)}}
 const eventDay=(t,tz)=>{try{return new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:tz}).format(t)}catch{return new Date(t).toISOString().slice(0,10)}}
 function nextLocalEvent(data,now=Date.now()){
  const date=eventDay(now,data.timeZone)
  return (data.events||[]).filter(e=>e.zone==='local'&&Number.isFinite(e.start)&&(e.start>=now||(e.hasTime===false&&eventDay(e.start,data.timeZone)===date))).sort((a,b)=>a.start-b.start)[0]
 }
 const weatherLine=()=>{
  temperature.textContent=Number.isFinite(currentF)?temp(currentF):'—'
  conditions.textContent=!has()?'Set an area to see conditions.':($('weatherCondition').textContent||'Checking conditions…')
  desk.textContent=has()?((areaName||prefs.city||'Your selected area')+(areaState?' · '+areaState:'')):'Weather and headlines for your selected area.'
 }
 let key='',generation=0,sent=0,forecast=null,activeHour=0
 function hourly(d){
  const h=d?.hourly,t=h?.time,c=d?.current?.time
  if(!Array.isArray(t)||typeof c!=='string')return []
  const start=t.findIndex(s=>typeof s==='string'&&s.slice(0,13)>=c.slice(0,13))
  if(start<0)return []
  return [0,2,4,6,8,10,12].map(j=>start+j).filter(i=>typeof t[i]==='string'&&Number.isFinite(h.temperature_2m?.[i])).map(i=>({hour:t[i],temp:h.temperature_2m[i],rain:h.precipitation_probability?.[i]}))
 }
 function drawPlot(){
  const rows=hourly(forecast)
  plot.replaceChildren();points.replaceChildren();horizonView.textContent=''
  if(rows.length<2)return
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 700 100');svg.setAttribute('aria-hidden','true');svg.setAttribute('preserveAspectRatio','none')
  const samples=rows.map(r=>r.temp),min=Math.min(...samples),spread=Math.max(8,Math.max(...samples)-min)
  const coords=rows.map((r,i)=>[15+i*670/(rows.length-1),77-((r.temp-min)/spread)*58])
  const line='M'+coords.map(p=>p.join(',')).join(' L')
  for(const [d,cl] of [[line+' L685,99 L15,99 Z','signal-trend-fill'],[line,'signal-trend-line']]){
   const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('class',cl);svg.append(path)
  }
  const marker=document.createElementNS(ns,'circle');marker.setAttribute('r','6');marker.setAttribute('class','signal-trend-marker');svg.append(marker);plot.append(svg)
  function select(index){
   activeHour=index;const {hour,temp:f,rain}=rows[index], [x,y]=coords[index]
   marker.setAttribute('cx',x);marker.setAttribute('cy',y)
   for(const [j,b] of [...points.children].entries())b.setAttribute('aria-pressed',String(j===index))
   horizonView.textContent=formatHour(hour)+' · '+temp(f)+(Number.isFinite(rain)?' · '+rain+'% chance of precipitation':' · Precipitation chance unavailable')
  }
  rows.forEach((r,i)=>points.append(B(formatHour(r.hour),()=>select(i))))
  select(Math.max(0,Math.min(activeHour,rows.length-1)))
 }
 function readSignal(){
  front.hidden=latest.hidden=filter!=='all'
  weatherLine()
  if(front.hidden)return
  const next=has()?[prefs.lat,prefs.lon,prefs.radius].join(':'):''
  if(next===key&&Date.now()-sent<300000)return
  const changed=next!==key;key=next;sent=Date.now();const token=++generation
  if(changed){forecast=null;activeHour=0;drawPlot();eventMeta.textContent=''}
  if(!next){
   horizonNote.textContent='Pick a location to load a forecast.'
   eventName.textContent='Pick a location to check events.';return
  }
  horizonNote.textContent='Checking the forecast…';eventName.textContent='Checking local calendars…'
  api('atmosphere').then(d=>{
   if(token!==generation)return
   forecast=d;drawPlot()
   horizonNote.textContent=hourly(d).length>=2?'Hourly forecast · Open-Meteo':'Hourly forecast unavailable for this area.'
  }).catch(()=>{if(token===generation)horizonNote.textContent='Hourly forecast unavailable for this area.'})
  api('local-events',{city:prefs.city||'',state:prefs.state||''}).then(d=>{
   if(token!==generation)return
   const event=nextLocalEvent(d)
   eventName.textContent=event?event.title:d.limited?'Limited listings for this area.':'No upcoming events in the calendars checked.'
   eventMeta.textContent=event?[prettyTime(event.start,d.timeZone,event.hasTime),event.hasTime===false?'Time not listed':'',event.city,event.source].filter(Boolean).join(' · '):''
  }).catch(()=>{if(token===generation){eventName.textContent='Local calendars are unavailable.';eventMeta.textContent=''}})
 }
 document.addEventListener('pulse:feed-render',readSignal)
 document.addEventListener('pulse:preview-area-ready',readSignal)
 document.addEventListener('pulse:local-weather',()=>{weatherLine();if(forecast)drawPlot();readSignal()})
 readSignal()
})()
