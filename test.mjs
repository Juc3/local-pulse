import assert from 'node:assert/strict'
import worker,{miles,parse,merge,localEvents,inferEventSport} from './dist/server/index.js'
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
assert.deepEqual(await (await worker.fetch(appReq('/api/restaurant-status'),{})).json(),{connected:false,reviews:false,demo:false})
assert.equal((await worker.fetch(appReq('/api/restaurant-ratings'),{})).status,503)
assert.equal(providerCalls,0)
const placeEnv={GOOGLE_PLACES_ENABLED:'true',GOOGLE_PLACES_MODE:'production',GOOGLE_PLACES_API_KEY:'test-key-not-a-real-google-key'}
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
const demoEnv={...placeEnv,GOOGLE_PLACES_MODE:'demo'}
assert.deepEqual(await (await worker.fetch(appReq('/api/restaurant-status'),demoEnv)).json(),{connected:false,reviews:false,demo:false})
assert.equal((await worker.fetch(appReq('/api/restaurant-reviews'),demoEnv)).status,503)
assert.equal(providerCalls,2)
assert.equal((await worker.fetch(appReq('/api/restaurant-ratings'),demoEnv)).status,503)
assert.equal(providerCalls,2)
assert.equal((await worker.fetch(appReq('/api/restaurant-ratings'),{...placeEnv,GOOGLE_PLACES_MODE:undefined})).status,503)
assert.equal(providerCalls,2)
console.log('Restaurant controls, ranking cutoff, attribution, and disabled-provider tests passed')

const localTools = await (await get('/local-tools.js')).text()
assert.match(html, /<script src="local-tools\.js(?:\?[^"]*)?"><\/script>/)
assert.match(await (await get('/app.js')).text(), /localToolsPreview=fullAppPreview&&previewQuery\.get\('localTools'\)!=='0'/)
for (const name of ['Before You Leave','Your Daily Report']) assert(localTools.includes(name))
assert.match(localTools, /safe\('atmosphere',params\)/)
assert.match(localTools, /e\.zone==='local'/)
assert.match(localTools, /x\.expires\|\|Date\.parse\(x\.expires\)>Date\.now\(\)/)
assert.doesNotMatch(localTools, /serviceWorker|Notification\.requestPermission/)
console.log('Private daily tools entrypoints and data flow passed')

