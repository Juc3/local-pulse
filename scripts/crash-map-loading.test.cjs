const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const ui=file=>fs.readFileSync(path.join(__dirname,'../ui',file),'utf8')
assert.doesNotMatch(ui('index.html'),/<(?:link|script) [^>]*leaflet[^>]*>/)
const els=new Map()
function $(id){
 if(!els.has(id))els.set(id,{id,attrs:{},hidden:id==='mapArea',setAttribute(k,v){this.attrs[k]=v},replaceChildren(){},append(){}})
 return els.get(id)
}
const assets=[],settings={builds:0,closed:0,alerts:[]}
const map={setView(){return this},on(){return this},once(){return this},getCenter(){return [1,2]},fitBounds(){},hasLayer(){return true},remove(){settings.closed++},invalidateSize(){}}
const layer={addTo(){return this},getBounds(){},clearLayers(){},on(){return this},bindPopup(){return this}}
const ctx=vm.createContext({
 document:{createElement(tag){return {tag,remove(){this.removed=true}}},querySelector(selector){assert.equal(selector,'link[href="signal.css"]');return '<signal>'},head:{insertBefore(a,b){assert.equal(b,a.tag==='link'?'<signal>':null);assets.push(a)}}},
 $,
 has:()=>true,
 prefs:{lat:1,lon:2,radius:25},
 areaName:'Jonesboro',
 areaState:'Arkansas',
 put:(id,t)=>{$(id).textContent=t},
 toast:s=>settings.alerts.push(s),
 ResizeObserver:class{observe(){}disconnect(){}},
 requestAnimationFrame:f=>f(),
 L:{map(){settings.builds++;return map},tileLayer:()=>layer,circle:()=>layer,layerGroup:()=>layer,circleMarker:()=>layer},
 api:path=>Promise.resolve(path==='locations'?{pins:[],cross:[]}:{reports:[]})
})
vm.runInContext(ui('maps.js'),ctx)
;(async()=>{
 const click=$('showMap').onclick
 assert.equal(assets.length,0)
 const failure=click()
 assert.deepEqual(assets.map(a=>a.src||a.href),['leaflet.js','leaflet.css'])
 assets[1].onload();assets[0].onerror()
 await failure
 assert.equal($('mapArea').hidden,true)
 assert.equal(settings.builds,0)
 assert.match(settings.alerts[0],/Try again/)
 assert.equal(assets[0].removed,true)
 const cancelled=click()
 assert.deepEqual(assets.map(a=>a.src||a.href),['leaflet.js','leaflet.css','leaflet.js'])
 $('year').onclick({target:$('year')})
 assert.equal($('year').attrs['aria-pressed'],true)
 await click()
 assets[2].onload()
 await cancelled
 assert.equal(settings.builds,0)
 assert.equal($('mapArea').hidden,true)
 await click()
 assert.equal(settings.builds,1)
 assert.equal(assets.length,3)
 assert.equal($('mapArea').hidden,false)
 await click()
 assert.equal(settings.closed,1)
 await click()
 assert.equal(settings.builds,2)
 assert.equal(assets.length,3)
 console.log('Startup asset omission, failed script retry without CSS refetch, filter interaction while loading, cancel and successful reopen passed.')
})().catch(e=>{console.error(e);process.exitCode=1})
