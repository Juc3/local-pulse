;(()=>{
 const q=new URLSearchParams(location.search)
 if(previewGps){
  const started=lookup
  function done(place){
   previewLocationPending=false
   if(lookup!==started){previewLocationLabel='Selected area';document.dispatchEvent(new Event('pulse:preview-area-ready'));return}
   if(place){previewLocationLabel='Current location';apply(place,{persist:false})}
   else if(has()){
    previewLocationLabel='Saved area · location unavailable'
    const safe={...prefs,gps:false,place:[prefs.city,prefs.state].filter(Boolean).join(', ')||'Saved location'}
    apply(safe,{persist:false})
    put('statusBanner','Live location is unavailable. Showing your saved area.')
   }else{
    previewLocationLabel='Location not available'
    setLocationPanel(true);put('statusBanner','Allow location, tap Locate me, or choose a city. No sample data is shown.');render()
   }
   document.dispatchEvent(new Event('pulse:preview-area-ready'))
  }
  if(!navigator.geolocation){done(null);return}
  navigator.geolocation.getCurrentPosition(({coords})=>done({lat:+coords.latitude.toFixed(3),lon:+coords.longitude.toFixed(3),city:'',state:'',gps:true}),()=>done(null),{maximumAge:60000,timeout:10000,enableHighAccuracy:false})
  return
 }
 if(has()||q.get('previewArea')!=='jonesboro')return
 if(q.get('weatherPreview')!=='radar-first'&&q.get('readerPreview')!=='quiet')return
 apply({city:'Jonesboro',state:'Arkansas',lat:35.8423,lon:-90.7043,gps:false},{persist:false})
})()