assert.match(html,/Version 0\.0\.4/)
assert.doesNotMatch(html,/Version 0\.0\.3/)
assert.match(await (await get('/local-tools.css')).text(), /#eventsPreview \.ev-card/)

const eventUi=await (await get('/events-preview.js')).text()
assert.match(eventUi,/ratingsDesign=fullAppPreview&&previewQuery\.get\('ratingsDesign'\)==='1'/)
assert.match(eventUi,/stars, and review counts are fictional\. No live Google data/)
assert.match(eventUi,/!ratingsDesign&&supportsReviews/)

assert.equal((await get('/ratings-demo.html')).status,403)
assert.equal((await worker.fetch(new Request('https://local.test/api/restaurant-demo-test',{method:'POST'}))).status,403)
const readerCore=await (await get('/reader.js')).text()
assert.match(readerCore,/Open original article/)
assert.match(readerCore,/link.rel='noopener noreferrer'/)
assert.match(readerCore,/offerOriginal\?makeOriginalArticleLink/)
const readerPreview=await (await get('/reader-preview.js')).text()
assert.match(readerPreview,/!stillLoading&&!highlights.length\?makeOriginalArticleLink/)
const readerVm=await import('node:vm')
const safeSrc=readerCore.slice(readerCore.indexOf('function safeOriginalArticle'),readerCore.indexOf('function makeOriginalArticleLink'))
const safeUrl=readerVm.runInNewContext(safeSrc+';safeOriginalArticle',{URL})
assert.equal(safeUrl('https://source.example/story'),'https://source.example/story')
for(const v of ['javascript:alert(1)','data:text/html,x','/local','https://secret@source.example/'])assert.equal(safeUrl(v),null)
console.log('Original article fallback checks passed')

const fallbackStory='https://jonesbororightnow.com/news/268862-fixture-headline-only/'
const fallbackRSS=rss.replace('https://news.google.com/story',fallbackStory).replace('Jonesboro Road closures &amp; detours - Radio','Fixture headline only')
let publisherPages=0
global.fetch=async (url,init)=>{
 if(url===fallbackStory){
  publisherPages++
  assert.equal(init.redirect,'error')
  return new Response('<html><head><meta content="The city shared an update on its Saturday library hours." property="og:description"><meta property="og:image:secure_url" content="https://example.org/wrong.jpg"><meta property="og:image" content="/photos/library.jpg"></head><body>Not a summary</body></html>',{headers:{'Content-Type':'text/html'}})
 }
 return new Response(fallbackRSS)
}
const extra=await (await get('/api/article?id=jrn&title=Fixture%20headline%20only')).json()
assert.equal(extra.publisherDescription,true)
assert.equal(extra.body,'The city shared an update on its Saturday library hours.')
const photo=await (await get('/api/article?photo=1&id=jrn&title=Fixture%20headline%20only')).json()
assert.equal(photo.image,'https://jonesbororightnow.com/photos/library.jpg')
assert.equal((await get('/api/article?photo=1&id=jrn&url='+encodeURIComponent('https://example.org/news/123456-no'))).status,404)

assert.equal(publisherPages,1)
assert.equal((await get('/api/article?id=jrn&url='+encodeURIComponent('https://example.org/news/123456-no'))).status,404)
assert.equal(publisherPages,1)
console.log('Supported publisher metadata, source fallback, and host boundary checks passed')

const recapCode=await (await get('/home-recap.js')).text()
assert.match(recapCode,/node\('button','','recap-expand'\)/)
assert.match(recapCode,/corners.setAttribute\('d'/)
assert.match(recapCode,/setAttribute\('aria-expanded',String\(on\)\)/)
assert.match(await (await get('/local-tools.css')).text(),/daily-report-banner/)
assert.doesNotMatch(localTools,/Follow a Place/)
assert.match(localTools,/\$\('roads'\)\.before\(tripEntry\)/)
console.log('Home icon-only controls and layered panel styles passed')
assert.match(html,/id="mainMasthead"/)
const mastheadCode=await (await get('/sticky-masthead.js')).text()
assert.match(mastheadCode,/mastheadSource.cloneNode/)
assert.match(mastheadCode,/page.prepend\(masthead\)/)
assert.match(await (await get('/local-tools.css')).text(),/position:sticky;top:0;z-index:25/)

const fontCompare=await (await get('/feed-fonts.js')).text()
for(const family of ['Public Sans','Inter','Source Sans 3','Manrope','Atkinson Hyperlegible Next'])assert(fontCompare.includes(family))
assert.doesNotMatch(fontCompare,/localStorage|save\(/)
for(const section of ['Feed','News','Government','Traffic','Events'])assert(fontCompare.includes("['"+section+"'"))
assert.equal((await get('/feed-fonts.css')).status,200)
console.log('Private font comparison and settings isolation passed')

for(const family of ['Space Grotesk','IBM Plex Sans','Barlow Semi Condensed','Chivo','Saira Semi Condensed'])assert(fontCompare.includes(family))
const angularCss=await (await get('/feed-fonts-angular.css')).text()
for(const [,url] of angularCss.matchAll(/url\((\/fonts\/[^)]+)\)/g)){
 const response=await get(url)
 assert.equal(response.status,200)
 assert.equal(new TextDecoder().decode((await response.arrayBuffer()).slice(0,4)),'wOF2')
}
assert.match(await (await get('/local-tools.css')).text(),/--compact-home-height:4.3rem/)
assert.doesNotMatch(localTools,/Daily Report Card/)
console.log('Angular font assets and matching compact Home cards passed')

assert.match(html,/aria-label="Zoom traffic map out"/)
assert.match(views,/stepTrafficZoom\(-1\)/)
assert.match(views,/zoom:trafficZoom/)
assert.match(views,/frame.tabIndex=interactive\?0:-1/)
assert.match(await (await get('/local-tools.css')).text(),/traffic-page-scroll iframe\{pointer-events:none/)
console.log('Traffic embedded zoom and page-scroll controls passed')

assert.match(mastheadCode,/pinNavigationInsidePage/)
assert.match(mastheadCode,/\['weather','settings','eventsPreview','dailyTools','reader'\]/)
assert.match(await (await get('/local-tools.css')).text(),/reader-quiet.has-main-page-dock .reader-actions/)
console.log('App-wide pinned bars and separate reader controls passed')

const worldUi=await (await get('/world-news.js')).text()
assert.match(worldUi,/inNews=filter==='news'/)
const {organizeWorld}=await import('./dist/server/index.js')
const nowWorld=Date.now()
const baseWorld={time:nowWorld-1000,order:0,url:'https://example.org/news/story'}
const groupedWorld=organizeWorld([
 {...baseWorld,source:'BBC News',title:'Leaders approve coastal climate agreement'},
 {...baseWorld,source:'DW',title:'Leaders approve coastal climate agreement today'},
 {...baseWorld,source:'BBC',title:'Leaders approve coastal climate agreement'},
 {...baseWorld,source:'PBS',title:'Museum opens its newest gallery'}
],nowWorld)
assert.equal(groupedWorld.length,2)
assert.equal(groupedWorld[0].related.length,1)
assert.equal(groupedWorld[0].related[0].name,'DW')
let worldCalls=0
global.fetch=async url=>{worldCalls++;if(String(url).includes('pbs.org'))throw Error('offline');return new Response(rss.replace(/<pubDate>.*?<\/pubDate>/, '<pubDate>'+new Date().toUTCString()+'</pubDate>'))}
const sampleWorldResponse=await get('/api/world-news')
assert.equal(sampleWorldResponse.status,200)
const sampleWorld=await sampleWorldResponse.json()
assert.equal(sampleWorld.providers.length,8)
assert.equal(sampleWorld.providers.filter(x=>x.available).length,7)
assert(sampleWorld.stories.length>=1)
assert.equal(worldCalls,8)
console.log('World News grouping, source resilience and News-only entrypoint passed')

const chosenFeedFace=await (await get('/feed-barlow.css')).text()
assert.match(chosenFeedFace, /--feed-face:'Barlow Semi Condensed'/)
assert.match(chosenFeedFace, /#feed,\.world-news/)
const appFontRule=chosenFeedFace.slice(chosenFeedFace.indexOf('/* Only the navigation'))
assert.match(appFontRule,/\.full-app-preview :is\(body, body \*\)/)
assert.match(appFontRule,/:not\(:where\(\s*\.main-masthead, \.main-masthead \*, nav\.filters, nav\.filters \*,/)
assert.match(appFontRule,/font-family:var\(--headline-font\) !important/)
assert.match(views,/prefs.previewUiFont\|\|privateUIFont/)
assert.match(views,/const privateUIFont='Barlow Semi Condensed'/)
const splitConsole=await (await get('/split-console.css')).text()
assert.match(splitConsole,/block-size: 44px/)
assert.match(splitConsole,/text-decoration: underline/)
assert.match(splitConsole,/nav\.main-page-dock > button\.filter\.active\s*\{\s*background: transparent/)
assert.match(splitConsole,/grid-column: 2 \/ -1/)
assert.match(splitConsole,/inset: 5px 3px/)
assert.match(await (await get('/events-preview.js')).text(),/title.tabIndex=-1;title.setAttribute\('autofocus',''\)/)
console.log('App-wide font, navigation exceptions, and Events focus passed')

assert.match(localTools,/dailyReportTemperature/)
assert.match(localTools,/temp\(currentF\)/)
assert.match(localTools,/weatherRainChance\(x\)/)
assert.match(await (await get('/app.js')).text(),/pulse:local-weather/)
console.log('Shared header and daily report weather source passed')

assert.match(mastheadCode,/followScroll\(page,masthead,page.id==='reader'\)/)
assert.match(await (await get('/reader-preview.css')).text(),/\.reader-top\{display:none\}/)
assert.match(await (await get('/reader-layout-lab.js')).text(),/articleCredit'\).after\(topActions\)/)
console.log('Reader hides masthead and keeps navigation and Layout controls')

const offsetCode=mastheadCode.slice(mastheadCode.indexOf('function scrollMastheadOffset'),mastheadCode.indexOf('function followScroll'))
const scrollOffset=readerVm.runInNewContext(offsetCode+';scrollMastheadOffset')
assert.equal(scrollOffset(0,25,110,false),25)
assert.equal(scrollOffset(25,100,110,false),110)
assert.equal(scrollOffset(110,-20,110,false),90)
assert.equal(scrollOffset(90,-6,110,true),0)
assert.equal(scrollOffset(0,-10,110,false),0)
console.log('Directional header movement follows scroll deltas and clamps to its height')
assert.match(mastheadCode,/brand.append\(place\)/)
assert.match(mastheadCode,/header.insertBefore\(weather/)
assert.match(await (await get('/local-tools.css')).text(),/grid-template-columns:minmax\(0,1fr\) auto auto auto/)
console.log('Compact one-row masthead passed')

assert.match(views,/trafficMapInteractive=true/)
assert.match(views,/interactive\?'Scroll page':'Move map'/)
assert.match(await (await get('/local-tools.css')).text(),/trafficMap:not\(\.traffic-page-scroll\) iframe\{pointer-events:auto/)
console.log('Direct Waze interaction is enabled by default')
assert.match(chosenFeedFace,/:is\(#feed,#worldNews\) \.feed-card h3\s*\{\s*font:650/)
assert.match(chosenFeedFace,/h3 \.headline-action\s*\{\s*font:inherit/)
console.log('First and subsequent feed headline typography is shared')

assert.match(chosenFeedFace, /compact-masthead :is\(#pickArea/)
assert.match(chosenFeedFace, /#homeRecap :is\(\.recap-head h2/)
assert.match(chosenFeedFace, /#weather.radar-first/)
console.log('Weather and compact Home typography stay consistent')

const summaryBackScript=await (await get('/reader-preview.js')).text()
assert.match(summaryBackScript,/overviewDone.onclick=overviewBack.onclick=\(\)=>showOverview\(false\)/)
assert.match(summaryBackScript,/reader.scrollTop=readerPosition/)
assert.match(await (await get('/reader-preview.css')).text(),/#readerSummaryBack\{position:absolute/)
console.log('Summary Close and bottom Back share the dismissal path')

const feedReader=await (await get('/reader.js')).text()
const bodyStart=feedReader.indexOf('function usableStoryBody(')
const hasStoryCopy=readerVm.runInNewContext(feedReader.slice(bodyStart,feedReader.indexOf('let publisherPrompt',bodyStart))+';usableStoryBody')
assert.equal(hasStoryCopy('', 'News headline'),false)
assert.equal(hasStoryCopy('News headline!', 'News headline'),false)
assert.equal(hasStoryCopy('A short publisher description is available.', 'News headline'),true)
assert.match(feedReader,/fromFeed&&original&&!usableStoryBody/)
assert.match(feedReader,/!usableStoryBody\(prepared\?\.body,story.title\)/)
assert.match(feedReader,/open.rel='noopener noreferrer'/)
assert.match(await (await get('/world-news.js')).text(),/if\(inNews\)put\('feedTitle',newsHeading\(\)\)/)
assert.match(views,/news:newsHeading\(\)/)
console.log('Publisher confirmation guard and edition headings passed')

assert.match(splitConsole,/body:not\(\.reduce\)[^{}]*button\.filter:active/)
assert.match(splitConsole,/animation: splitConsoleLift \.24s ease-out/)
assert.match(splitConsole,/@media \(prefers-reduced-motion: no-preference\)/)
console.log('Split Console tap motion and reduced-motion guard passed')

const feedTouchScript=await (await get('/app.js')).text()
assert.doesNotMatch(feedTouchScript,/feedTapTimer|tapFeedStory/)
assert.doesNotMatch(chosenFeedFace,/feedDividerRipple|feedCardFlash/)
assert.match(feedTouchScript,/a.onclick=\(\)=>openStory\(x,\{fromFeed:true,trigger:a\}\)/)
console.log('0.0.4 opens stories directly without a ripple delay')


const imgStart=readerCore.indexOf('function usablePhotoWidth')
const imgEnd=readerCore.indexOf('function articleText',imgStart)
const imgRegion={firstElementChild:null,querySelectorAll(){return this.firstElementChild?[this.firstElementChild]:[]},replaceChildren(img){this.firstElementChild=img}}
const imgReader={open:true,clientWidth:390};let candidateImg,requestedPhoto=0
const putImg=readerVm.runInNewContext(readerCore.slice(imgStart,imgEnd)+';articlePicture',{
 Number,Math,articleRun:5,$:(id)=>id==='articlePicture'?imgRegion:imgReader,
 node:()=>candidateImg={getAttribute(){return this.src},classList:{toggle(k,v){this.small=v}},style:{setProperty(k,v){this.limit=v}}}
})
putImg('https://example.org/thumb.jpg',5,()=>requestedPhoto++)
candidateImg.naturalWidth=150;candidateImg.naturalHeight=100;candidateImg.onload()
assert.equal(imgRegion.firstElementChild.classList.small,true);assert.equal(imgRegion.firstElementChild.style.limit,'187px');assert.equal(requestedPhoto,1)
putImg('https://example.org/smaller.jpg',5)
candidateImg.naturalWidth=100;candidateImg.naturalHeight=90;candidateImg.onload()
assert.match(imgRegion.firstElementChild.src,/thumb.jpg$/)
putImg('https://example.org/original.jpg',5)
candidateImg.naturalWidth=1024;candidateImg.naturalHeight=700;candidateImg.onload()
assert.match(imgRegion.firstElementChild.src,/original.jpg$/);assert.equal(imgRegion.firstElementChild.classList.small,false)
putImg('https://example.org/previous.jpg',4)
candidateImg.naturalWidth=1600;candidateImg.naturalHeight=900;candidateImg.onload()
assert.match(imgRegion.firstElementChild.src,/original.jpg$/)
console.log('Publisher photo upgrade and proportional thumbnail fallback passed')

const dockStyles=await (await get('/clean-dock.css')).text()
assert.match(dockStyles,/font-family:"Clean Dock"/)
assert.match(dockStyles,/animation:nightStoryEnter \.17s/)
assert.match(dockStyles,/img.reader-small-photo/)
assert.doesNotMatch(html,/night-signal\.js/)
console.log('Selected B styling and motion are present without the B dashboard')

const list004=await (await get('/reading-list.js')).text()
assert.match(html,/<script src="reading-list\.js"><\/script>/)
assert.match(list004,/localPulseReadingList004/)
assert.match(list004,/localStorage.setItem/)
assert.match(list004,/body.trim\(\).slice\(0,240\)/)
assert.match(await (await get('/reader.js')).text(),/pulse:story-open/)
console.log('0.0.4 device-local reading list passed')
assert.match(dockStyles,/-webkit-tap-highlight-color:transparent/)
assert.match(dockStyles,/\[data-feed-input="pointer"\][^{}]*headline-action:focus/)
assert.match(dockStyles,/headline-action:focus-visible/)
assert.match(feedTouchScript,/dataset.feedInput='pointer'/)
console.log('Article touch boxes removed while retaining keyboard focus')
assert.match(feedTouchScript,/media.append\(pic,kicker\)/)
assert.match(feedTouchScript,/media.remove\(\);card.classList.remove\('feed-card-with-photo'\);div.prepend\(kicker\)/)
assert.match(feedTouchScript,/media.append\(pic,kicker\)/)
assert.match(feedTouchScript,/media.remove\(\);card.classList.remove\('feed-card-with-photo'\);div.prepend\(kicker\)/)
assert.match(feedTouchScript,/media.append\(pic,kicker\);div.append\(media\)/)
assert.match(dockStyles,/\.feed-photo-block\s*\{\s*float:left/)
assert.match(dockStyles,/first-of-type \.feed-photo-block\s*\{\s*float:none/)
assert.doesNotMatch(dockStyles,/\.feed-card-with-photo\s*\{[^}]*display:grid/)
assert.match(dockStyles,/feed-photo-block img/)
console.log('Photo captions stay below images and recover if the image fails')
assert.match(eventUi,/chipPaths=\{/)
assert.match(eventUi,/restaurantNav.classList.add\('ev-icon-chips','ev-secondary-chips'\)/)
assert.match(dockStyles,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/)
assert.match(dockStyles,/ev-icon-chips\[hidden\]/)
console.log('Primary Events and restaurant chips share icons and preserve selection')
assert.equal(inferEventSport({title:'Arkansas State women vs. Southern Indiana',url:'https://astateredwolves.com/sports/wbball/schedule/'}),'basketball')
assert.equal(inferEventSport({title:'Memphis Baseball vs. Rice'}),'baseball')
assert.equal(inferEventSport({title:'State vs. Valley',categories:'Volleyball'}),'volleyball')
assert.equal(inferEventSport({title:'State vs. Valley',url:'https://example.com/sports/football/schedule/'}),'football')
assert.equal(inferEventSport({title:'State vs. Valley',url:'https://example.com/calendar'}),null)
assert(eventTest.events.some(e=>e.type==='result'&&e.sport==='basketball'))
assert(eventTest.events.filter(e=>e.type==='sports').every(e=>e.sport==='basketball'))
assert.match(eventUi,/tag.prepend\(chipIcon\('sports',sport\?\.\[1\]\?\?chipPaths.sports\)\)/)
assert(eventUi.includes("group.append(icon,copy);b.classList.add('ev-restaurant-chip');b.replaceChildren(group)"))
assert.match(dockStyles,/ev-restaurant-chip-content\{\s*display:inline-flex;align-items:center;justify-content:center/)
assert.match(dockStyles,/ev-restaurant-chip-content \.ev-chip-label\{text-align:start\}/)
console.log('Sport-specific card icons and grouped Restaurants chip passed')

assert.match(splitConsole,/background: radial-gradient\(ellipse at 100% 0%,var\(--control-highlight\),transparent 57%\),linear-gradient\(150deg,var\(--head\),var\(--control-tint\)\)/)
console.log('Home-style gradient for Alerts and menu passed')
assert.match(splitConsole,/font-size: \.75rem/)
assert.match(splitConsole,/> span:first-child \{\s*font-size: \.93rem/)
assert.match(splitConsole,/radial-gradient\(ellipse at 100% 0%,color-mix\(in srgb,var\(--accent\) 24%,var\(--paper\)\)/)
console.log('Weather gradient and compact contents passed')
assert(splitConsole.includes('width: 34px;\n  height: 34px;\n  border-radius: 50%;'))
assert(splitConsole.includes('transform: translate(-50%,-50%) scale(.91)'))
assert.match(splitConsole,/#alertBtn.active,\.masthead-alertBtn.active\)\s*\{\s*background: transparent/)
console.log('Round press and selected states passed with keyboard focus preserved')

const tiltJs=await (await get('/tilt-shine.js')).text()
const tiltCss=await (await get('/tilt-shine.css')).text()
assert.doesNotMatch(html,/id="tiltShine"/)
assert.match(tiltCss,/nav.filters > button.filter.active::before/)
assert.match(tiltCss,/prefers-reduced-motion: no-preference/)
assert.match(tiltCss,/mask-composite:exclude/)
assert(tiltCss.includes('var(--tilt-rim-glint) border-box'))
const runTilt=async(permission)=>{
 const events={},documentEvents={},properties=new Map(),classes=new Set()
 let requested=0,called=0,callback,stamp=0,reduceChange
 const motion={matches:false,addEventListener:(name,fn)=>{reduceChange=fn}}
 const step=()=>{const fn=callback;callback=null;stamp+=16.7;fn?.(stamp)}
 const context={
  document:{documentElement:{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},style:{setProperty:(k,v)=>properties.set(k,v),removeProperty:k=>properties.delete(k)}},body:{classList:{contains:()=>false}},hidden:false,addEventListener:(k,v)=>{documentEvents[k]=v},removeEventListener:k=>delete documentEvents[k]},
  window:{isSecureContext:true,DeviceOrientationEvent:{requestPermission:async()=>{requested++;return permission}},addEventListener:(k,v)=>{called++;events[k]=v},removeEventListener:k=>delete events[k]},
  matchMedia:()=>motion,MutationObserver:class{observe(){}},requestAnimationFrame:cb=>{callback=cb;return 2},cancelAnimationFrame(){callback=null},setTimeout:()=>1,clearTimeout(){}
 }
 readerVm.runInNewContext(tiltJs,context)
 assert.equal(requested,0);assert.equal(called,0)
 assert(classes.has('tilt-shine-live'),'static glint is on without a settings toggle')
 const navigationTap={isTrusted:true,target:{closest:()=>true}}
 await documentEvents.click({...navigationTap,isTrusted:false})
 await documentEvents.click({...navigationTap,target:{closest:()=>false}})
 assert.equal(requested,0)
 await documentEvents.click(navigationTap)
 assert.equal(requested,1)
 assert.equal(documentEvents.click,undefined)
 if(permission==='granted'){
  events.deviceorientation({beta:40,gamma:5});step()
  assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  events.deviceorientation({beta:41,gamma:6});step()
  assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  events.deviceorientation({beta:47,gamma:18});step()
  assert.equal(properties.get('--tilt-shine-x'),'60.4%')
  const tilt=(beta,gamma)=>{events.deviceorientation({beta,gamma});for(let i=0;i<60;i++)step()}
  tilt(40,62)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%')
  tilt(40,89)
  tilt(140,-89)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','hold through equivalent Euler branch')
  tilt(100,-12)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','ignore a discontinuous sensor sample')
  context.document.hidden=true;documentEvents.visibilitychange()
  context.document.hidden=false;documentEvents.visibilitychange()
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','hold when resuming visibility')
  tilt(40,60);tilt(40,20)
  assert.equal(properties.get('--tilt-shine-x'),'62.0%','release only on tilting back')

  assert(classes.has('tilt-shine-live'))
  motion.matches=true;reduceChange()
  assert.equal(events.deviceorientation,undefined);assert(!classes.has('tilt-shine-live'))
 }else{assert.equal(called,0);assert(classes.has('tilt-shine-live'))}
}
await runTilt('granted');await runTilt('denied')
console.log('Default glint follows permitted tilt; denial and Reduce Motion work')

const dailyFocusJs=await (await get('/local-tools.js')).text()
const dailyFocusCss=await (await get('/local-tools.css')).text()
assert(dailyFocusJs.includes("title.id='dailyToolTitle';title.tabIndex=-1;title.setAttribute('autofocus','')"))
assert(dailyFocusJs.includes('if(!dialog.open){dialog.showModal();title.focus({preventScroll:true})}'))
assert(dailyFocusCss.includes('#dailyTools #dailyToolTitle:focus{outline:none}'))
assert(dailyFocusCss.includes('#dailyTools :focus-visible{outline:2px solid'))
console.log('Daily Report opens focused on its heading, with keyboard focus rings preserved')
