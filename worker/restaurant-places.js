const allowPlacesDemo=false // Owner-only test is disabled in public source.
// Explicitly gated: the private preview must not generate Places charges
// until its owner supplies a restricted server key and enables the provider.
function placesMode(env){
 if(env?.GOOGLE_PLACES_ENABLED!=='true'||typeof env.GOOGLE_PLACES_API_KEY!=='string'||env.GOOGLE_PLACES_API_KEY.length<20)return 'off'
 if(env.GOOGLE_PLACES_MODE==='demo'&&allowPlacesDemo)return 'demo'
 if(env.GOOGLE_PLACES_MODE==='production')return 'production'
 return 'off'
}
function placesEnabled(env){return placesMode(env)!=='off'}
function placesUrl(value,mapsOnly=false){
 try{
  const u=new URL(value)
  if(u.protocol!=='https:'||u.username||u.password)return null
  if(mapsOnly&&!['www.google.com','maps.google.com','maps.app.goo.gl','search.google.com','goo.gl'].includes(u.hostname))return null
  return u.href
 }catch{return null}
}
function placeCredits(items){
 return (Array.isArray(items)?items:[]).slice(0,8).flatMap(x=>typeof x?.provider==='string'?[{name:x.provider,link:placesUrl(x.providerUri)}]:[])
}
class PlacesLookupError extends Error{
 constructor(code){super(code);this.code=code}
}
async function googlePlaces(env,path,mask,body){
 const method=body?'POST':'GET'
 let response
 try{response=await fetch('https://places.googleapis.com/v1/'+path,{method,redirect:'error',headers:{
  'X-Goog-Api-Key':env.GOOGLE_PLACES_API_KEY,'X-Goog-FieldMask':mask,...(body?{'Content-Type':'application/json'}:{})
 },...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)})
 }catch(e){throw new PlacesLookupError(e?.name==='TimeoutError'?'google_timeout':'google_connection')}
 if(!response.ok){
  const status=response.status
  let data=null
  if(response.headers.get('content-type')?.includes('application/json'))data=await response.json().catch(()=>null)
  const reasons=(Array.isArray(data?.error?.details)?data.error.details:[]).map(x=>x?.reason)
  if(reasons.includes('API_KEY_INVALID'))throw new PlacesLookupError('google_key_invalid')
  if(reasons.includes('SERVICE_DISABLED'))throw new PlacesLookupError('google_places_disabled')
  if(reasons.includes('BILLING_DISABLED'))throw new PlacesLookupError('google_settings_required')
  if(reasons.some(x=>['API_KEY_SERVICE_BLOCKED','API_KEY_HTTP_REFERRER_BLOCKED','API_KEY_IP_ADDRESS_BLOCKED'].includes(x)))throw new PlacesLookupError('google_key_restricted')
  const code=status===429?'google_quota':status===401||status===403?(data?.error?'google_permission':'google_connection'):status===400?'google_request':status>=500?'google_unavailable':'google_response'
  throw new PlacesLookupError(code)
 }
 try{return await response.json()}catch{throw new PlacesLookupError('google_response')}
}
async function nearbyRatings(env,lat,lon,r){
 const miles=Math.min(r,30), radius=miles*1609.344
 const d=await googlePlaces(env,'places:searchNearby','places.id,places.displayName,places.shortFormattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.businessStatus,places.attributions',{
  includedTypes:['restaurant'],maxResultCount:20,rankPreference:'POPULARITY',locationRestriction:{circle:{center:{latitude:lat,longitude:lon},radius}}
 })
 const rows=(d.places||[]).filter(p=>p.businessStatus==='OPERATIONAL'&&typeof p.displayName?.text==='string'&&/^[A-Za-z0-9_-]{6,250}$/.test(p.id||'')&&Number.isFinite(p.rating)&&p.rating>=1&&p.rating<=5&&Number.isInteger(p.userRatingCount)&&p.userRatingCount>=20)
 const places=rows.sort((a,b)=>b.rating-a.rating||b.userRatingCount-a.userRatingCount).slice(0,10).map(p=>({
  id:p.id,name:p.displayName.text,address:p.shortFormattedAddress||'',rating:p.rating,reviewCount:p.userRatingCount,
  link:placesUrl(p.googleMapsUri,true),credits:placeCredits(p.attributions)
 }))
 return {places,miles,minReviews:20,provider:'Google Maps'}
}
async function placeReviewList(env,id){
 const d=await googlePlaces(env,'places/'+encodeURIComponent(id),'reviews,googleMapsUri,attributions')
 const reviews=(d.reviews||[]).slice(0,5).flatMap(r=>{
  const link=placesUrl(r.googleMapsUri,true),author=r.authorAttribution
  const content=r.originalText?.text||r.text?.text
  if(!link||typeof author?.displayName!=='string'||typeof content!=='string'||!content.trim())return []
  return [{content,link,rating:r.rating,author:author.displayName,profile:placesUrl(author.uri,true),avatar:placesUrl(author.photoUri),published:r.publishTime,visit:r.visitDate}]
 })
 return {reviews,link:placesUrl(d.googleMapsUri,true),credits:placeCredits(d.attributions),provider:'Google Maps'}
}
