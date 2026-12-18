;(()=>{
 if(new URLSearchParams(location.search).get('weatherPreview')!=='radar-first')return
 const view=$('weather'), opener=$('forecastBtn'), open=opener.onclick
 view.classList.add('radar-first')
 view.setAttribute('aria-label','Radar First weather preview')
 opener.setAttribute('aria-label','Open Radar First weather')
 function button(label,cls='rf-btn'){const b=node('button',label,cls);b.type='button';return b}
 const top=view.firstElementChild,title=top.querySelector('h1'),close=top.querySelector('.done')
 title.textContent='Radar';close.textContent='×';close.setAttribute('aria-label','Close weather')
 const modes=node('div','','rf-segments'), radarMode=button('Radar'), mapMode=button('Satellite')
 modes.setAttribute('role','group');modes.setAttribute('aria-label','Map mode');modes.append(radarMode,mapMode);top.insertBefore(modes,close)
 const place=$('weatherPlace'), area=node('div','','rf-area'), now=node('div','—','rf-now'), tempLive=$('temperature')
 const locLabel=node('span','Selected area','rf-loc-label');area.append(node('div','','rf-location'),now)
 area.firstChild.append(locLabel,place)
 function updateTemp(){now.textContent=tempLive.textContent.trim()||'—'}
 new MutationObserver(updateTemp).observe(tempLive,{childList:true,subtree:true})
 const stage=node('section','','rf-stage'), map=$('radar'), timestamp=$('frameTime')
 stage.setAttribute('aria-label','Local weather radar and playback')
 const controls=$('play').parentElement, scrub=$('frames'), play=$('play')
 const timeline=node('div','','rf-timeline'), stampRow=node('div','','rf-stamp-row'), fresh=node('span','Radar time')
 stampRow.append(fresh,timestamp);timeline.append(stampRow,scrub);controls.replaceChildren(play,timeline);controls.classList.add('rf-playback')
 const tools=node('div','','rf-tools'), layersButton=button('Layers'), latest=button('Latest'), alertButton=button('Alerts'), roadsButton=button('Roads')
 tools.append(latest,roadsButton,layersButton,alertButton)
 const satNote=node('p','','rf-sat-note');satNote.hidden=true;satNote.setAttribute('role','status')
 roadsButton.setAttribute('aria-label','Street map')
 const layers=$('radarLayers'), precip=$('radarPrecip'), roads=$('radarRoads'), dataStatus=$('radarStatus')
 function showLayers(on){layers.hidden=!on;layersButton.setAttribute('aria-expanded',String(on))}
 layersButton.setAttribute('aria-controls',layers.id);showLayers(false)
 layersButton.onclick=()=>showLayers(layers.hidden)
 for(const input of [precip,roads])input.setAttribute('role','switch')
 const options=$('radarSpeed'),speedLabel=options.parentElement,speedRow=node('div','','rf-speed-row'),speedGroup=node('div','','rf-segments rf-speed')
 speedLabel.hidden=true;speedGroup.setAttribute('role','group');speedGroup.setAttribute('aria-label','Playback speed')
 const speedButtons=[...options.options].map(o=>{
  const b=button(o.textContent);b.onclick=()=>{options.value=o.value;options.dispatchEvent(new Event('change',{bubbles:true}));syncSpeed()}
  speedGroup.append(b);return [o.value,b]
 })
 function syncSpeed(){for(const [v,b] of speedButtons)b.setAttribute('aria-pressed',String(v===options.value))}
 options.addEventListener('change',syncSpeed);syncSpeed();speedRow.append(node('span','Playback speed'),speedGroup);layers.append(speedRow)
 let satellite=null,satMode=false,attribution='',restorePrecip=true
 function syncModes(){
  radarMode.setAttribute('aria-pressed',String(!satMode));mapMode.setAttribute('aria-pressed',String(satMode))
  roadsButton.setAttribute('aria-pressed',String(roads.checked));roadsButton.disabled=satMode
  latest.disabled=satMode||!precip.checked;controls.hidden=satMode;dataStatus.hidden=satMode;satNote.hidden=!satMode
  layersButton.disabled=satMode
  stage.classList.toggle('rf-satellite',satMode)
 }
 function setPrecip(on){if(precip.checked===on)return;precip.checked=on;precip.dispatchEvent(new Event('change',{bubbles:true}))}
 function mode(sat){
  const m=radar
  if(!m||satMode===sat)return
  if(sat){
   restorePrecip=precip.checked;satMode=true;setPrecip(false);showLayers(false)
   const date=new Date(Date.now()-24*60*60000).toISOString().slice(0,10)
   const url='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA21_CorrectedReflectance_TrueColor/default/'+date+'/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg'
   const s=satellite=L.tileLayer(url,{maxNativeZoom:9,maxZoom:10,zIndex:4,attribution:'Satellite · NASA GIBS'})
   let tiles=0
   attribution='Satellite imagery · NASA GIBS · '+date+' UTC · daily, not live radar'
   satNote.textContent='Loading daily satellite imagery…'
   s.on('tileload',()=>{if(s!==satellite)return;tiles++;satNote.textContent=attribution})
   s.on('load',()=>{if(s===satellite&&!tiles)satNote.textContent='Satellite imagery unavailable here. Switch to Radar for live observations.'})
   s.addTo(m)
  }else{
   satMode=false;if(satellite&&m.hasLayer(satellite))m.removeLayer(satellite)
   satellite=null;setPrecip(restorePrecip)
  }
  syncModes()
 }
 radarMode.onclick=()=>mode(false);mapMode.onclick=()=>mode(true)
 precip.addEventListener('change',syncModes);roads.addEventListener('change',syncModes);syncModes()
 latest.onclick=()=>{scrub.value=scrub.max;scrub.dispatchEvent(new Event('input',{bubbles:true}))}
 alertButton.onclick=()=>{view.close();$('alertBtn').click()}
 roadsButton.onclick=()=>{roads.checked=!roads.checked;roads.dispatchEvent(new Event('change',{bubbles:true}))}
 const legend=node('div','','rf-legend'),legendName=node('span','Radar reflectivity'),legendRange=node('div','','rf-legend-range')
 legendRange.append(node('span','Light'),node('i',''),node('span','Heavy'))
 legend.append(legendName,legendRange)
 stage.append(map,controls,legend,tools,layers,dataStatus,satNote)
 const forecast=node('details','','rf-forecast'), sum=node('summary','Current conditions and 7-day forecast')
 forecast.append(sum,$('weatherCard'),$('outlook'),$('week'))
 const weekLabel=view.querySelector('h2');weekLabel?.remove()
 const credits=node('div','','rf-credits');const sourceLink=view.querySelector('a[href="https://radar.weather.gov/"]')
 const provider=[...view.children].find(e=>e.tagName==='P'&&e.textContent.startsWith('Forecast by'))
 if(sourceLink)credits.append(sourceLink);if(provider)credits.append(provider)
 view.append(area,$('radarNotice'),stage,forecast,credits)
 view.addEventListener('close',()=>{if(satMode){satMode=false;precip.checked=restorePrecip;satellite=null;syncModes()}})
 function labelArea(){if(previewLocationLabel)locLabel.textContent=previewLocationLabel}
 document.addEventListener('pulse:preview-area-ready',labelArea)
 const playSync=()=>{play.classList.toggle('rf-paused',play.textContent==='Pause')}
 new MutationObserver(playSync).observe(play,{childList:true,subtree:true});playSync()
 opener.onclick=()=>{if(view.open)return;open();if(view.open){view.scrollTop=0;updateTemp();syncModes()}}
 if(has()&&!previewLocationPending)opener.click()
 else{
  const wait=new MutationObserver(()=>{if(has()&&!previewLocationPending){wait.disconnect();labelArea();opener.click()}})
  wait.observe($('locationName'),{childList:true,subtree:true})
  document.addEventListener('pulse:preview-area-ready',()=>{if(has()&&!view.open){wait.disconnect();labelArea();opener.click()}},{once:true})
 }
})()
