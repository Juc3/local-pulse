import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import worker,{miles,parse,merge,localEvents,inferEventSport,sportsTicketLink,sportsStoryMatches} from './dist/server/index.js'
assert(miles(35,-90,36,-90)>69)
assert(miles(35,-90,35,-90)===0)
const rss='<rss><channel><item><title>Jonesboro Road closures &amp; detours - Radio</title><link>https://news.google.com/story</link><source url="https://example.org">Radio</source><pubDate>Fri, 18 Dec 2026 05:00:00 GMT</pubDate></item></channel></rss>'
let a=parse(rss),b=parse(rss.replace('Road closures','School').replace('05:00','06:00'))
assert.equal(a[0].category,'traffic')
assert.equal(a[0].title,'Jonesboro Road closures & detours')
assert.deepEqual(merge([a,b,a]),[...b,...a])
const get=p=>worker.fetch(new Request('https://local.test'+p))
const summaryItem=text=>rss.replace('</item>',`<description><![CDATA[<p>${text}</p>]]></description><content:encoded><![CDATA[<p>Full story.</p>]]></content:encoded></item>`)
const nonBmp='🌦'
assert.equal(parse(summaryItem(nonBmp.repeat(320)),'Radio')[0].body,nonBmp.repeat(320))
assert.equal(parse(summaryItem(nonBmp.repeat(321)),'Radio')[0].body,nonBmp.repeat(318)+'…')
assert.equal(parse(summaryItem(nonBmp.repeat(321)),'Radio','https://news.google.com/story')[0].body,'Full story.')
for(const [path,type,cache] of [
 ['/fonts/literata.woff2','font/woff2','private, max-age=86400'],
 ['/icons/apple-touch-icon.png','image/png','no-cache']
]){
 const asset=await get(path)
 assert.equal(asset.headers.get('content-type'),type)
 assert.equal(asset.headers.get('cache-control'),cache)
 assert.deepEqual(Buffer.from(await asset.arrayBuffer()),await readFile(new URL('./ui'+path,import.meta.url)))
}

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

