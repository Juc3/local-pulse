const el=id=>document.getElementById(id)
const note=el('result'), rows=el('ratings'), go=el('load'), keyInput=el('demoKey')
const pasteStatus=el('pasteStatus')
const validKey=value=>/^AIza[A-Za-z0-9_-]{35}$/.test(value)
el('pasteKey').addEventListener('click',async()=>{
 try{
  const value=(await navigator.clipboard.readText()).trim()
  if(!validKey(value)){pasteStatus.textContent='Copy the Google Maps Demo Key first.';return}
  keyInput.value=value
  pasteStatus.textContent='Key pasted.'
  keyInput.blur()
 }catch{
  pasteStatus.textContent='Paste access wasn’t available. Touch and hold the key box, then choose Paste.'
  keyInput.focus({preventScroll:true})
  keyInput.scrollIntoView({block:'center'})
 }
})
const viewport=window.visualViewport
function keepFieldVisible(){
 if(!viewport)return
 const covered=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)
 document.documentElement.style.setProperty('--keyboard-space',covered+'px')
 const field=document.activeElement
 if(covered>64&&(field===keyInput||field===el('city'))){
  const r=field.getBoundingClientRect()
  const bottom=viewport.offsetTop+viewport.height
  if(r.bottom>bottom-16||r.top<viewport.offsetTop+12)field.scrollIntoView({block:'center'})
 }
}
viewport?.addEventListener('resize',keepFieldVisible)
keyInput.addEventListener('focus',()=>requestAnimationFrame(keepFieldVisible))
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function link(label,href){const a=node('a',label);a.href=href;a.rel='noreferrer noopener';a.target='_blank';return a}
el('ratingsForm').addEventListener('submit',async e=>{
 e.preventDefault()
 const key=keyInput.value.trim(), city=el('city').value.trim()
 if(!validKey(key)){note.textContent='Enter the Google Maps Demo Key exactly as Google shows it.';return}
 keyInput.value='';pasteStatus.textContent='';keyInput.blur();rows.replaceChildren();go.disabled=true;note.textContent='Looking up your city…'
 try{
  const place=await fetch('/api/place?'+new URLSearchParams({q:city}),{cache:'no-store'})
  if(!place.ok){note.textContent='City not found. Try a US city and state.';return}
  const {lat,lon}=await place.json()
  note.textContent='Loading live ratings from Google Maps…'
  const response=await fetch('/api/restaurant-demo-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,lat:+lat.toFixed(3),lon:+lon.toFixed(3)}),cache:'no-store'})
  if(!response.ok){
   const err=await response.json().catch(()=>null)
   const messages={
    google_key_invalid:'Google says this key is invalid. Copy the demo key again from Google.',
    google_places_disabled:'Google says Places API is disabled for this key.',
    google_settings_required:'Google says this request needs billing. Stop here; this test won’t turn billing on.',
    google_key_restricted:'Google says this key is restricted and can’t be used for this server request.',
    google_permission:'Google did not authorize this key for Nearby Search.',
    google_quota:'Google says the request limit was reached.',
    google_request:'Google declined the ratings request. This is an app-side error, not a sign that you pasted the wrong key.',
    google_connection:'The private test server couldn’t connect to the Google Places API.',
    google_timeout:'Google Places didn’t answer in time.',
    google_unavailable:'Google Places returned a service error.',
    google_response:'Google Places returned a response the app couldn’t use.'
   }
   note.textContent=response.status===403?'Open this page while signed in to the private test.':(messages[err?.code]||'The ratings test couldn’t finish.')
   return
  }
  const d=await response.json()
  note.textContent=d.places.length?'Live Google Maps ratings for '+city+'. Top results from this search, not every restaurant.':'Google returned no restaurants with at least '+d.minReviews+' ratings in this search.'
  for(const x of d.places){
   const a=node('article','')
   const score=node('p','★ '+x.rating.toFixed(1)+' / 5 · '+x.reviewCount.toLocaleString()+' ratings');score.className='rating'
   a.append(node('h2',x.name),score,node('p',x.address),node('p','Google Maps'))
   if(x.link)a.append(link('Open in Google Maps',x.link))
   for(const c of x.credits||[])a.append(node('p','Source: '),c.link?link(c.name,c.link):node('span',c.name))
   rows.append(a)
  }
 }catch{note.textContent='Couldn’t reach live ratings. Try again with the demo key.'}
 finally{go.disabled=false}
})
