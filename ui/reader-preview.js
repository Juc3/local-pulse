;(()=>{
 const preview=new URLSearchParams(location.search).get('readerPreview')
 if(preview!=='1'&&preview!=='quiet')return
 const reader=$('reader'), bar=reader.querySelector('.reader-actions'), react=$('reactBtn'), reactions=$('reactions')
 reader.classList.add('reader-preview')
 if(preview==='quiet'){
  reader.classList.add('reader-quiet')
  const category=node('div','','reader-quiet-category');category.id='readerQuietCategory'
  $('articleTitle').before(category)
  const card=node('section','','quiet-preview-entry'), summary=node('div','Quiet Read preview','quiet-preview-title')
  const samples=node('button','Open sample article','quiet-preview-action')
  const applyColors=node('button','Use app colors','quiet-preview-action')
  samples.type=applyColors.type='button'
  applyColors.setAttribute('aria-pressed','false')
  function setColors(app){
   reader.classList.toggle('reader-quiet-reference',!app)
   applyColors.textContent=app?'Use mockup colors':'Use app colors'
   applyColors.setAttribute('aria-pressed',String(app))
  }
  setColors(true)
  applyColors.onclick=()=>setColors(reader.classList.contains('reader-quiet-reference'))
  samples.onclick=()=>openStory({
   title:'A new chapter for the local library',source:'Local Desk · Sample article',category:'public',sample:true,
   image:'/quiet-library.jpg',
   body:'The local library is set for a fresh chapter, with new spaces, updated resources, and a renewed focus on the community.\n\nThe changes aim to make it an even more welcoming place for everyone.'
  })
  card.append(summary,samples,applyColors);$('feed').before(card)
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
 aa.onclick=()=>{if(panel.hidden)showReactions(false);showSize(panel.hidden)}
 react.addEventListener('click',()=>showSize(false))
 smaller.onclick=()=>setSize(size-10);bigger.onclick=()=>setSize(size+10);reset.onclick=()=>{setSize(100);aa.focus()}
 panel.append(smaller,label,bigger,reset);tools.append(back,aa,react)
 bar.replaceChildren(panel,reactions,tools)
 reader.addEventListener('close',()=>showSize(false))
 showSize(false);renderSize()
})()
