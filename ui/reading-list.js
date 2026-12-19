;(()=>{
 if(!fullAppPreview)return
 const B=(label,action,cls='')=>{const b=node('button',label,cls);b.type='button';b.addEventListener('click',action);return b}
 const E=(tag,text='',cls='')=>node(tag,text,cls)
 const savedKey='localPulseReadingList004';let saved=[],selectedStory=null
 try{const value=JSON.parse(localStorage.getItem(savedKey)||'[]');if(Array.isArray(value))saved=value.filter(s=>s&&typeof s.title==='string'&&safeOriginalArticle(s.url)).slice(0,80)}catch{}
 const savedId=s=>safeOriginalArticle(s?.url)
 const onList=s=>saved.some(row=>row.url===savedId(s))
 const panel=E('dialog','','page signal-saved');panel.id='signalSaved';panel.setAttribute('aria-labelledby','signalSavedTitle')
 const panelHead=E('header','','signal-sheet-head'),savedTitle=E('h1','Reading list');savedTitle.id='signalSavedTitle'
 const close=B('Close',()=>panel.close(),'signal-secondary');close.autofocus=true;panelHead.append(savedTitle,close)
 const note=E('p','Saved on this device. Saves the link and a short excerpt, not a full offline copy.','signal-caption'), savedItems=E('div','','signal-saved-rows')
 const savedStatus=E('p','','signal-caption');savedStatus.setAttribute('role','status')
 panel.append(panelHead,note,savedStatus,savedItems);document.body.append(panel)
 pinNavigationInsidePage(panel)
 function persist(next){
  try{localStorage.setItem(savedKey,JSON.stringify(next));saved=next;return true}
  catch{toast('Could not save on this device.');return false}
 }
 function updateSaved(){
  savedItems.replaceChildren();savedStatus.textContent=saved.length?saved.length+' saved '+(saved.length===1?'story':'stories'):''
  if(!saved.length){savedItems.append(E('p','Nothing saved yet. Open any readable story and choose Save story.','signal-empty'));return}
  for(const story of saved){
   const row=E('article','','signal-saved-row'),copy=E('div')
   const open=B(story.title,()=>{closeNavigationPage(panel);openStory(story,{fromFeed:true})},'signal-story-button')
   copy.append(open,E('p',story.source||'Publisher','signal-caption'))
   const remove=B('Remove',()=>{if(!persist(saved.filter(s=>s.url!==story.url)))return;updateSaved();syncSave();(savedItems.querySelector('button')||close).focus()},'signal-secondary')
   remove.setAttribute('aria-label','Remove '+story.title);row.append(copy,remove);savedItems.append(row)
  }
 }
 function showSaved(page=null,trigger=null){
  if(panel.open)return
  panel.returnPage=page
  panel.returnTrigger=trigger
  updateSaved();panel.showModal()
 }
 panel.addEventListener('close',()=>{
  const {returnPage,returnTrigger}=panel
  panel.returnPage=panel.returnTrigger=null
  if(returnPage?.open)returnTrigger?.focus({preventScroll:true})
 })
 document.addEventListener('pulse:reading-list-open',e=>showSaved(e.detail.page,e.detail.trigger))
 const readerSave=B('Save story',()=>{
  const url=savedId(selectedStory);if(!url)return
  if(onList(selectedStory)){if(!persist(saved.filter(s=>s.url!==url)))return;toast('Removed from your reading list.')}
  else{
   const {title,source,category,time,publisher,body}=selectedStory
   const excerpt=typeof body==='string'?body.trim().slice(0,240):''
   if(!persist([{url,title,source,category,time,publisher,body:excerpt},...saved].slice(0,80)))return
   toast('Saved to your reading list.')
  }
  syncSave()
 },'signal-save-story')
 readerSave.hidden=true
 $('articleCredit').after(readerSave)
 function syncSave(){const saved=onList(selectedStory);readerSave.hidden=!savedId(selectedStory)||!!selectedStory?.sample;readerSave.textContent=saved?'Saved · Remove':'Save story';readerSave.setAttribute('aria-pressed',String(saved))}
 document.addEventListener('pulse:story-open',e=>{selectedStory=e.detail.story;syncSave()})

 const quick=$('readingListBtn')
 quick.addEventListener('click',()=>showSaved())
 quick.hidden=false
})()
