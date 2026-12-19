;(()=>{
 if(previewQuery.get('weatherPreview')!=='radar-first'&&!(fullAppPreview&&!previewQuery.has('weatherPreview')))return
 const view=$('weather'),opener=$('forecastBtn'),open=opener.onclick
 view.classList.add('radar-first');view.setAttribute('aria-label','Radar First weather preview')
 opener.setAttribute('aria-label','Open Radar First weather')
 const glyph={
  radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
  pin:'<path d="M19 10a7 7 0 1 0-14 0c0 5 7 10 7 10s7-5 7-10z"/><circle cx="12" cy="10" r="2"/>',
  rain:'<path d="M7 16H5a3 3 0 0 1 0-6 6 6 0 0 1 11-3 4 4 0 1 1 2 9h-2m-7 1-2 4m7-4-2 4"/>',
  mix:'<path d="M12 2v14m-6-10 12 7m0-7L6 13m0 5-1 3m5-3-1 3"/>',
  snow:'<path d="M12 3v18M4 7.5l16 9m0-9-16 9M9 5l3 3 3-3m-6 14 3-3 3 3"/>',
  clouds:'<path d="M6 18a4 4 0 1 1 .7-8 6 6 0 0 1 11.4 1.7A3 3 0 0 1 18 18z"/>'
 }
 function icon(name){
  const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg')
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width','19');s.setAttribute('height','19');s.setAttribute('fill','none')
  s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.7');s.setAttribute('stroke-linecap','round');s.setAttribute('aria-hidden','true')
  s.innerHTML=glyph[name];return s
 }
 function button(label,cls='rf-btn'){const b=node('button',label,cls);b.type='button';return b}
 const top=view.firstElementChild,title=top.querySelector('h1'),close=top.querySelector('.done')
 title.replaceChildren(icon('radar'),document.createTextNode('Radar'));close.textContent='×';close.setAttribute('aria-label','Close weather')
 const modes=node('div','','rf-segments'),radarMode=button('Radar'),satelliteMode=button('Satellite')
 modes.setAttribute('role','group');modes.setAttribute('aria-label','Map view');modes.append(radarMode,satelliteMode);top.insertBefore(modes,close)
 const place=$('weatherPlace'),area=node('div','','rf-area'),now=node('strong','—','rf-now-temp'),tempLive=$('temperature'),currentIcon=$('weatherIcon')
 const loc=button('','rf-location'),tempBadge=node('div','','rf-now'),skyIcon=node('span','☁','rf-weather-glyph')
 loc.setAttribute('aria-label','Change weather location');loc.append(icon('pin'),place,node('span','⌄','rf-chevron'))
 loc.onclick=()=>{view.close();setLocationPanel(true,true)}
 tempBadge.append(skyIcon,now);area.append(loc,tempBadge)
 function updateTemp(){now.textContent=tempLive.textContent.trim()||'—';skyIcon.textContent=currentIcon.textContent.trim()||'☁'}
 new MutationObserver(updateTemp).observe(tempLive,{childList:true,subtree:true})
 new MutationObserver(updateTemp).observe(currentIcon,{childList:true,subtree:true})
 const stage=node('section','','rf-stage'),map=$('radar'),timestamp=$('frameTime')
 stage.setAttribute('aria-label','Local weather radar and playback')
 const controls=$('play').parentElement,scrub=$('frames'),play=$('play'),timeline=node('div','','rf-timeline'),stampRow=node('div','','rf-stamp-row'),fresh=node('span','Radar time')
 stampRow.append(fresh,timestamp);timeline.append(stampRow,scrub);controls.replaceChildren(play,timeline);controls.classList.add('rf-playback')
 const tools=node('div','','rf-tools'),layersButton=button('Layers'),mapButton=button('Map'),latest=button('Latest'),precipButton=button('Precipitation')
 tools.append(precipButton,mapButton,latest,layersButton)
 const layers=$('radarLayers'),precip=$('radarPrecip'),roads=$('radarRoads'),dataStatus=$('radarStatus')
 const precLabel=precip.closest('label');if(precLabel)precLabel.hidden=true
 const layerNote=node('p','','rf-sat-note'),typeDeck=node('nav','','rf-type-deck')
 layerNote.hidden=true;layerNote.setAttribute('role','status');typeDeck.setAttribute('aria-label','Weather layers')
 let selected='radar',radarPrecip=true,extra=null,job=0,surfaceKey='',surfacePromise=null
 const overlays=[['rain','Rain'],['mix','Mix'],['snow','Snow'],['clouds','Clouds']]
 const typeButtons=overlays.map(([key,label])=>{
  const b=button('', 'rf-btn rf-type');b.append(icon(key),node('span',label))
  b.onclick=()=>void mode(selected===key?'radar':key);typeDeck.append(b);return [key,b]
 })
 function showLayers(on){layers.hidden=!on;layersButton.setAttribute('aria-expanded',String(on))}
 layersButton.setAttribute('aria-controls',layers.id);showLayers(false);layersButton.onclick=()=>showLayers(layers.hidden)
 roads.setAttribute('role','switch')
 const options=$('radarSpeed'),speedLabel=options.parentElement,speedRow=node('div','','rf-speed-row'),speedGroup=node('div','','rf-segments rf-speed')
 speedLabel.hidden=true;speedGroup.setAttribute('role','group');speedGroup.setAttribute('aria-label','Playback speed')
 const speedButtons=[...options.options].map(o=>{
  const b=button(o.textContent);b.onclick=()=>{options.value=o.value;options.dispatchEvent(new Event('change',{bubbles:true}));syncSpeed()}
  speedGroup.append(b);return [o.value,b]
 })
 function syncSpeed(){for(const [v,b] of speedButtons)b.setAttribute('aria-pressed',String(v===options.value))}
 options.addEventListener('change',syncSpeed);syncSpeed();speedRow.append(node('span','Playback speed'),speedGroup);layers.append(speedRow)
 const legend=node('div','','rf-legend'),legendName=node('span','Precipitation'),legendRange=node('div','','rf-legend-range')
 legendRange.append(node('span','Light'),node('i',''),node('span','Heavy'));legend.append(legendName,legendRange)
 function setPrecip(on){if(precip.checked!==on){precip.checked=on;precip.dispatchEvent(new Event('change',{bubbles:true}))}}
 function sync(){
  radarMode.setAttribute('aria-pressed',String(['radar','rain','mix','snow'].includes(selected)))
  satelliteMode.setAttribute('aria-pressed',String(selected==='satellite'))
  mapButton.setAttribute('aria-pressed',String(selected==='map'))
  for(const [k,b] of typeButtons)b.setAttribute('aria-pressed',String(selected===k))
  precipButton.setAttribute('aria-pressed',String(selected==='radar'&&radarPrecip||['rain','mix','snow'].includes(selected)))
  latest.disabled=selected!=='radar'||!radarPrecip;layersButton.disabled=selected!=='radar';if(layersButton.disabled)showLayers(false)
  timeline.hidden=selected!=='radar';controls.classList.toggle('rf-loop-only',selected!=='radar');dataStatus.hidden=selected!=='radar';legend.hidden=selected!=='radar'||!radarPrecip;layerNote.hidden=selected==='radar'
  play.setAttribute('aria-label',selected==='radar'?'Play or pause radar':'Switch to Radar and play');if(selected!=='radar')play.disabled=false
 }
 function drop(m){if(extra&&m?.hasLayer(extra))m.removeLayer(extra);extra=null}
 function typeStatus(key,s,seq){
  if(seq!==job)return
  const label=key==='rain'?'Rain':'Snow'
  layerNote.textContent=!s.loaded?label+' map unavailable for this view. Try Radar.':!s.matching?'No '+key+' in the loaded tiles'+(s.failed?' · some tiles unavailable':'')+' · Visual Crossing.':label+' · latest precipitation type · Visual Crossing'+(s.failed?' · some tiles unavailable':'')+'.'
 }
 async function mode(key){
  const m=radar;if(!m)return
  const seq=++job
  drop(m);selected=key
  setPrecip(key==='radar'&&radarPrecip);sync()
  if(key==='radar')return
  if(key==='map'){layerNote.textContent='Base map only. Tap Radar to restore precipitation and playback.';return}
  if(key==='satellite'){
   const date=new Date(Date.now()-24*60*60000).toISOString().slice(0,10)
   const url='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA21_CorrectedReflectance_TrueColor/default/'+date+'/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg'
   const layer=extra=L.tileLayer(url,{maxNativeZoom:9,maxZoom:10,zIndex:4,attribution:'Satellite · NASA GIBS'})
   let tiles=0;layerNote.textContent='Loading daily satellite imagery…'
   layer.on('tileload',()=>{if(seq!==job)return;tiles++;layerNote.textContent='Satellite · NASA GIBS · '+date+' UTC · daily imagery'})
   layer.on('load',()=>{if(seq===job&&!tiles)layerNote.textContent='Satellite imagery unavailable here. Try Radar.'})
   layer.addTo(m);return
  }
  if(key==='rain'||key==='snow'){
   layerNote.textContent='Loading the latest '+key+' tiles…'
   extra=radarTypeLayer(key,(s)=>typeStatus(key,s,seq));extra.addTo(m);return
  }
  if(key==='mix'||key==='clouds'){
   const id=[prefs.lat,prefs.lon].join(':')
   if(id!==surfaceKey){surfaceKey=id;surfacePromise=null}
   layerNote.textContent=key==='mix'?'Loading the local winter-mix model…':'Loading modeled cloud cover…'
   try{
    if(!surfacePromise)surfacePromise=api('weather-surface').catch(e=>{if(id===surfaceKey)surfacePromise=null;throw e})
    const grid=await surfacePromise;if(seq!==job||m!==radar)return
    if(!grid.points?.length)throw Error('Unavailable')
    const data=surfaceWeatherLayer(key,grid);extra=data.layer;extra.addTo(m)
    const time=grid.time?' · valid '+grid.time.replace('T',' ')+' UTC':''
    if(key==='mix')layerNote.textContent=(data.matching?'Mixed rain/snow or freezing precipitation indicated.':'No mixed or freezing precipitation indicated in the local grid.')+' Open-Meteo model estimate'+time+'.'
    else layerNote.textContent='Cloud cover · lighter shading means more cloud · Open-Meteo model estimate'+time+'.'
   }catch{if(seq===job)layerNote.textContent=(key==='mix'?'Winter-mix':'Cloud-cover')+' model unavailable for this area.'}
  }
 }
 radarMode.onclick=()=>{radarPrecip=true;void mode('radar')};satelliteMode.onclick=()=>void mode('satellite');mapButton.onclick=()=>void mode(selected==='map'?'radar':'map')
 precipButton.onclick=()=>{
  if(selected!=='radar'){radarPrecip=!['rain','snow','mix'].includes(selected);void mode('radar');return}
  radarPrecip=!radarPrecip;setPrecip(radarPrecip);sync()
 }
 play.addEventListener('click',e=>{if(selected==='radar')return;e.stopImmediatePropagation();radarPrecip=true;void mode('radar');queueMicrotask(()=>play.click())},true)
 latest.onclick=()=>{scrub.value=scrub.max;scrub.dispatchEvent(new Event('input',{bubbles:true}))}
 stage.append(map,controls,legend,typeDeck,tools,layers,dataStatus,layerNote)
 const forecast=node('details','','rf-forecast'),sum=node('summary','Current conditions and 7-day forecast')
 forecast.append(sum,$('weatherCard'),$('outlook'),$('week'));view.querySelector('h2')?.remove()
 const credits=node('div','','rf-credits'),sourceLink=view.querySelector('a[href="https://radar.weather.gov/"]')
 const provider=[...view.children].find(e=>e.tagName==='P'&&e.textContent.startsWith('Forecast by'))
 if(sourceLink)credits.append(sourceLink);if(provider)credits.append(provider)
 view.append(area,$('radarNotice'),stage,forecast,credits)
 view.addEventListener('close',()=>{job++;selected='radar';extra=null;precip.checked=radarPrecip;sync()})
 const playSync=()=>{play.classList.toggle('rf-paused',play.textContent==='Pause')}
 new MutationObserver(playSync).observe(play,{childList:true,subtree:true});playSync();sync()
 opener.onclick=()=>{
  if(view.open)return
  open();if(!view.open)return
  view.scrollTop=0;updateTemp();sync()
  if(radar?.locationDot){const mapLabel=node('span',place.textContent||'Selected location');radar.locationDot.setStyle({radius:5,color:'#eff9f4',fillColor:'#eff9f4',fillOpacity:1,weight:1});radar.locationDot.bindTooltip(mapLabel,{permanent:true,direction:'right',className:'rf-map-label',offset:[7,0]})}
 }
 if(fullAppPreview){pinInsideMainPage(view);return}
 if(has()&&!previewLocationPending)opener.click()
 else{
  const wait=new MutationObserver(()=>{if(has()&&!previewLocationPending){wait.disconnect();opener.click()}})
  wait.observe($('locationName'),{childList:true,subtree:true})
  document.addEventListener('pulse:preview-area-ready',()=>{if(has()&&!view.open){wait.disconnect();opener.click()}},{once:true})
 }
})()
