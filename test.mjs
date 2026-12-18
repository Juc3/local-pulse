import assert from 'node:assert/strict'
import worker,{miles,parse,merge,localEvents} from './dist/server/index.js'
assert(miles(35,-90,36,-90)>69)
assert(miles(35,-90,35,-90)===0)
const rss='<rss><channel><item><title>Jonesboro Road closures &amp; detours - Radio</title><link>https://news.google.com/story</link><source url="https://example.org">Radio</source><pubDate>Fri, 18 Dec 2026 05:00:00 GMT</pubDate></item></channel></rss>'
let a=parse(rss),b=parse(rss.replace('Road closures','School').replace('05:00','06:00'))
assert.equal(a[0].category,'traffic')
assert.equal(a[0].title,'Jonesboro Road closures & detours')
assert.deepEqual(merge([a,b,a]),[...b,...a])
const get=p=>worker.fetch(new Request('https://local.test'+p))
for(let p of ['/','/app.js','/icons/apple-touch-icon.png','/manifest.webmanifest','/styles.css'])assert.equal((await get(p)).status,200)
assert.equal((await get('/api/news-agent?lat=1&lon=1&radius=201')).status,400)
const query='?lat=35.84&lon=-90.70&radius=25&city=Jonesboro&state=AR'
global.fetch=async url=>url.includes('wikidata')?Response.json({results:{bindings:[{placeLabel:{value:'Brookland'},dist:{value:'15'},type:{value:'a/Q515'}},{placeLabel:{value:'Far away'},dist:{value:'70'},type:{value:'a/Q515'}}]}}):new Response(rss)
const s=await (await get('/api/news-agent'+query)).json()
assert.equal(s.towns.length,2);assert.equal(s.items.length,1)
global.fetch=async()=>{throw Error()}
assert.equal((await get('/api/alerts'+query)).status,503)
console.log('Checks passed')
global.fetch=async()=>new Response(rss.replace(/<source.*?<\/source>/,'<description>(KAIT)</description>').replace('Fri, 18 Dec 2026 05:00:00 GMT',new Date().toUTCString()))
const direct=await (await get('/api/publisher?id=kait')).json()
assert.equal(direct.items[0].source,'KAIT 8')
assert.equal((await get('/api/publisher?id=invalid')).status,404)
let area=(await (await get('/api/civic'+query)).json())
assert.equal(area.officials.length,14)
assert.equal((await (await get('/api/locations'+query)).json()).pins.length,10)
assert.equal((await (await get('/api/locations?lat=39&lon=-100&radius=25')).json()).pins.length,0)
assert.equal((await get('/api/congestion'+query)).status,404)
const html=await (await get('/')).text()
assert.match(html,/Live traffic map/)
assert.match(html,/Crash maps/)
assert.doesNotMatch(html,/Busiest roads first|Open Google Maps/)
const views=await (await get('/views.js')).text()
assert.match(views,/https:\/\/embed\.waze\.com\/iframe/)
assert.match(views,/allow-scripts allow-same-origin/)
assert.doesNotMatch(views,/api\('congestion'\)|allow-top-navigation|allow-popups/)
console.log('Area, government and traffic checks passed')
let requested=[]
global.fetch=async url=>{
 requested.push(url)
 return new Response(new Uint8Array([137,80,78,71]),{headers:{'Content-Type':'image/png'}})
}
assert.equal((await get('/api/tiles/street/8/256/100.png')).status,400)
assert.equal((await get('/api/tiles/other/8/63/100.png')).status,404)
assert.equal(requested.length,0)
for(let provider of ['street','iem',Math.floor(Date.now()/1000)]){
 const z=typeof provider==='number'?7:8
 const tile=await get('/api/tiles/'+provider+'/'+z+'/63/100.png')
 assert.equal(tile.headers.get('content-type'),'image/png')
 assert.equal((await tile.arrayBuffer()).byteLength,4)
}
assert.deepEqual(requested.map(u=>new URL(u).hostname),['tile.openstreetmap.org','mesonet.agron.iastate.edu','tilecache.rainviewer.com'])
global.fetch=async()=>new Response('Unavailable')
assert.equal((await get('/api/tiles/street/8/63/100.png')).status,502)
console.log('Map tile checks passed')
assert.equal((await get('/api/article?id=untrusted&url=https://example.org')).status,400)
assert.equal((await get('/api/article?id=kait&url=https://attacker.example')).status,404)
global.fetch=async url=>new Response(rss.replace('<description>', '<description>').replace('</item>','<description><![CDATA[<p>Local bulletin</p>]]></description><content:encoded><![CDATA[<p>First paragraph</p><p>Second paragraph</p><script>must not be shown</script>]]></content:encoded></item>'))
const story=await (await get('/api/article?id=nea&url='+encodeURIComponent('https://news.google.com/story'))).json()
assert.equal(story.body,'First paragraph\n\nSecond paragraph')
assert.equal(story.excerpt,false)
const face=await get('/fonts/inter.woff2')
assert.equal(face.headers.get('content-type'),'font/woff2')
assert.equal(new TextDecoder().decode((await face.arrayBuffer()).slice(0,4)),'wOF2')
assert.equal((await (await get('/fonts.css')).text()).match(/@font-face/g).length,10)
assert.match(html,/id="alertBtn"/)
assert.doesNotMatch(html,/id="refreshBtn"|data-filter="public"/)
assert.match(html,/id="reader"/)
const stamp=new Date(Math.floor((Date.now()-900000)/300000)*300000).toISOString().slice(0,16).replace(/[^0-9]/g,'')
global.fetch=async url=>{
 assert.equal(new URL(url).hostname,'mesonet.agron.iastate.edu')
 assert.match(url,new RegExp(stamp+'/7/31/50'))
 return new Response(new Uint8Array([137,80,78,71]),{headers:{'Content-Type':'image/png'}})
}
assert.equal((await get('/api/tiles/iem-'+stamp+'/7/31/50.png')).status,200)
assert.equal((await get('/api/tiles/iem-200001010000/7/31/50.png')).status,400)
console.log('Reader, typography, navigation and archived radar checks passed')

