;(()=>{
 const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const sensor=window.DeviceOrientationEvent
 const hasSensor=window.isSecureContext&&!!sensor
 let permission=hasSensor?(typeof sensor.requestPermission==='function'?'prompt':'granted'):'unavailable'
 let enabled=false,originX=null,lastTilt=null,pendingTilt=null,frame=0
 let targetX=52,paintedX=null,basis=null,useGravity=false
 const reduce=()=>reduced.matches||document.body.classList.contains('reduce')
 const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
 const radians=Math.PI/180
 function clearPaint(){
  root.classList.remove('tilt-shine-live')
  root.style.removeProperty('--tilt-shine-x')
  originX=lastTilt=pendingTilt=basis=null;targetX=52;paintedX=null;useGravity=false
  if(frame)cancelAnimationFrame(frame)
  frame=0
 }
 const deadband=angle=>Math.sign(angle)*Math.max(0,Math.abs(angle)-2.5)
 const inverse=(value,center,scale)=>{
  const delta=(value-center)/scale
  return delta?delta+Math.sign(delta)*2.5:0
 }
 function axis(value,anchor,center,scale,min,max){
  const wanted=center+deadband(value-anchor)*scale
  const shown=clamp(wanted,min,max)
  // Don't accumulate more travel beyond the border. Reversing then moves
  // the glint away from the rim without unwinding the whole extra tilt.
  return [shown,wanted===shown?anchor:value-inverse(shown,center,scale)]
 }
 function paint(){
  frame=0
  if(!enabled||document.hidden||reduce())return
  const x=targetX.toFixed(1)
  if(x!==paintedX){root.style.setProperty('--tilt-shine-x',x+'%');paintedX=x}
 }
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 function sideTilt(e){
  if(originX===null)useGravity=!Number.isFinite(e.alpha)
  const b=e.beta*radians,g=e.gamma*radians
  if(useGravity)return Math.asin(clamp(Math.cos(b)*Math.sin(g),-1,1))/radians
  if(!Number.isFinite(e.alpha))return null
  const a=e.alpha*radians,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g)
  // Compare the current right edge with the original screen-up and normal
  // axes. Pitch about the right edge changes neither component, but a
  // left/right turn is picked up even when the phone is nearly upright.
  const right=[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg]
  basis??={
   up:[-sa*cb,ca*cb,sb],
   normal:[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg]
  }
  const sideways=.6*dot(right,basis.up)-.8*dot(right,basis.normal)
  return Math.asin(clamp(sideways,-1,1))/radians
 }
 function onOrientation(e){
  if(!enabled||document.hidden||reduce()||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
  const point=sideTilt(e)
  if(point===null)return
  originX??=point
  lastTilt??=point
  if(Math.abs(point-lastTilt)>65){
   pendingTilt={point,n:pendingTilt&&Math.abs(point-pendingTilt.point)<=18?pendingTilt.n+1:1}
   if(pendingTilt.n<3)return
   originX=point-inverse(targetX,52,.8)
  }
  lastTilt=point
  pendingTilt=null
  ;[targetX,originX]=axis(lastTilt,originX,52,.8,20,84)
  if(!frame&&targetX.toFixed(1)!==paintedX)frame=requestAnimationFrame(paint)
 }
 function sync(){
  const still=reduce()
  if(still)clearPaint()
  else root.classList.add('tilt-shine-live')
  const listen=permission==='granted'&&!still&&!document.hidden
  if(listen===enabled)return
  enabled=listen
  if(listen)window.addEventListener('deviceorientation',onOrientation,{passive:true})
  else{
   window.removeEventListener('deviceorientation',onOrientation)
   if(frame)cancelAnimationFrame(frame)
   frame=0
  }
 }
 // iPhone requires an actual tap for the system permission. Ask once, on
 // an ordinary navigation tap, and keep a static glint if access is denied.
 async function requestOnNavigation(event){
  if(!event.isTrusted||reduce()||permission!=='prompt'||!event.target?.closest?.(
    'nav.filters > button.filter,#eventsPreview .ev-icon-chips > button,#forecastBtn,#readingListBtn,.masthead-readingListBtn,#alertBtn,#settingsBtn,.masthead-forecastBtn,.masthead-alertBtn,.masthead-settingsBtn'))return
  permission='pending'
  document.removeEventListener('click',requestOnNavigation,true)
  try{permission=(await sensor.requestPermission())==='granted'?'granted':'denied'}
  catch{permission='denied'}
  sync()
 }
 if(permission==='prompt')document.addEventListener('click',requestOnNavigation,true)
 reduced.addEventListener?.('change',sync)
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']})
 document.addEventListener('visibilitychange',sync)
 sync()
})()
