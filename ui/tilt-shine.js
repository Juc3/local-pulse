;(()=>{
 const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const sensor=window.DeviceOrientationEvent
 const hasSensor=window.isSecureContext&&!!sensor
 let permission=hasSensor?(typeof sensor.requestPermission==='function'?'prompt':'granted'):'unavailable'
 let enabled=false,first=null,lastTilt=null,frame=0
 let targetX=52,targetY=28
 const reduce=()=>reduced.matches||document.body.classList.contains('reduce')
 const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
 const difference=(a,b)=>((((a-b+180)%360)+360)%360)-180
 function clearPaint(){
  root.classList.remove('tilt-shine-live')
  root.style.removeProperty('--tilt-shine-x');root.style.removeProperty('--tilt-shine-y')
  first=lastTilt=null;targetX=52;targetY=28
  if(frame)cancelAnimationFrame(frame)
  frame=0
 }
 const deadband=angle=>Math.sign(angle)*Math.max(0,Math.abs(angle)-2.5)
 // Keep the original one-frame response, with the stable input guard.
 function paint(){
  frame=0
  if(!enabled||document.hidden||reduce())return
  root.style.setProperty('--tilt-shine-x',targetX.toFixed(1)+'%')
  root.style.setProperty('--tilt-shine-y',targetY.toFixed(1)+'%')
 }
 function onOrientation(e){
  if(!enabled||document.hidden||reduce()||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
  first??=[e.beta,e.gamma]
  lastTilt??=first
  // The sensor can return an equivalent Euler reading on the opposite
  // branch near a limit. Unwrap the branch closest to the last good sample.
  const nearest=(b,g)=>[difference(b,lastTilt[0]),difference(g,lastTilt[1])]
  const direct=nearest(e.beta,e.gamma),flipped=nearest(180-e.beta,e.gamma+180)
  const step=Math.hypot(...direct)<=Math.hypot(...flipped)?direct:flipped
  if(Math.max(...step.map(Math.abs))>65)return
  lastTilt=[lastTilt[0]+step[0],lastTilt[1]+step[1]]
  targetX=clamp(52+deadband(lastTilt[1]-first[1])*.8,20,84)
  targetY=clamp(28+deadband(lastTilt[0]-first[0])*.65,13,65)
  if(!frame)frame=requestAnimationFrame(paint)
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
    'nav.filters > button.filter,#forecastBtn,#alertBtn,#settingsBtn,.masthead-forecastBtn,.masthead-alertBtn,.masthead-settingsBtn'))return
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