assert.ok(html.includes('Version '+JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8')).version),'displayed version matches package.json')
assert.doesNotMatch(html,/Version 0\.0\.3/)
assert.match(await (await get('/local-tools.css')).text(), /#eventsPreview \.ev-card/)

const eventUi=await (await get('/events-preview.js')).text()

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


for(const path of ['reader-layout-lab.js','preview-area.js','feed-fonts.js','feed-fonts.css','feed-fonts-angular.css']){
 assert(!html.includes('src="'+path)&&!html.includes('href="'+path))
 assert.equal((await get('/'+path)).status,404)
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
assert.match(summaryBackScript,/overviewDone.onclick=overviewBack.onclick=e=>showOverview\(false,e.detail===0\)/)
assert.match(summaryBackScript,/reader.scrollTop=readerPosition/)
assert.match(await (await get('/reader-preview.css')).text(),/#readerSummaryBack\{position:absolute/)
const summaryCss=await (await get('/reader-preview.css')).text()
assert(summaryCss.includes(':active:not(#readerSummarize)'))
assert(summaryCss.includes('#readerSummarize[aria-expanded=false]:focus{outline:none}'))
const summaryCloser=summaryBackScript.slice(summaryBackScript.indexOf('let restoreSummaryButton='),summaryBackScript.indexOf(' const observer='))
let summaryExpanded='true',focused='',closeCalls=0
const closeHandlers={}
const mockQuick={setAttribute:(key,value)=>{summaryExpanded=value},focus:()=>{focused='button'}}
const mockReader={open:true,scrollTop:0}
const mockOverview={open:true,close(){assert.equal(summaryExpanded,'false');this.open=false;closeCalls++;closeHandlers.close()},addEventListener:(name,fn)=>{closeHandlers[name]=fn}}
const mockDone={},mockBack={}
readerVm.runInNewContext(summaryCloser,{
 quick:mockQuick,overview:mockOverview,overviewDone:mockDone,overviewBack:mockBack,
 reader:mockReader,readerPosition:180,fullAppPreview:true,window:{addEventListener(){}},
 $:()=>({focus:()=>{focused='title'}})
})
mockBack.onclick({detail:1})
assert.equal(focused,'title');assert.equal(mockReader.scrollTop,180)
mockOverview.open=true;summaryExpanded='true';mockDone.onclick({detail:0})
assert.equal(focused,'button');assert.equal(closeCalls,2)
console.log('Summary Back and Close clear the selected state and preserve scroll and keyboard focus')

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
assert.match(html,/<script src="reading-list\.js(?:\?[^"]*)?"><\/script>/)
assert.match(list004,/localPulseReadingList004/)
assert.match(list004,/localStorage.setItem/)
assert.match(list004,/body.trim\(\).slice\(0,240\)/)
assert.match(await (await get('/reader.js')).text(),/pulse:story-open/)
console.log('0.0.4 device-local reading list passed')

assert.match(dockStyles,/-webkit-tap-highlight-color:transparent/)
assert.match(dockStyles,/\[data-feed-input="pointer"\][^{}]*headline-action:focus/)
assert.match(dockStyles,/headline-action:focus-visible/)
assert.match(feedTouchScript,/dataset.feedInput='pointer'/)
assert.match(dockStyles,/h3, .signal-story-button, #reader #articleTitle\{\s*-webkit-user-select:none;user-select:none;-webkit-touch-callout:none/)
assert(dockStyles.includes('#reader #articleTitle:focus,.publisher-open-prompt #publisherOpenTitle:focus{outline:none}'))
assert(html.includes('<h1 id="articleTitle" tabindex="-1" autofocus>'))
assert(feedReader.includes("document.activeElement===trigger)trigger.blur()"))
assert(feedReader.includes("$('articleTitle').focus({preventScroll:true})"))
assert(feedReader.includes('heading.tabIndex=-1;heading.autofocus=true'))
console.log('Story headings resist touch selection and preserve keyboard focus on controls')
{
const cardCode=feedTouchScript.slice(feedTouchScript.indexOf('function feedStoryTag('),feedTouchScript.indexOf('function render(){'))
const makeStoryNode=(tag,value='',className='')=>{
 const classes=new Set(className.split(' ').filter(Boolean))
 return {tag,value,classes,children:[],classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},
  append(...els){els.forEach(el=>el.parent=this);this.children.push(...els)},
  prepend(el){el.parent=this;this.children.unshift(el)},
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}}
}
const makeCard=readerVm.runInNewContext(cardCode+';feedStoryLayout',{node:makeStoryNode,stamp:()=> 'Dec 18, 7:52 PM'})
const head=makeStoryNode('h3','Fixture title')
const card=makeCard({image:'https://example.org/photo.jpg',body:'Article summary',source:'Publisher',time:1,category:'news'},head)
const [topRow,excerpt,footer]=card.children
const [photo,headline]=topRow.children
assert.equal(photo.tag,'img');assert.equal(headline,head)
assert.equal(excerpt.value,'Article summary')
assert.equal(footer.children[0].value,'Publisher · Dec 18, 7:52 PM')
assert.equal(footer.children[1].value,'news')
photo.onerror()
assert.equal(topRow.children[0],head);assert(!topRow.classes.has('has-photo'))
const textOnly=makeCard({source:'Publisher',time:1,category:'public'},makeStoryNode('h3','No photo'))
assert.equal(textOnly.children.length,2);assert.equal(textOnly.children[0].children.length,1)
assert.match(dockStyles,/feed-story-head.has-photo\{\s*display:grid;grid-template-columns:/)
assert.match(dockStyles,/feed-story-footer\{\s*display:flex;align-items:baseline;justify-content:space-between/)
console.log('Feed cards align photo and headline, then summary and right-hand tag')
}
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
const runTilt=async(permission,upright=false)=>{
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
 if(permission==='granted'&&upright){
  const send=(alpha,beta,gamma=0)=>{events.deviceorientation({alpha,beta,gamma});step()}
  send(0,86);assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  send(0,62);send(0,110);assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  send(20,88);const right=parseFloat(properties.get('--tilt-shine-x'))
  assert(right>58,'turning an upright phone moves the glint')
  send(20,65);send(20,112);assert.equal(parseFloat(properties.get('--tilt-shine-x')),right)
  send(0,88);assert.equal(properties.get('--tilt-shine-x'),'52.0%')
 }else if(permission==='granted'){
  events.deviceorientation({beta:0,gamma:5});step()
  assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  events.deviceorientation({beta:1,gamma:6});step()
  assert.equal(properties.get('--tilt-shine-x'),'52.0%')
  events.deviceorientation({beta:0,gamma:18});step()
  assert.equal(properties.get('--tilt-shine-x'),'60.4%')
  const tilt=(beta,gamma)=>{events.deviceorientation({beta,gamma});for(let i=0;i<60;i++)step()}
  tilt(0,62)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%')
  tilt(0,89)
  tilt(180,-89)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','hold through equivalent Euler branch')
  tilt(0,-12)
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','ignore a discontinuous sensor sample')
  context.document.hidden=true;documentEvents.visibilitychange()
  context.document.hidden=false;documentEvents.visibilitychange()
  assert.equal(properties.get('--tilt-shine-x'),'84.0%','hold when resuming visibility')
  tilt(0,85)
  assert.equal(properties.get('--tilt-shine-x'),'80.8%','small reverse moves away from the rim immediately')
  tilt(0,60);tilt(0,20)
  assert.equal(properties.get('--tilt-shine-x'),'32.8%','no accumulated travel beyond the rim')
  const held=properties.get('--tilt-shine-x')
  tilt(0,-70);tilt(0,-71);tilt(0,-70)
  assert.equal(properties.get('--tilt-shine-x'),held,'recalibration keeps the glint in place')
  tilt(0,-20);tilt(0,-12)
  assert(parseFloat(properties.get('--tilt-shine-x'))>parseFloat(held),'glint responds again after a sustained sensor jump')
  const xBeforeVertical=properties.get('--tilt-shine-x')
  // Physically rotate around screen x while preserving the horizontal
  // gravity component. The equivalent Euler gamma changes despite no roll.
  for(const beta of [22,48,70,-28]){
   const gamma=Math.asin(Math.sin(-12*Math.PI/180)/Math.cos(beta*Math.PI/180))*180/Math.PI
   tilt(beta,gamma)
  }
  assert.equal(properties.get('--tilt-shine-x'),xBeforeVertical)
  assert(!properties.has('--tilt-shine-y'))
  assert(classes.has('tilt-shine-live'))
  motion.matches=true;reduceChange()
  assert.equal(events.deviceorientation,undefined);assert(!classes.has('tilt-shine-live'))
 }else{assert.equal(called,0);assert(classes.has('tilt-shine-live'))}
}
await runTilt('granted');await runTilt('granted',true);await runTilt('denied')
console.log('Default glint follows permitted tilt; denial and Reduce Motion work')

const dailyFocusJs=await (await get('/local-tools.js')).text()
const dailyFocusCss=await (await get('/local-tools.css')).text()
assert(dailyFocusJs.includes("title.id='dailyToolTitle';title.tabIndex=-1;title.setAttribute('autofocus','')"))
assert(dailyFocusJs.includes('if(!dialog.open){dialog.showModal();title.focus({preventScroll:true})}'))
assert(dailyFocusCss.includes('#dailyTools #dailyToolTitle:focus{outline:none}'))
assert(dailyFocusCss.includes('#dailyTools :focus-visible{outline:2px solid'))
console.log('Daily Report opens focused on its heading, with keyboard focus rings preserved')

assert(html.indexOf('id="readingListBtn"')<html.indexOf('id="alertBtn"'))
assert(mastheadCode.includes("header.insertBefore(weather,$('readingListBtn')||$('alertBtn'))"))
assert(mastheadCode.includes("'pickArea','forecastBtn','readingListBtn','settingsBtn','alertBtn'"))
assert(mastheadCode.includes("new CustomEvent('pulse:reading-list-open',{detail:{page,trigger:copy}})"))
assert(mastheadCode.includes('if(underlying?.open)underlying.close()'))
assert(list004.includes('if(returnPage?.open)returnTrigger?.focus({preventScroll:true})'))
assert(list004.includes("quick.addEventListener('click',()=>showSaved())"))
assert(list004.includes('quick.hidden=false'))
assert(splitConsole.includes('grid-template-columns:minmax(0,1fr) auto repeat(3,40px)'))
assert(tiltCss.includes('#readingListBtn'))
console.log('All tabs share the Reading List book between Weather and Alerts')

const settingsFocusScript=await (await get('/views.js')).text()
assert(html.includes('aria-labelledby="settingsTitle"'))
assert(html.includes('<h1 id="settingsTitle" tabindex="-1" autofocus>Settings</h1>'))
assert.match(settingsFocusScript,/settings.showModal\(\)\s*\$\('settingsTitle'\)\.focus\(\{preventScroll:true\}\)/)
assert(splitConsole.includes('#settings #settingsTitle:focus{outline:none}'))
console.log('Settings opens on its heading instead of highlighting My Location')

const weatherFocusScript=await (await get('/weather-station.js')).text()
assert(html.includes('id="weather" class="page" aria-labelledby="weatherTitle"'))
assert(html.includes('<h1 id="weatherTitle" tabindex="-1" autofocus>Weather Station</h1>'))
assert(weatherFocusScript.includes('view.showModal();title.focus({preventScroll:true})'))
assert(splitConsole.includes('#weather #weatherTitle:focus{outline:none}'))
console.log('Weather opens on its heading without highlighting a header control')
for(const id of ['settingsAreaTitle','settingsAppearanceTitle','settingsFeedTitle','settingsSourcesTitle']){
 assert(html.includes('aria-labelledby="'+id+'"'))
}
for(const id of ['themes','fontPicker','settingsArea','displayMode','tempUnit','size','compact','motion','options','reset']){
 assert.equal(html.split('id="'+id+'"').length,2)
}
assert(splitConsole.includes('#settings .settings-group{'))
assert(settingsFocusScript.includes("'settings-swatch'"))
console.log('Settings uses themed groups and retains existing controls')

assert(dockStyles.includes('--ev-coin-base:var(--head)'))
assert.match(dockStyles,/button\[aria-pressed=true\]\s*\{\s*--ev-coin-base:var\(--accent\)/)
assert(tiltCss.includes('#eventsPreview .ev-filters.ev-icon-chips > button'))
assert(tiltCss.includes('var(--tilt-rim-glint) border-box,var(--ev-coin-edge) border-box'))
assert(tiltJs.includes('#eventsPreview .ev-icon-chips > button'))
console.log('Both Events filter rows share the header gradient and tilt rim')

assert.match(eventUi,/const listingIcons=\{\s+community:.*\s+music:/)
assert(eventUi.includes('tag.prepend(chipIcon(e.type,listingIcons[e.type]))'))
assert(eventUi.includes('tag.prepend(restaurantMark(e.title))'))
assert(eventUi.includes("image.onload=()=>{image.hidden=false;fallback.remove()}"))
assert(eventUi.includes('image.onerror=()=>image.remove()'))
assert(eventUi.includes("image.referrerPolicy='no-referrer'"))
assert(eventUi.includes("'tropical smoothie cafe'")&&eventUi.includes("'walk on s sports bistreaux'"))
console.log('Event category icons and verified-brand restaurant logo fallbacks passed')

const sportsFixtureNow=Date.parse('2026-12-19T00:00:00Z')
const ticketCities=[
 ['Jonesboro',35.8423,-90.7043,/georgia southern/i,'1B00654FDB2E67C7','local'],
 ['Paragould',36.0584,-90.4973,/crowley/i,'1B00654FDB3367D3','drive'],
 ['Memphis',35.1495,-90.0490,/fisk/i,'WBK8','local']
]
for(const [label,lat,lon,title,ticketId,zone] of ticketCities){
 const data=await localEvents(lat,lon,15,sportsFixtureNow)
 const row=data.events.find(e=>title.test(e.title)&&e.type==='sports')
 assert(row?.ticketUrl?.endsWith('/'+ticketId),label+' has the matching ticket link')
 assert.equal(row?.zone,zone,label+' coverage zone')
 assert(data.events.filter(e=>e.type!=='sports').every(e=>!e.ticketUrl))
}
const noTicketCity=await localEvents(39.7392,-104.9903,15,sportsFixtureNow)
assert.equal(noTicketCity.events.length,0)
assert.equal(sportsTicketLink({type:'result',start:sportsFixtureNow+10000,market:'jonesboro',listedTickets:'https://www.ticketmaster.com/event/1B00654FDB2E67C7'},sportsFixtureNow),null)
assert.equal(sportsTicketLink({type:'sports',start:sportsFixtureNow-1000,hasTime:true,market:'jonesboro',listedTickets:'https://www.ticketmaster.com/event/1B00654FDB2E67C7'},sportsFixtureNow),null)
assert.equal(sportsTicketLink({type:'sports',start:sportsFixtureNow+10000,hasTime:true,market:'jonesboro',listedTickets:'https://lookalike.example/event/1B00654FDB2E67C7'},sportsFixtureNow),null)
assert(eventUi.includes("if(e.type==='sports'&&e.ticketUrl)"))
console.log('Horizontal glint and location ticket coverage passed: Jonesboro, Paragould, Memphis, Denver')

assert(eventUi.includes("['nearest','Restaurants Near Me']"))
assert.doesNotMatch(eventUi,/Top rated|ratingsDesign|restaurant-reviews/)
const beforeNearbyFetch=global.fetch
let osmMode='data',osmRequests=0
global.fetch=async url=>{
 if(!String(url).startsWith('https://overpass.openstreetmap.fr/'))return beforeNearbyFetch(url)
 osmRequests++
 assert(!String(url).includes('35.8423'),'exact user coordinate not forwarded')
 if(osmMode==='error')return new Response('',{status:503})
 return Response.json({elements:osmMode==='empty'?[]:[
  {type:'node',id:10,lat:35.852,lon:-90.705,tags:{name:'Further cafe',amenity:'restaurant'}},
  {type:'way',id:11,center:{lat:35.843,lon:-90.703},tags:{name:'Closer place',amenity:'restaurant','addr:street':'Main Street','addr:housenumber':'10',website:'https://restaurant.example/order','delivery:website':'https://www.doordash.com/store/fixture'}},
  {type:'node',id:12,lat:35.84301,lon:-90.703,tags:{name:'Closer place',amenity:'restaurant'}},
  {type:'node',id:13,lat:36.30,lon:-90.705,tags:{name:'Outside radius',amenity:'restaurant'}},
  {type:'node',id:14,lat:35.84,lon:-90.705,tags:{name:'Not a restaurant',amenity:'library'}}
 ]})
}
const nearRequest=(lat,lon)=>get('/api/restaurants-nearby?lat='+lat+'&lon='+lon+'&radius=10')
let mapped=await (await nearRequest(35.8423,-90.7043)).json()
assert.deepEqual(mapped.places.map(x=>x.name),['Closer place','Further cafe'])
assert.equal(mapped.places[0].address,'10 Main Street')
assert(mapped.places.every(place=>!Object.hasOwn(place,'deliveryOptions')))
assert.equal(mapped.miles,5)
assert.equal(mapped.attribution,'https://www.openstreetmap.org/copyright')
await nearRequest(35.8429,-90.7046);assert.equal(osmRequests,1)
osmMode='empty';mapped=await (await nearRequest(35.1495,-90.0490)).json()
assert.deepEqual(mapped.places,[])
osmMode='error';assert.equal((await nearRequest(39.7392,-104.9903)).status,503)
global.fetch=beforeNearbyFetch
console.log('Nearby restaurant distance ordering, privacy, cache, empty and failure states passed')

assert.doesNotMatch(eventUi,/Delivery Options|ev-delivery|deliveryOptions/)
console.log('Restaurant cards no longer offer delivery or external ordering')

const restoreSportsFetch=global.fetch
const newest=new Date().toUTCString()
const fakeSportsNews=(title,slug)=>'<item><title>'+title+'</title><link>https://publisher.example/'+slug+'</link><pubDate>'+newest+'</pubDate><source>Fixture Sports</source></item>'
global.fetch=async url=>{
 const u=new URL(url)
 if(u.hostname!=='news.google.com')return restoreSportsFetch(url)
 const q=u.searchParams.get('q')
 const rows=q.includes('Grizzlies')?[
  fakeSportsNews('Memphis Grizzlies preview','memphis'),
  fakeSportsNews('NBA: Memphis Grizzlies preview','shared'),
  fakeSportsNews('Grizzly bears spotted in Montana','unrelated')
 ]:[fakeSportsNews('NBA: Memphis Grizzlies preview','shared'),fakeSportsNews('NBA schedules announced','nba')]
 return new Response('<rss><channel>'+rows.join('')+'</channel></rss>')
}
const personal=await (await get('/api/my-sports-news?topic=Memphis%20Grizzlies&topic=NBA')).json()
assert.equal(personal.stories.length,3)
assert(personal.stories.some(s=>s.topics.includes('NBA')&&s.topics.includes('Memphis Grizzlies')))
assert(!personal.stories.some(s=>s.url.endsWith('/unrelated')))
assert.equal((await get('/api/my-sports-news?topic=site%3Aexample.org')).status,400)
assert(!sportsStoryMatches('A woman training at the gym',['NBA']))
assert(sportsStoryMatches('WNBA teams, NBA schedules',['NBA']))
global.fetch=restoreSportsFetch
assert(eventUi.includes("localSports=button('Local Sports'),mineSports=button('My Sports')"))
assert.match(html,/<script src="my-sports\.js(?:\?[^"]*)?"><\/script>/)
const mySportsUI=await (await get('/my-sports.js')).text()
assert(mySportsUI.includes('localStorage.setItem(store,JSON.stringify(following))'))
assert(mySportsUI.includes('Follow this exact phrase as a custom sports topic'))
assert((await get('/sports-topics.json')).ok)
console.log('My Sports follows: exact headline matching, per-topic attribution and deduplication passed')

assert(tiltCss.includes('var(--accent) 57%'))
assert(tiltCss.includes('var(--accent) 78%'))
assert.doesNotMatch(tiltCss,/#fff[258e]/i)
console.log('Glare face and rim use darker shades of the active theme')

assert(eventUi.includes("directions(x.lat+','+x.lon,x.name,true)"))
assert(eventUi.includes("options.classList.add('ev-side-panel')"))
assert(dockStyles.includes('body:not(.reduce) #eventsPreview .ev-side-panel:not([hidden])'))
assert.match(dockStyles,/navigation-open-right [^;]+/)
assert(eventUi.includes("if(e.key!=='Escape'||options.hidden)return"))
console.log('Restaurant directions still open right and restore focus on Escape')


assert.doesNotMatch(eventUi,/Glow preview|Events layout values/)
const glowStyles=await (await get('/local-tools.css')).text()
assert(glowStyles.includes('var(--debug-glow-accent,10.15%)'))
assert(glowStyles.includes('var(--debug-glow-depth,7%)'))
assert(splitConsole.includes('var(--debug-glow-settings,2.8%)'))
console.log('Public shared glow is 35% with the debug editor omitted')
const appControlGlow=await (await get('/control-glow.css')).text()
assert((await (await get('/')).text()).includes('/control-glow.css?v=004-controls'))
assert(appControlGlow.includes('box-shadow:var(--home-control-glow)'))
assert(appControlGlow.includes('.reader-actions'))
assert(appControlGlow.includes('nav.filters > button.filter svg'))
assert.match(appControlGlow,/\.headline-action\s*\{\s*box-shadow:none/)
console.log('App-wide control glow uses the theme and leaves article titles unchanged')


assert.doesNotMatch(dockStyles,/is-opening-story|edge-feed-|\.feed-card(?:[:.#][^{} ]*)?:active/)
assert.doesNotMatch(feedReader,/showStoryOpening|is-opening-story/)
assert.doesNotMatch(await (await get('/reader-preview.css')).text(),/headline-action\[aria-busy=true\]/)
assert.match(dockStyles,/headline-action:focus-visible/)
assert.match(dockStyles,/-webkit-tap-highlight-color:transparent/)
assert.match(dockStyles,/animation:nightStoryEnter/)
console.log('Article cards no longer highlight on tap, hold, or scroll; reader transition and keyboard focus remain')

const station=await (await get('/weather-station.js')).text()
const stationCss=await (await get('/weather-station.css')).text()
assert.match(html,/<script src="weather-station\.js\?v=004-forecast-details/)
assert.doesNotMatch(html,/id="radar"|weather-layer-atlas\.js|weather-radar-first\.js/)
assert.match(stationCss,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
assert.match(stationCss,/repeating-conic-gradient/)
const weatherFixture={
 current:{temperature_2m:54,weather_code:61,is_day:1,apparent_temperature:52,time:'2026-12-18T10:00',wind_direction_10m:45,wind_speed_10m:8,relative_humidity_2m:92},
 hourly:{time:['2026-12-18T10:00','2026-12-18T11:00'],temperature_2m:[54,56],weather_code:[61,61],is_day:[1,1],precipitation_probability:[80,70],dew_point_2m:[50],visibility:[16093.44],pressure_msl:[1020],wind_gusts_10m:[15],uv_index:[2.3],cloud_cover:[85]},
 hourly_units:{visibility:'m'},
 daily:{time:['2026-12-18','2026-12-19'],sunrise:['2026-12-18T07:04'],sunset:['2026-12-18T16:49'],temperature_2m_max:[58,60],temperature_2m_min:[50,46],rain_sum:[.28],showers_sum:[.07],weather_code:[61,3],precipitation_probability_max:[80,10]}
}
const keepAtmosphereFetch=global.fetch
global.fetch=async url=>{
 const q=new URL(url).searchParams
 assert.equal(q.get('precipitation_unit'),'inch')
 assert.equal(q.get('forecast_days'),'7')
 for(const field of ['relative_humidity_2m','wind_direction_10m','apparent_temperature'])assert(q.get('current').split(',').includes(field))
 for(const field of ['rain_sum','showers_sum'])assert(q.get('daily').split(',').includes(field))
 return Response.json(weatherFixture)
}
const stationResponse=await worker.fetch(appReq('/api/atmosphere'),{})
assert.equal(stationResponse.status,200)
const stationData=await stationResponse.json()
global.fetch=keepAtmosphereFetch
function stationNode(tag,text='',cls=''){
 return {tag,textContent:text,cls,children:[],styles:{},attributes:{},dataset:{},hooks:{},classList:{add(){},contains:()=>true},
  setAttribute(k,v){this.attributes[k]=v},style:{setProperty(){}},before(e){this.inserted??=[];this.inserted.push(e)},
  append(...es){this.children.push(...es)},replaceChildren(...es){this.children=es},addEventListener(k,v){this.hooks[k]=v},
  contains(el){return !!el&&(this===el||this.children.some(n=>n.contains?.(el)))},
  querySelector(selector){
   return this.children.flatMap(li=>li.children).find(n=>n.tag==='button'&&(selector.includes('aria-pressed')?n.attributes['aria-pressed']==='true':false))||null
  },click(){this.onclick?.()}}
}
const wsElements=Object.fromEntries(['weather','forecastBtn','weatherTitle','weatherPlace','weatherContent','temperature','weatherCondition','tempUnit'].map(id=>[id,stationNode('div')]))
wsElements.temperature.textContent='54°F';wsElements.weatherCondition.textContent='Light rain'
wsElements.weatherTitle.textContent='Weather Station'
wsElements.weather.showModal=()=>{wsElements.weather.open=true};wsElements.weatherTitle.focus=()=>{}
const wsForecastCalls=[]
let wsResponse=stationData
readerVm.runInNewContext(station,{
 $:id=>wsElements[id],fullAppPreview:true,has:()=>true,node:stationNode,currentF:54,
 temp:f=>Math.round(f)+'°F',prefs:{lat:35.8435,lon:-90.7044,radius:25},
 AbortController,URLSearchParams,setTimeout,clearTimeout,fetch:async url=>{
  wsForecastCalls.push(url)
  return url.startsWith('/api/')?new Response(null,{status:503}):Response.json(wsResponse)
 },
 document:{addEventListener(){},createTextNode:x=>stationNode('text',x),createElementNS:(_,tag)=>stationNode(tag)}
})
assert.equal(wsElements.weatherTitle.textContent,'Weather Station')
assert.equal(wsElements.weatherContent.children[0].cls,'ws-dashboard')
assert.equal(wsElements.weatherContent.children[1].attributes['aria-label'],'7-day forecast')
wsElements.forecastBtn.onclick()
await new Promise(setImmediate)
const [stationHero,stationMetrics,hourSection]=wsElements.weatherContent.children[0].children
const stationHours=hourSection.children[1]
const [,weeklySection,daylightSection,moreSection]=wsElements.weatherContent.children
assert.equal(stationHero.children[1].children[0].children[0].textContent,'54°')
assert.equal(stationMetrics.children[0].children[1].children[1].textContent,'NE')
assert.equal(stationMetrics.children[1].children[1].textContent,'92%')
assert.equal(stationMetrics.children[2].children[1].textContent,'0.35″')
assert.equal(stationMetrics.children[3].children[1].textContent,'52°')
assert.equal(stationHours.children.length,2)
assert.equal(weeklySection.children[1].children.length,2)
assert.equal(daylightSection.children[1].children[0].children[1].textContent,'7:04 AM')
assert.equal(moreSection.children[1].children.length,6)
const hourChoice=stationHours.children[0].children[0], hourPreview=hourSection.children[2]
assert.equal(hourChoice.children[3].textContent,'80%')
assert.equal(hourChoice.attributes['aria-pressed'],'false')
hourChoice.click()
assert.equal(hourChoice.attributes['aria-pressed'],'true')
assert.match(hourPreview.children[0].textContent,/Forecast · 10:00 AM local/)
assert.match(hourPreview.children[1].textContent,/80% rain chance/)
stationHours.children[1].children[0].click()
assert.equal(hourChoice.attributes['aria-pressed'],'false')
assert.equal(stationHours.children[1].children[0].attributes['aria-pressed'],'true')
assert.equal(stationHero.children[1].children[0].children[0].textContent,'54°','preview does not change current weather')
assert.equal(wsForecastCalls.length,1,'hour preview reuses a single forecast')
const directForecast=new URL(wsForecastCalls[0])
assert.equal(directForecast.hostname,'api.open-meteo.com')
assert.equal(directForecast.searchParams.get('latitude'),'35.84')
assert.equal(directForecast.searchParams.get('longitude'),'-90.70')
assert.equal(directForecast.searchParams.get('forecast_days'),'7')
assert.match(weeklySection.children[2].textContent,/Open-Meteo/)
assert.match(wsElements.weatherContent.children[0].children[3].children[0].textContent,/2026-12-18 10:00/)
assert.equal(wsElements.weather.dataset.wsSky,'rain')
const stationRefresh=wsElements.weatherContent.children[0].children[3].children[1]
for(const [code,sky] of [[0,'clear'],[2,'partly'],[3,'cloud'],[45,'fog'],[51,'drizzle'],[56,'ice'],[61,'rain'],[65,'heavy-rain'],[80,'showers'],[71,'snow'],[85,'snow-showers'],[86,'heavy-snow'],[95,'storm'],[96,'hail']]){
 for(const [hour,isDay,phase] of [['07:10',1,'morning'],['14:00',1,'afternoon'],['16:15',1,'evening'],['17:05',0,'evening'],['22:10',0,'night']]){
  wsResponse={...stationData,current:{...stationData.current,time:'2026-12-18T'+hour,weather_code:code,is_day:isDay}}
  await stationRefresh.onclick()
  assert.equal(wsElements.weather.dataset.wsSky,sky)
  assert.equal(wsElements.weather.dataset.wsPhase,phase)
  assert.equal(wsElements.weatherContent.children[1],weeklySection)
 }
}
wsResponse={...stationData,current:{...stationData.current,weather_code:null}}
await stationRefresh.onclick()
assert.equal(wsElements.weather.dataset.wsSky,undefined)
assert.equal(wsElements.weather.dataset.wsPhase,undefined)
assert.match(stationCss,/prefers-reduced-motion:no-preference/)
assert.match(stationCss,/ws-sky-lightning/)
assert.match(stationCss,/pointer-events:none;background:var\(--ws-sky-texture\)/)
console.log('Weather Station renders hourly chance, temperature ranges, daylight and forecast details with no radar')

const mainSportMerge=readerVm.runInNewContext(feedTouchScript.slice(feedTouchScript.indexOf('function mergeFollowedSports'),feedTouchScript.indexOf('function render(){'))+';mergeFollowedSports')
const sportsLocal={title:'Grizzlies win at home',url:'https://publisher.example/local',category:'news'}
const sportsExtra={title:'Grizzlies prepare for Saturday',url:'https://publisher.example/sports',category:'sports'}
const resultSports=mainSportMerge([sportsLocal],[{...sportsLocal,title:'Grizzlies win at home!',url:'https://news.example/support'},sportsExtra,{...sportsExtra,title:'Other headline'}])
assert.equal(resultSports.length,2)
assert.equal(resultSports[0],sportsLocal)
assert.equal(resultSports[1],sportsExtra)
assert.match(feedTouchScript,/const showFollowed=filter==='all'&&!source/)
assert.match(feedTouchScript,/sports:'My Sports'/)
const mainFollows=new Map([['localPulseMySportsV004','["Memphis Grizzlies"]']]),mainListeners=new Map(),mainRows=[],mainQueries=[]
const mainContext={
 localStorage:{getItem:key=>mainFollows.get(key),setItem:(key,value)=>mainFollows.set(key,value)},
 document:{addEventListener:(key,fn)=>mainListeners.set(key,fn)},filter:'all',
 setFollowedSports:rows=>mainRows.push(rows),AbortSignal,URLSearchParams,fetch:async url=>{
  mainQueries.push(url);return Response.json({stories:[sportsExtra],topics:[]})
 }
}
const sportCore=readerVm.runInNewContext(mySportsUI.replace('return {mount}','return {mount,toggle}')+';mySports',mainContext)
mainListeners.get('DOMContentLoaded')()
await new Promise(setImmediate)
assert.equal(mainQueries.length,1)
assert.match(mainQueries[0],/topic=Memphis\+Grizzlies/)
assert.equal(mainRows.at(-1)[0].title,sportsExtra.title)
mainListeners.get('pulse:feed-render')()
assert.equal(mainQueries.length,1)
sportCore.toggle('Memphis Grizzlies')
assert.equal(mainRows.at(-1).length,0)
assert.equal(mainQueries.length,1)
console.log('Main Feed uses existing sports follows, removes duplicates, and clears unfollowed stories')

const localSourceJs=(await (await get('/app.js')).text())
const localSourceFn=readerVm.runInNewContext(localSourceJs.slice(localSourceJs.indexOf('const localPublisherAreas='),localSourceJs.indexOf('async function scan()'))+';publishersFor')
assert.equal(localSourceFn({lat:30.628,lon:-96.3344,radius:25,city:'College Station',state:'Texas'}).map(x=>x[0]).join(','),'kbtx,wtaw')
assert.equal(localSourceFn({lat:30.67,lon:-96.37,radius:25,city:'',state:''}).map(x=>x[0]).join(','),'kbtx,wtaw')
assert.equal(localSourceFn({lat:35.77,lon:-91.64,radius:25,city:'Batesville',state:'Arkansas'}).map(x=>x[0]).join(','),'wrn')
assert.equal(localSourceFn({lat:35.15,lon:-90.05,radius:25,city:'Memphis',state:'Tennessee'}).map(x=>x[0]).join(','),'wreg,wmc')
assert.equal(localSourceFn({lat:39.7392,lon:-104.9903,radius:25,city:'Denver',state:'Colorado'}).map(x=>x[0]).join(','),'dvt,cpr')
assert.equal(localSourceFn({lat:38.6254,lon:-90.19,radius:25,city:'Saint Louis',state:'Missouri'}).map(x=>x[0]).join(','),'ksdk,kmov,stlpr')
assert.equal(localSourceFn({lat:38.65,lon:-90.4,radius:25,city:'',state:''}).map(x=>x[0]).join(','),'ksdk,kmov,stlpr')
assert.equal(localSourceFn({lat:43.4,lon:-84.61,radius:25,city:'Saint Louis',state:'Michigan'}).length,0)
assert.equal(localSourceFn({lat:44.98,lon:-93.27,radius:25,city:'Minneapolis',state:'Minnesota'}).length,0)
assert.match(localSourceJs,/Location saved, but news sources didn’t respond/)
assert.match(localSourceJs,/Search again/)
const restoreLocalRSS=global.fetch
const localFetches=[]
global.fetch=async (url)=>{
 const source=new URL(url).hostname
 localFetches.push(source)
 return new Response('<rss><channel><item><title>City council holds public meeting</title><link>https://'+source+'/local/fixture</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>')
}
for(const [id,name] of [['kbtx','KBTX'],['wtaw','WTAW'],['wrn','White River Now'],['wreg','WREG'],['wmc','Action News 5'],['dvt','Denverite'],['cpr','Colorado Public Radio'],['ksdk','KSDK 5 On Your Side'],['kmov','First Alert 4'],['stlpr','St. Louis Public Radio']]){
 const response=await get('/api/publisher?id='+id)
 assert.equal(response.status,200)
 const payload=await response.json()
 assert.equal(payload.items[0].publisher,id)
 assert.equal(payload.items[0].source,name)
}
global.fetch=restoreLocalRSS
assert.equal(localFetches.join(','),'www.kbtx.com,wtaw.com,www.whiterivernow.com,wreg.com,www.actionnews5.com,denverite.com,www.cpr.org,www.ksdk.com,www.firstalert4.com,www.stlpr.org')
console.log('Named regional providers bypass the general news lookup and remain confined to their markets')


const nextFixture=new Date(Date.now()+86400000).toISOString().slice(0,10)+'T19:00:00-06:00'
const csCalendarRows=[
 {title:'Campus arts concert',location:'College Station auditorium',url:'https://calendar.tamu.edu/kamu-community/event/1',location_latitude:30.62,location_longitude:-96.34,date_iso:nextFixture,date_time:'7:00 pm'},
 {title:'Local museum',location:'Museum, Bryan, TX 77802',url:'https://calendar.tamu.edu/kamu-community/event/2',date_iso:nextFixture,is_all_day:1},
 {title:'Not near selected city',location:'Galveston campus, Galveston, TX',url:'https://calendar.tamu.edu/kamu-community/event/3',date_iso:nextFixture},
 {title:'Canceled nearby',is_canceled:1,location:'College Station, Texas',url:'https://calendar.tamu.edu/kamu-community/event/4',date_iso:nextFixture},
 {title:'Wrong source',location:'College Station, Texas',url:'https://example.org/event',date_iso:nextFixture}
]
const saveEventFetch=global.fetch
const checkedEventHosts=[]
const bcsDay=nextFixture.slice(0,10).replaceAll('-','')
let failKamu=true
global.fetch=async url=>{
 const parsed=new URL(url);checkedEventHosts.push(parsed.hostname)
 if(parsed.hostname==='tockify.com')return new Response(['BEGIN:VCALENDAR','BEGIN:VEVENT','DTSTART;TZID=America/Chicago:'+bcsDay+'T190000','SUMMARY:Library program','LOCATION:Ringer Library, College Station, TX','URL:https://tockify.com/bcslibrary/detail/1/2','END:VEVENT','END:VCALENDAR'].join('\r\n'))
 if(parsed.hostname==='www.destinationbryan.com')return new Response('unavailable',{status:503})
 if(parsed.hostname==='www.botanicgardens.org')return new Response('unavailable',{status:503})
 if(parsed.hostname==='www.denvergov.org')return new Response('unavailable',{status:503})
 assert.equal(parsed.hostname,'calendar.tamu.edu')
 assert.equal(decodeURIComponent(parsed.pathname),'/live/json/events/group/KAMU Community Calendar')
 return failKamu?new Response('Timed out',{status:503}):Response.json(csCalendarRows)
}
const csBackup=await (await get('/api/news-agent?kind=events&lat=30.628&lon=-96.3344&radius=25')).json()
assert.deepEqual(csBackup.events.map(e=>e.title),['Library program'])
assert.equal(csBackup.localCalendars,3)
assert.equal(csBackup.localCalendarsReached,1)
assert.equal(csBackup.limited,true)
failKamu=false
const csEvents=await (await get('/api/news-agent?kind=events&lat=30.628&lon=-96.3344&radius=25')).json()
csEvents.events=csEvents.events.filter(e=>e.source==='KAMU Community Calendar')
assert.equal(csEvents.events.length,2)
assert.equal(csEvents.events[0].city,'College Station, TX')
assert.equal(csEvents.events[0].type,'music')
assert.equal(csEvents.events[0].zone,'local')
assert.equal(csEvents.events[0].distanceKind,'venue, straight line')
assert.equal(csEvents.events[1].city,'Bryan, TX')
assert.equal(csEvents.events[1].hasTime,false)
assert(csEvents.sources.some(s=>s.name==='KAMU Community Calendar'&&s.status==='connected'))
assert(csEvents.sources.some(s=>s.url==='https://visit.cstx.gov/events/'))
const csUncovered=await (await get('/api/news-agent?kind=events&lat=39.7392&lon=-104.9903&radius=25')).json()
assert.deepEqual(csUncovered.events,[]);assert.equal(csUncovered.localCalendars,2);assert.equal(csUncovered.localCalendarsReached,0)
assert.deepEqual(checkedEventHosts.sort(),['api.analog.host','api.analog.host','api.analog.host','calendar.tamu.edu','calendar.tamu.edu','tockify.com','www.destinationbryan.com','www.destinationbryan.com','www.denvergov.org','www.botanicgardens.org'].sort())
global.fetch=saveEventFetch
assert(eventUi.includes("api('news-agent',{kind:'events',...selected})"))
assert.match(eventUi,/key===areaKey\(\)&&detail.open/)
console.log('Events switch to independent library listings when KAMU fails and reject out-of-area results')

const countyNewsFetch=global.fetch
let countyLookups=0, directRequests=0
global.fetch=async (url,opts)=>{
 const u=new URL(url)
 if(u.hostname==='geocoding.geo.census.gov'){
  countyLookups++
  assert.equal(u.searchParams.get('x'),'-122.33')
  return Response.json({result:{geographies:{Counties:[{GEOID:'53033',NAME:'King County'}]}}})
 }
 assert(u.hostname.endsWith('.com')||u.hostname.endsWith('.org')||u.hostname.endsWith('.net'))
 assert.equal(opts.redirect,'error')
 directRequests++
 return new Response('<rss><channel><item><title>Test County News from '+u.hostname+'</title><link>https://'+u.hostname+'/local/county-test</link><pubDate>'+new Date().toUTCString()+'</pubDate></item><item><title>Unrelated external redirect</title><link>https://other.example/fake</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>')
}
assert.equal((await get('/api/news-agent?kind=local-publishers')).status,400)
assert.equal(countyLookups+directRequests,0)
const seattleDirect=await (await get('/api/news-agent?kind=local-publishers&lat=47.6062&lon=-122.3321&radius=25&city=Seattle')).json()
assert.equal(seattleDirect.county,'King')
assert.equal(countyLookups,0)
assert(directRequests>0&&directRequests<=7)
assert.equal(seattleDirect.items.length,directRequests)
assert(seattleDirect.outlets.every(p=>p.status==='connected'))
assert(!seattleDirect.items.some(x=>/Unrelated/.test(x.title)))
global.fetch=countyNewsFetch
assert.match(localSourceJs,/kind:'local-publishers'/)
console.log('City outside the presets receives direct county publisher headlines with the general search absent')

const localProofFetch=global.fetch
const junkTitles=[
 ['Waimea Bay Surf Report, Surf Forecast and Surf Cams','Surfline'],
 ['Valdez Kofoed','MySpace'],
 ['AccuWeather Forecast: Chilly nights, high surf along coast through weekend','ABC7 Bay Area'],
 ['Jonesboro, Georgia police announce road closure','Atlanta News First'],
 ['Jonesboro City Council schedules public hearing','Regional Desk'],
 ['Bay, Arkansas library hosts a reading event','Regional Desk']
]
global.fetch=async url=>{
 const u=new URL(url)
 if(u.hostname==='query.wikidata.org')return Response.json({results:{bindings:[
  {placeLabel:{value:'Bay'},dist:{value:'20'},type:{value:'http://www.wikidata.org/entity/Q3957'}},
  {placeLabel:{value:'ABC7 Bay Area'},dist:{value:'1'},type:{value:'http://www.wikidata.org/entity/Q11032'},web:{value:'https://abc7news.com/'}}
 ]}})
 assert.equal(u.hostname,'news.google.com')
 return new Response('<rss><channel>'+junkTitles.map(([title,src],i)=>'<item><title>'+title+'</title><source>'+src+'</source><link>https://news.google.com/rss/articles/region-'+i+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>').join('')+'</channel></rss>')
}
const checkedLocal=await (await get('/api/news-agent?lat=35.8411&lon=-90.7077&radius=25&city=Jonesboro&state=AR')).json()
for(const [title] of junkTitles.slice(0,4))assert(!checkedLocal.items.some(x=>x.title===title),title)
for(const [title] of junkTitles.slice(4))assert(checkedLocal.items.some(x=>x.title===title),title)
global.fetch=localProofFetch
assert.match(localSourceJs,/localPulseLastLocalNewsQualifiedV2/)
console.log('Local feed rejects unrelated and wrong-state stories even in outlet-filtered results')
const restoreBroadcast=global.fetch
const broadcastRequests=[]
global.fetch=async u=>{
 const v=new URL(u);broadcastRequests.push(v.href)
 if(v.hostname==='www.kwch.com')return new Response('Provider down',{status:503})
 if(v.hostname==='www.ksn.com')return new Response('<rss><channel><item><title>Wichita library expands weekend hours</title><link>https://www.ksn.com/news/local/wichita-library-hours/</link><pubDate>'+new Date().toUTCString()+'</pubDate></item><item><title>Out-of-domain syndicated post</title><link>https://unrelated.example/news/</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>')
 return new Response('Unavailable',{status:503})
}
const marketResult=await (await get('/api/news-agent?kind=broadcast-publishers&lat=37.688&lon=-97.336&radius=25&city=Wichita&state=Kansas')).json()
assert.equal(marketResult.items.length,1)
assert.equal(marketResult.items[0].source,'KSNW')
assert(marketResult.outlets.some(x=>x.name==='KWCH'&&x.status==='unavailable'))
assert(broadcastRequests.every(x=>!x.includes('news.google.com')))
global.fetch=restoreBroadcast
console.log('Broadcast discovery: non-preset city stays local during independent broadcaster failure')
const priorMarketFetch=global.fetch
global.fetch=async u=>{
 const v=new URL(u)
 const item=(title,id)=>'<item><title>'+title+'</title><link>https://'+v.hostname+'/article/'+id+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
 if(v.hostname==='www.abc27.com')return new Response('<rss><channel>'+item('Lancaster County library expands hours','lancaster-pa')+item('Lancaster, California approves plans for new park','california')+item('Harrisburg approves school bond','harrisburg')+'</channel></rss>')
 return new Response('Unavailable',{status:503})
}
const sharedMarket=await (await get('/api/news-agent?kind=broadcast-publishers&lat=40.04&lon=-76.305&radius=25&city=Lancaster&state=Pennsylvania')).json()
assert.equal(sharedMarket.items.length,1)
assert.equal(sharedMarket.items[0].title,'Lancaster County library expands hours')
assert.equal(sharedMarket.items[0].source,'WHTM')
assert.match(await (await get('/app.js')).text(),/localPulseAreaNewsV1/)
global.fetch=priorMarketFetch
console.log('Shared-market source beyond the radius retains only stories about the selected area')
const restoreSitemapFetch=global.fetch
global.fetch=async u=>{
 const v=new URL(u)
 assert.equal(v.hostname,'www.dcnewsnow.com')
 const row=(title,link,time)=>'<url><loc>'+link+'</loc><news:news><news:title>'+title+'</news:title><news:publication_date>'+time+'</news:publication_date></news:news></url>'
 const date=new Date().toISOString(), old=new Date(Date.now()-7*86400000).toISOString()
 const xml='<urlset xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'+[
 row('Frederick city library expands hours','https://www.dcnewsnow.com/news/frederick-library/',date),
 row('Virginia bridge demolition to begin','https://www.dcnewsnow.com/news/virginia-bridge/',date),
 row('Frederick County, Virginia zoning board votes','https://www.dcnewsnow.com/news/wrong-state/',date),
 row('Frederick public meeting','https://unrelated.example/news/meeting/',date),
 row('Frederick art center reopens','https://www.dcnewsnow.com/news/old-article/',old)
 ].join('')+'</urlset>'
 return new Response(xml)
}
const sitemapResult=await (await get('/api/news-agent?kind=sitemap-publishers&lat=39.4338&lon=-77.4145&radius=25&city=Frederick&state=Maryland')).json()
assert.deepEqual(sitemapResult.items.map(x=>x.title),['Frederick city library expands hours'])
assert.equal(sitemapResult.items[0].source,'DC News Now')
global.fetch=restoreSitemapFetch
console.log('Sitemap fallback admits recent same-publisher and same-city headlines only')

const restoreConwayFetch=global.fetch
global.fetch=async url=>{
 const u=new URL(url)
 if(u.hostname==='www.kark.com')return new Response('Unavailable',{status:503})
 const item=(title,description,path)=>'<item><title>'+title+'</title><description>'+description+'</description><link>'+path+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
 if(u.hostname==='www.thecabin.net'){
  assert.equal(u.searchParams.get('f'),'rss')
  return new Response('<rss><channel>'+[
   item('Quorum court passes budget','Faulkner County approved the budget.','https://www.thecabin.net/news/budget/'),
   item('Police department hosts gathering','The Conway Police Department held its annual gathering.','https://www.thecabin.net/news/gathering/'),
   item('Statewide update','Officials in Little Rock announced changes.','https://www.thecabin.net/news/state-update/'),
   item('Conway, South Carolina opens park','','https://www.thecabin.net/news/wrong-state/'),
   item('Conway syndicated story','','https://elsewhere.example/news/conway/'),
   item('Conway sponsored content','','https://www.thecabin.net/news/sponsored/')
  ].join('')+'</channel></rss>')
 }
 if(u.hostname==='uca.edu')return new Response('<rss><channel>'+item('Conway Area Leadership Institute graduates new class','','https://uca.edu/news/leadership/')+'</channel></rss>')
 return new Response('Unavailable',{status:503})
}
const conwayRoute='/api/news-agent?kind=sitemap-publishers&lat=35.088&lon=-92.442&radius=25&city='
const conwayNews=await (await get(conwayRoute+'Conway&state=Arkansas')).json()
assert.deepEqual(new Set(conwayNews.items.map(x=>x.title)),new Set(['Quorum court passes budget','Police department hosts gathering','Conway Area Leadership Institute graduates new class']))
assert(conwayNews.outlets.some(x=>x.name==='KARK'&&x.status==='unavailable'))
assert.equal((await (await get(conwayRoute+'Conway&state=South%20Carolina')).json()).items.length,0)
assert.equal((await (await get(conwayRoute+'Mayflower&state=Arkansas')).json()).items.length,0)
global.fetch=restoreConwayFetch
console.log('Conway direct feeds: county and city evidence accepted, wrong locality and publisher rejected')
const restoreSourceScout=global.fetch
const scoutCalls=[];const scoutQueries=[]
global.fetch=async input=>{
 const u=new URL(input)
 scoutCalls.push(u.hostname)
 if(u.hostname==='query.wikidata.org')return new Response('Unavailable',{status:503})
 if(u.hostname==='www.bing.com'){
  assert.match(u.searchParams.get('q'),/Astoria.*(?:Oregon|New York)/)
  scoutQueries.push(u.searchParams.get('q'))
  const link=target=>'http://www.bing.com/news/apiclick.aspx?url='+encodeURIComponent(target)
  if(u.searchParams.get('q').startsWith('local news channel in '))return new Response('<rss><channel><item><title>Oregon TV newsroom</title><link>'+link('https://www.kptv.com/astoria/')+'</link></item></channel></rss>')
  return new Response('<rss><channel><item><title>Astoria council approves park plans</title><link>'+link('https://dailyastorian.com/news/search-only')+'</link></item><item><title>Astoria event</title><link>'+link('https://unknown.example/unsafe')+'</link></item></channel></rss>')
 }
 if(u.hostname==='www.kptv.com'){
  assert.match(u.pathname,/\/rss\/category\/news/)
  return new Response('<rss><channel><item><title>Astoria pier reopens after maintenance</title><link>https://www.kptv.com/news/astoria-pier/</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>')
 }
 if(u.hostname==='dailyastorian.com'){
  assert.equal(u.pathname,'/feed/')
  const item=(title,id)=>'<item><title>'+title+'</title><link>https://dailyastorian.com/news/'+id+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
  return new Response('<rss><channel>'+item('Astoria library reopens after repairs','real')+item('Astoria, New York, announces street closure','wrong-state')+'</channel></rss>')
 }
 throw Error('Unexpected upstream')
}
const sourceScout=await (await get('/api/news-agent?kind=scout-publishers&lat=46.188&lon=-123.831&radius=25&city=Astoria&state=Oregon')).json()
assert.deepEqual(new Set(sourceScout.items.map(x=>x.title)),new Set(['Astoria library reopens after repairs','Astoria pier reopens after maintenance']))
for(const host of ['www.bing.com','query.wikidata.org','dailyastorian.com','www.kptv.com'])assert(scoutCalls.includes(host))
assert(!scoutCalls.includes('unknown.example'))
assert(sourceScout.coverage.checked>=2&&sourceScout.coverage.checked<=18)
assert(sourceScout.coverage.feedChecks>=sourceScout.coverage.checked)
const differentState=await (await get('/api/news-agent?kind=scout-publishers&lat=40.768&lon=-73.929&radius=25&city=Astoria&state=NY')).json()
assert.deepEqual(differentState.items,[])
assert(scoutQueries.some(q=>q==='local news channel in Astoria, Oregon')&&scoutQueries.some(q=>q==='local news channel in Astoria, New York'))
assert.match(localSourceJs,/kind:'scout-publishers'/)
global.fetch=async raw=>{
 const url=new URL(raw)
 return new Response('Publisher unavailable',{status:503})
}
const longList=await (await get('/api/news-agent?kind=scout-publishers&lat=42.3601&lon=-71.0589&radius=25&city=Boston&state=Massachusetts')).json()
assert(longList.coverage.checked>5&&longList.coverage.checked<=18,JSON.stringify(longList.coverage))
assert(longList.outlets.every(row=>row.status==='unavailable'))
global.fetch=restoreSourceScout
console.log('Scout discovers new-city publishers before pulling their original feeds and never fetches search-result URLs')

const priorCivicFetch=global.fetch
const civicCalls=[]
global.fetch=async raw=>{
 const url=new URL(raw);civicCalls.push(url.hostname)
 if(url.hostname==='geocoding.geo.census.gov')return Response.json({result:{geographies:{Counties:[{GEOID:'05045',NAME:'Faulkner County'}]}}})
 if(url.hostname!=='conwayarkansas.gov'||url.pathname!=='/feed/')return new Response('',{status:404})
 const item=(title,url,time)=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>'+new Date(time).toUTCString()+'</pubDate></item>'
 return new Response('<rss><channel>'+item('Animal control ordinance hearing','https://conwayarkansas.gov/hearing/',Date.now())+item('Old city notice','https://conwayarkansas.gov/old/',Date.now()-30*86400000)+item('Offsite title','https://elsewhere.example/conway/',Date.now())+'</channel></rss>')
}
const civicBase='/api/news-agent?kind=civic-updates&lat=35.088&lon=-92.442&radius=25&city=Conway'
const civic=await (await get(civicBase+'&state=Arkansas')).json()
assert.deepEqual(civic.items.map(x=>[x.title,x.source,x.category,x.official]),[['Animal control ordinance hearing','City of Conway','public',true]])
civicCalls.length=0
const civicOther=await (await get(civicBase+'&state=South%20Carolina')).json()
assert.equal(civicOther.items.length,0)
assert(!civicCalls.some(x=>/conwayarkansas|faulkner/.test(x)))
assert.match(localSourceJs,/Official update/)
global.fetch=priorCivicFetch
console.log('Official updates match city plus state and fail closed on cross-domain links and stale notices')

const oldRegionalFetch=global.fetch
global.fetch=async input=>{
 const u=new URL(input)
 if(u.hostname!=='www.kptv.com')return new Response('Unavailable',{status:503})
 const make=(title,path)=>'<item><title>'+title+'</title><link>'+path+'</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
 return new Response('<rss><channel>'+[
  make('Portland, Oregon opens expanded local library','https://www.kptv.com/news/library/'),
  make('Oregon updates wildfire recovery funding','https://www.kptv.com/news/wildfire/'),
  make('Portland, Maine expands bus routes','https://www.kptv.com/news/not-oregon/'),
  make('National politics update','https://www.kptv.com/news/national/update/')
 ].join('')+'</channel></rss>')
}
const fallbackRegion=await (await get('/api/news-agent?kind=regional-backup&lat=45.52&lon=-122.68&radius=25&city=Hillsboro&state=Oregon')).json()
assert.deepEqual(new Set(fallbackRegion.items.map(x=>x.regionalScope)),new Set(['Regional news','State news']))
assert.equal(fallbackRegion.items.length,2)
assert(fallbackRegion.items.every(x=>x.category==='regional'&&x.region==='Oregon'))
assert.match(localSourceJs,/!hasReportedLocal\(items\)/)
assert.match(localSourceJs,/items\.filter\(x=>x\.category!=='regional'\)/)
global.fetch=oldRegionalFetch
console.log('Regional fallback is explicit, state-scoped, and not saved as local coverage')

const oldCivicDirectoryFetch=global.fetch
global.fetch=async input=>{
 const host=new URL(input).hostname
 if(host==='conwayarkansas.gov')return new Response('<a href="/calendar.aspx?EID=42">City Calendar</a><a href="/contact/">Contact Us</a><a href="/calendar/">City Calendar</a><a href="https://elsewhere.example/contact/">Contact us</a>',{headers:{'Content-Type':'text/html'}})
 return new Response('Unavailable',{status:503})
}
const civicLinks=await (await get('/api/civic-directory?lat=35.088&lon=-92.442&radius=25&city=Conway&state=Arkansas')).json()
assert.equal(civicLinks.voting.url,'https://vote.gov/register/arkansas')
assert(civicLinks.agencies.some(x=>x.contact==='https://conwayarkansas.gov/contact/'&&x.calendar==='https://conwayarkansas.gov/calendar/'))
const conwaySC=await (await get('/api/civic-directory?lat=33.84&lon=-79.05&radius=25&city=Conway&state=South%20Carolina')).json()
assert.equal(conwaySC.voting.url,'https://vote.gov/register/south-carolina')
assert(!conwaySC.agencies.some(x=>x.website.includes('arkansas')))
global.fetch=oldCivicDirectoryFetch
console.log('Government links use original city/county pages and state-specific Vote.gov')

const {runInNewContext}=await import('node:vm')
const locatedEvents=await (await get('/events-preview.js')).text()
const getDeviceRestaurants=runInNewContext(locatedEvents.split(';(()=>{')[0]+'\nrestaurantsFromDevice',{URLSearchParams,AbortSignal})
let liveRestaurantCalls=0
const usingDevice=await getDeviceRestaurants(15,{getCurrentPosition(ok,err,opts){
 assert.equal(opts.maximumAge,0)
 ok({coords:{latitude:39.73898,longitude:-104.99035}})
}},async path=>{
 liveRestaurantCalls++
 const u=new URL(path,'https://local.test')
 assert.equal(u.searchParams.get('lat'),'39.7390')
 assert.equal(u.searchParams.get('lon'),'-104.9904')
 assert.equal(u.searchParams.get('radius'),'15')
 return Response.json({places:[]})
})
assert.deepEqual(usingDevice,{places:[]})
await assert.rejects(getDeviceRestaurants(15,{getCurrentPosition(ok,err){err({code:1})}},async()=>{liveRestaurantCalls++}),e=>e.locationFailure==='denied')
assert.equal(liveRestaurantCalls,1)
console.log('Restaurants Near Me requires a fresh device fix; denied permission never searches the saved city')

const savedEventScoutFetch=global.fetch
const eventDiscoveryQueries=[]
const future=new Date(Date.now()+86400000).toISOString().replace(/\.\d+Z$/,'Z')
const calendarStamp=future.replace(/[-:]/g,'')
global.fetch=async raw=>{
 const u=new URL(raw)
 if(u.hostname==='www.bing.com'){
  eventDiscoveryQueries.push(u.searchParams.get('q'))
  return new Response('<rss><channel><item><title>Brookings Calendar</title><link>https://cityofbrookings-sd.gov/Calendar.aspx</link></item></channel></rss>')
 }
 if(u.hostname==='cityofbrookings-sd.gov'){
  if(u.pathname==='/iCalendar.aspx')return new Response('<a href="/common/modules/iCalendar/iCalendar.aspx?catID=14&amp;feed=calendar">Main Calendar</a><a href="https://untrusted.example/events.ics">Other</a>')
  return new Response('BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Library winter program\nDTSTART:'+calendarStamp+'\nLOCATION:Brookings Library\\, SD\nEND:VEVENT\nEND:VCALENDAR')
 }
 if(u.hostname==='api.analog.host'){
  return Response.json({data:{items:[
   {slug:'near-event',title:'Verified nearby event',startsAt:future,status:'scheduled',location:{mode:'in_person',country:'US',latitude:44.315,longitude:-96.8,placeName:'Local center',city:'Brookings',state:'SD'}},
   {slug:'far-event',title:'Outside the selected radius',startsAt:future,status:'scheduled',location:{mode:'in_person',country:'US',latitude:44.9,longitude:-96.8,placeName:'Far center',city:'Brookings',state:'SD'}}
  ]}})
 }
 if(u.hostname==='site.api.espn.com'){
  if(u.pathname.endsWith('/teams'))return Response.json({sports:[{leagues:[{teams:u.pathname.includes('/nba/')?[{team:{id:'99',displayName:'Brookings Verified Offseason Team',location:'Brookings',franchise:{venue:{address:{city:'Brookings',state:'SD'}}}}}]:[]}]}]})
  assert.match(u.searchParams.get('dates'),/^\d{8}$/)
  if(!u.pathname.includes('mens-college-basketball')||u.pathname.includes('womens-'))return Response.json({events:[]})
  const make=(id,city,state,status='STATUS_SCHEDULED',neutralSite=false)=>({id:String(id),name:'College home game '+id,date:future,competitions:[{neutralSite,competitors:[{homeAway:'home',team:{id:String(id),displayName:'Home Team '+id}},{homeAway:'away',team:{id:'889',displayName:'Visiting Team'}}],venue:{fullName:'Arena',address:{city,state}},status:{type:{name:status,state:'pre'}}}]})
  return Response.json({events:[make(101,'Brookings','SD'),make(102,'Brookings','OR'),make(103,'Sioux Falls','SD'),make(104,'Brookings','SD','STATUS_CANCELED'),make(105,'Brookings','SD','STATUS_SCHEDULED',true)]})
 }
 return new Response('Unavailable',{status:503})
}
const newCityEvents=await (await get('/api/news-agent?kind=events&lat=44.312&lon=-96.799&radius=25&city=Brookings&state=South%20Dakota')).json()
assert.deepEqual(newCityEvents.scout,{city:'Brookings',state:'South Dakota',calendarListings:1,sportsListings:2})
assert(newCityEvents.events.some(x=>x.title==='Library winter program'))
assert.deepEqual(newCityEvents.events.filter(x=>x.type==='sports').map(x=>x.title),['College home game 101','College home game 105'])
const separateSports=await (await get('/api/news-agent?kind=local-sports&lat=44.312&lon=-96.799&radius=25&city=Brookings&state=South%20Dakota')).json()
assert.deepEqual(new Set(separateSports.teams.filter(x=>x.association!=='NCAA school directory').map(x=>x.name)),new Set(['Home Team 101','Brookings Verified Offseason Team']))
assert(separateSports.teams.every(x=>x.homeState==='SD'))
const tinyTeamRadius=await (await get('/api/news-agent?kind=local-sports&lat=44.312&lon=-96.799&radius=1&city=Brookings&state=SD')).json()
assert.deepEqual(tinyTeamRadius.teams,separateSports.teams)
const nearByRange=await (await get('/api/news-agent?kind=nearby-events&lat=44.312&lon=-96.799&radius=5')).json()
assert(nearByRange.events.some(x=>x.title==='Verified nearby event'))
assert(!nearByRange.events.some(x=>x.title==='Outside the selected radius'))
assert(nearByRange.events.every(x=>x.zone==='local'&&x.distance<=5))
assert(eventDiscoveryQueries.includes('events near Brookings, South Dakota within 25 miles'))
assert.match(eventUi,/pulse:feed-render[^]*?void prefetchLocalSports\(\)/)
assert.match(eventUi,/kind:'local-sports',city,state/)
assert(eventDiscoveryQueries.includes('local events calendar in Brookings, South Dakota'))
assert(eventDiscoveryQueries.includes('local sports games and team schedules in Brookings, South Dakota'))
assert(newCityEvents.sources.some(x=>x.name.includes('City of Brookings')))
global.fetch=savedEventScoutFetch
console.log('Events and sports query the selected city/state and use confirmed local calendars and game venues')

const priorTeamCatalogFetch=global.fetch
global.fetch=async()=>new Response('Schedule source unavailable',{status:503})
const verifiedStl=await (await get('/api/news-agent?kind=local-sports&lat=38.63&lon=-90.20&radius=1&city=Saint%20Louis&state=Missouri')).json()
for(const name of ['St. Louis Battlehawks','St. Louis CITY SC','St. Louis Cardinals','Saint Louis Billikens · Men’s basketball'])assert(verifiedStl.teams.some(t=>t.name===name),name)
const verifiedTn=await (await get('/api/news-agent?kind=local-sports&lat=36.16&lon=-86.78&radius=3&city=Nashville&state=Tennessee')).json()
assert(!verifiedTn.teams.some(t=>t.homeCity==='Knoxville'))
for(const sport of ['football','basketball','soccer'])assert(verifiedTn.stateTeams.some(t=>t.sport===sport&&t.homeCity==='Knoxville'))
const teamCoastal=await (await get('/api/news-agent?kind=local-sports&lat=33.836&lon=-79.047&radius=25&city=Conway&state=South%20Carolina')).json()
assert(teamCoastal.teams.length>=3&&teamCoastal.teams.every(x=>x.homeState==='SC'))
const unseeded=await (await get('/api/news-agent?kind=local-sports&lat=35.20&lon=-111.65&radius=1&city=Flagstaff&state=Arizona')).json()
assert(unseeded.teams.some(x=>x.name.includes('Northern Arizona University')&&x.sport==='football'))
assert(unseeded.teams.every(x=>x.homeState==='AZ'&&x.homeCity==='Flagstaff'))
assert(unseeded.stateTeams.some(x=>x.homeState==='AZ'&&x.homeCity!=='Flagstaff'))
assert.match(eventUi,/State Teams ·/)
global.fetch=priorTeamCatalogFetch
console.log('Verified official St. Louis and Coastal Carolina teams even without games, and labeled Tennessee teams outside Knoxville')

// Run the actual Alerts script, then open the same popover as the bell.
const alertsHtml=await (await get('/')).text()
assert.match(alertsHtml, /id="alertBtn"[^>]*aria-expanded="false"/)
assert.match(alertsHtml, /src="\/?alerts-popover\.js\?v=/)
const schoolPopover=await (await get('/alerts-popover.js')).text()
const makeAlertNode=(tag,text='',cls='')=>({
 tag,textContent:text,cls,children:[],attributes:{},classList:{add(){},remove(){}},style:{setProperty(){}},isConnected:true,
 append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},
 setAttribute(key,value){this.attributes[key]=value},removeAttribute(key){delete this.attributes[key]},
 closest(){return null},getBoundingClientRect(){return {left:300,right:344,top:20,bottom:64,width:44}},
 focus(){this.focused=true},contains(child){return this===child||this.children.some(e=>e.contains(child))}
})
const schoolBell=makeAlertNode('button'), schoolBody=makeAlertNode('body'), alertHandlers={}
const schoolContext={
 $:()=>schoolBell,node:makeAlertNode,URL,alerts:[],busy:false,prefs:{},areaName:'',areaState:'',
 has:()=>Boolean(schoolContext.prefs.lat),
 document:{body:schoolBody,documentElement:{clientWidth:390},querySelectorAll:()=>[],addEventListener:(key,cb)=>{alertHandlers[key]=cb}},
 window:{innerHeight:844,addEventListener(){}}, requestAnimationFrame(){return 1}
}
runInNewContext(schoolPopover,schoolContext)
const schoolBubble=schoolBody.children[0]
const schoolPanel=schoolBubble.children[0].children[1]
const [,schoolAction,schoolCaption]=schoolPanel.children
schoolBell.onclick({detail:1})
assert.equal(schoolBubble.hidden,false)
assert.equal(schoolBell.attributes['aria-expanded'],'true')
assert.equal(schoolAction.hidden,true)
Object.assign(schoolContext.prefs,{lat:38.63,city:'St. Louis',state:'MO'})
alertHandlers['pulse:alerts-location']()
assert.equal(schoolAction.href,'https://www.slps.org/community/inclement-weather-and-emergency-guidelines')
assert.match(schoolAction.textContent,/Official guidance/)
assert.match(schoolCaption.textContent,/Check your district for current status/)
schoolContext.prefs.state='Michigan'
alertHandlers['pulse:alerts-status']({detail:'checking'})
assert.equal(new URL(schoolAction.href).searchParams.get('q'),'school district closings and delays in St. Louis, Michigan')
assert.equal(schoolAction.textContent,'Search school closures')
schoolBell.onclick({detail:1})
assert.equal(schoolBubble.hidden,true)
schoolBell.onclick({detail:0})
assert.equal(schoolBubble.hidden,false)
alertHandlers.keydown({key:'Escape',preventDefault(){},stopImmediatePropagation(){}})
assert.equal(schoolBubble.hidden,true)
assert.equal(schoolBell.focused,true)
console.log('Alerts bell opens location-specific school-closure links; verified district, same-name state, no-location, toggle and Escape passed.')
