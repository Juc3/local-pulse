;(()=>{
 const preview=previewQuery.get('readerPreview')||(fullAppPreview?'quiet':null)
 if(preview!=='1'&&preview!=='quiet')return
 const reader=$('reader'), bar=reader.querySelector('.reader-actions'), react=$('reactBtn'), reactions=$('reactions')
 reader.classList.add('reader-preview')
 if(preview==='quiet'){
  reader.classList.add('reader-quiet')
  const category=node('div','','reader-quiet-category');category.id='readerQuietCategory'
  $('articleTitle').before(category)
  const card=node('section','','quiet-preview-entry'), summary=node('div','Quiet Read preview','quiet-preview-title')
  const samples=node('button','Open sample article','quiet-preview-action')
  samples.type='button'
  samples.onclick=()=>openStory({
   title:'A new chapter for the local library',source:'Local Desk · Sample article',category:'public',sample:true,
   image:'/quiet-library.jpg',
   body:'The local library is set for a fresh chapter, with new spaces, updated resources, and a renewed focus on the community.\n\nThe changes aim to make it an even more welcoming place for everyone.'
  })
  card.append(summary,samples);if(!fullAppPreview)$('feed').before(card)
  if(new URLSearchParams(location.search).get('readerSample')==='1'){
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>samples.click(),{once:true})
   else samples.click()
  }
 }
 let size=100
 try{const value=Number(localStorage.getItem('localPulseReaderText'));if([90,100,110,120,130,140,150].includes(value))size=value}catch{}
 const button=(label,aria)=>{const b=node('button',label,'reader-pill');b.type='button';if(aria)b.setAttribute('aria-label',aria);return b}
 const back=button('‹ Back','Back to feed'), aa=button('Aa','Article text size'), tools=node('div','','reader-preview-tools')
 const panel=node('div','','reader-text-size'), smaller=button('A−','Decrease article text size'), bigger=button('A+','Increase article text size'), reset=button('Reset','Reset article text size'), label=node('output','','reader-size-label')
 aa.id='readerAa';back.id='readerBackBottom';panel.id='readerSizing'
 label.setAttribute('aria-live','polite')
 aa.setAttribute('aria-controls',panel.id);aa.setAttribute('aria-expanded','false')
 panel.setAttribute('role','group');panel.setAttribute('aria-label','Article text size')
 function renderSize(){reader.style.setProperty('--reader-scale',String(size/100));label.textContent=size+'%';smaller.disabled=size<=90;bigger.disabled=size>=150;reset.disabled=size===100}
 function setSize(n){size=Math.min(150,Math.max(90,n));try{localStorage.setItem('localPulseReaderText',String(size))}catch{}renderSize()}
 function showSize(show){panel.hidden=!show;aa.setAttribute('aria-expanded',String(show))}
 back.onclick=()=>reader.close()
 const quick=button('Summarize','Summarize article')
 const overview=node('dialog','','reader-quick-take'), overviewTitle=node('h2','Article summary')
 const overviewNote=node('p','','quick-take-note'), overviewList=node('ul',''), overviewDone=button('Close')
 overview.id='readerQuickTake';overviewTitle.id='readerQuickTakeTitle'
 overview.setAttribute('aria-labelledby',overviewTitle.id);overviewNote.setAttribute('role','status')
 quick.id='readerSummarize';quick.setAttribute('aria-controls',overview.id);quick.setAttribute('aria-haspopup','dialog');quick.setAttribute('aria-expanded','false')
 const overviewHeader=node('div','','quick-take-header'), overviewSheet=node('div','','quick-take-sheet')
 const overviewBack=button('‹ Back','Back to article');overviewBack.id='readerSummaryBack'
 overviewDone.setAttribute('aria-label','Close summary');overviewDone.autofocus=true
 const overviewSource=node('p','','quick-take-source');overviewSource.hidden=true
 overviewHeader.append(overviewTitle,overviewDone);overviewSheet.append(overviewHeader,overviewNote,overviewList,overviewSource)
 overview.append(overviewSheet,overviewBack)
 if(fullAppPreview)document.body.append(overview)
 let readerPosition=0
 function makeHighlights(paragraphs){
  const seen=new Set(), candidates=[]
  const headline=($('articleTitle').textContent||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  for(const para of paragraphs.slice(0,16)){
   const parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(para)].map(x=>x.segment):para.split(/(?<=[.!?])\s+/)
   for(const raw of parts){
    const line=raw.replace(/\s+/g,' ').trim(),key=line.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
    if(line.length<30||line.length>280||seen.has(key)||key===headline||/^(read more|click here|sign up|copyright|follow us|advertisement)\b/i.test(line))continue
    seen.add(key)
    const pos=candidates.length, weighted=/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|announced|opens?|closed?|scheduled|effective|deadline|until|because)\b|\b\d{1,4}\b/i.test(line)
    candidates.push({line,pos,score:Math.max(0,9-pos)+(weighted?2:0)})
   }
  }
  return candidates.sort((a,b)=>b.score-a.score).slice(0,3).sort((a,b)=>a.pos-b.pos).map(x=>x.line)
 }
 function renderOverview(){
  const status=$('articleStatus').textContent||'', stillLoading=status.includes('Loading publisher')
  const highlights=makeHighlights([...$('articleText').querySelectorAll('p')].map(p=>p.textContent))
  overviewList.replaceChildren(...highlights.map(s=>node('li',s)));overviewList.hidden=!highlights.length
  overviewNote.textContent=stillLoading?'Loading the publisher’s text. This will update when it arrives.':highlights.length?(status?'Highlights from the available excerpt. Not AI-generated.':'Highlights from the article text. Not AI-generated.'):'There isn’t enough article text to summarize.'
  const sourceLink=!stillLoading&&!highlights.length?makeOriginalArticleLink():null
  overviewSource.replaceChildren(...(sourceLink?[sourceLink]:[]));overviewSource.hidden=!sourceLink
 }
 function alignSummaryBack(){
  const box=back.getBoundingClientRect()
  if(!box.width||!box.height)return
  overview.style.setProperty('--summary-back-x',box.left+'px')
  overview.style.setProperty('--summary-back-y',box.top+'px')
  overview.style.setProperty('--summary-back-w',box.width+'px')
  overview.style.setProperty('--summary-back-h',box.height+'px')
 }
 let restoreSummaryButton=true
 function showOverview(show,restoreButton=true){
  if(!fullAppPreview)return
  if(!show){
   quick.setAttribute('aria-expanded','false')
   if(overview.open){
    restoreSummaryButton=restoreButton
    overview.close()
   }
   return
  }
  if(overview.open||!reader.open)return
  readerPosition=reader.scrollTop
  showReactions(false);showSize(false);renderOverview()
  alignSummaryBack();overview.showModal();overviewSheet.scrollTop=0;quick.setAttribute('aria-expanded','true')
 }
 quick.onclick=()=>showOverview(!overview.open)
 overviewDone.onclick=overviewBack.onclick=e=>showOverview(false,e.detail===0)
 overview.addEventListener('cancel',e=>{e.preventDefault();showOverview(false)})
 if(fullAppPreview)window.addEventListener('resize',()=>{if(overview.open)alignSummaryBack()})
 overview.addEventListener('close',()=>{
  if(overview.open)return
  quick.setAttribute('aria-expanded','false')
  if(reader.open){
   (restoreSummaryButton?quick:$('articleTitle')).focus({preventScroll:true})
   reader.scrollTop=readerPosition
  }
  restoreSummaryButton=true
 })
 const observer=new MutationObserver(()=>{if(overview.open)renderOverview()})
 if(fullAppPreview){
  observer.observe($('articleText'),{childList:true,subtree:true});observer.observe($('articleStatus'),{childList:true,subtree:true})
 }
 reader.addEventListener('close',()=>showOverview(false))
 aa.onclick=()=>{if(panel.hidden){showReactions(false);showOverview(false)}showSize(panel.hidden)}
 react.addEventListener('click',()=>{showSize(false);showOverview(false)})
 smaller.onclick=()=>setSize(size-10);bigger.onclick=()=>setSize(size+10);reset.onclick=()=>{setSize(100);aa.focus()}
 panel.append(smaller,label,bigger,reset);tools.append(back,aa,react)
 if(fullAppPreview){tools.classList.add('reader-four-tools');tools.append(quick)}
 bar.replaceChildren(panel,reactions,tools)
 reader.addEventListener('close',()=>showSize(false))
 showOverview(false)
 showSize(false);renderSize()
})()