global.fetch=async url=>{
 if(String(url).includes('tourjonesboro.com'))return Response.json({events:[
  {title:'Fixture music',status:'publish',utc_start_date:'2026-12-19 23:30:00',venue:{city:'Jonesboro',venue:'Fixture hall'},categories:[{name:'Live Music'}],url:'https://tourjonesboro.com/event/fixture/'},
  {title:'Basketball wrong listing',status:'publish',utc_start_date:'2026-12-19 23:30:00',venue:{city:'Jonesboro'},categories:[{name:'Sports'}],url:'https://tourjonesboro.com/event/wrong-sports/'}
 ]})
 throw Error('Sports feed not available in fixture')
}
const eventTest=await localEvents(35.8423,-90.7043,25,Date.parse('2026-12-18T21:00:00Z'))
assert(eventTest.limited)
assert(eventTest.events.some(e=>e.type==='music'&&e.zone==='local'&&e.title==='Fixture music'))
assert(eventTest.events.some(e=>e.type==='sports'&&e.zone==='local'&&e.title.includes('Georgia Southern')&&e.start===Date.parse('2026-12-19T20:00:00Z')))
assert(eventTest.events.some(e=>e.type==='sports'&&e.zone==='drive'&&e.city==='Memphis, TN'))
assert(eventTest.events.some(e=>e.type==='opening'&&e.city==='Paragould, AR'&&e.start===undefined))
assert(!eventTest.events.some(e=>e.title==='Basketball wrong listing'))
const eventFuture=await localEvents(35.8423,-90.7043,25,Date.parse('2027-02-20T21:00:00Z'))
assert.equal(eventFuture.events.length,0)
assert.equal((await get('/api/local-events?lat=35.84&lon=-90.70&radius=201')).status,400)
console.log('Event sources, home sports times, radius, and expiry checks passed')
const appReq=p=>new Request('https://local.test'+p+query)
let providerCalls=0
global.fetch=async()=>{providerCalls++;throw Error('Unexpected Google request')}
assert.deepEqual(await (await worker.fetch(appReq('/api/restaurant-status'),{})).json(),{connected:false})
assert.equal((await worker.fetch(appReq('/api/restaurant-ratings'),{})).status,503)
assert.equal(providerCalls,0)
const placeEnv={GOOGLE_PLACES_ENABLED:'true',GOOGLE_PLACES_API_KEY:'test-key-not-a-real-google-key'}
global.fetch=async(url,init)=>{
 providerCalls++
 assert.match(String(url),/^https:\/\/places\.googleapis\.com\/v1\//)
 assert.equal(init.headers['X-Goog-Api-Key'],placeEnv.GOOGLE_PLACES_API_KEY)
 if(init.method==='POST'){
  assert.equal(JSON.parse(init.body).locationRestriction.circle.radius,25*1609.344)
  return Response.json({places:[
   {displayName:{text:'Fixture Tiny'},id:'smallplace',businessStatus:'OPERATIONAL',rating:5,userRatingCount:3},
   {displayName:{text:'Fixture B'},id:'bfixture',businessStatus:'OPERATIONAL',rating:4.5,userRatingCount:120},
   {displayName:{text:'Fixture A'},id:'afixture',businessStatus:'OPERATIONAL',rating:4.7,userRatingCount:80}
  ]})
 }
 return Response.json({reviews:[
  {originalText:{text:'Fixture review'},rating:5,googleMapsUri:'https://www.google.com/maps/reviews/data=test',authorAttribution:{displayName:'Fixture author'}},
  {text:{text:'Should not display'}},
  {text:{text:'Should not display either'},googleMapsUri:'https://bad.invalid/maps/review',authorAttribution:{displayName:'Fixture'}}
 ]})
}
const ratingRes=await worker.fetch(appReq('/api/restaurant-ratings'),placeEnv)
assert.equal(ratingRes.headers.get('Cache-Control'),'no-store')
assert.deepEqual((await ratingRes.json()).places.map(p=>p.name),['Fixture A','Fixture B'])
const reviewRes=await worker.fetch(new Request('https://local.test/api/restaurant-reviews'+query+'&id=afixture'),placeEnv)
assert.deepEqual((await reviewRes.json()).reviews.map(r=>r.author),['Fixture author'])
assert.equal(providerCalls,2)
console.log('Restaurant controls, ranking cutoff, attribution, and disabled-provider tests passed')
