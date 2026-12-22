let openArticleKey='', articleRun=0, readerRequest, readerReturn, pendingReaderTrigger
const readerOpenStatus=node('div','','reader-opening-status')
readerOpenStatus.setAttribute('role','status');readerOpenStatus.hidden=true
document.body.append(readerOpenStatus)
function setReaderOpening(show){
 readerOpenStatus.hidden=!show
 readerOpenStatus.textContent=show?'Opening article…':''
}
const readerFeedScope=()=>JSON.stringify([prefs.lat,prefs.lon,prefs.radius,filter,source,typeof localPulseNewsEdition==='string'?localPulseNewsEdition:'local'])
function captureReaderReturn(story,trigger){
 const list=trigger?.closest('#feed,#worldNews,#mySportsNews')
 if(!list||!trigger.isConnected)return null
 return {list:list.id,key:feedStoryKey(story),scope:readerFeedScope(),top:trigger.getBoundingClientRect().top,focus:document.documentElement.dataset.feedInput!=='pointer'}
}
function restoreReaderReturn(anchor,run){
 if(!anchor)return
 requestAnimationFrame(()=>{
  if(run!==articleRun||$('reader').open||anchor.scope!==readerFeedScope())return
  const list=$(anchor.list);if(!list||list.hidden)return
  const trigger=[...list.querySelectorAll('button[data-story-key]')].find(x=>x.dataset.storyKey===anchor.key)
  if(!trigger||!trigger.getClientRects().length){
   if(anchor.focus){if(list.getClientRects().length){if(!list.hasAttribute('tabindex'))list.tabIndex=-1;list.focus({preventScroll:true})}}
   return
  }
  if(anchor.focus)trigger.focus({preventScroll:true})
  const shift=trigger.getBoundingClientRect().top-anchor.top
  if(Math.abs(shift)>1)window.scrollBy({top:shift,behavior:'instant'})
 })
}
let votes=new Map()
try{votes=new Map(JSON.parse(localStorage.getItem('localPulseReactions')||'[]'))}catch{}
const emoji=[['❤️','Heart'],['💔','Broken heart'],['👍','Thumbs up'],['👎','Thumbs down'],['💩','Poop'],['😮','Surprised'],['😢','Sad'],['😂','Laugh'],['🔥','Fire']]
function reactionStates(){
 const voted=votes.get(openArticleKey)
 put('reactBtn',voted?voted+(fullAppPreview?' React':' Reaction'):'♡ React')
 for(const b of $('reactions').children)b.setAttribute('aria-pressed',String(b.textContent===voted))
}
function showReactions(show){
 $('reactions').hidden=!show;$('reactBtn').setAttribute('aria-expanded',String(show))
}
$('reactBtn').onclick=()=>showReactions($('reactions').hidden)
for(const [glyph,label] of emoji){
 const b=node('button',glyph);b.type='button';b.setAttribute('aria-label',label)
 b.onclick=()=>{
  if(votes.get(openArticleKey)===glyph)votes.delete(openArticleKey)
  else votes.set(openArticleKey,glyph)
  while(votes.size>300)votes.delete(votes.keys().next().value)
  try{localStorage.setItem('localPulseReactions',JSON.stringify([...votes]))}catch{}
  reactionStates();showReactions(false);$('reactBtn').focus()
 }
 $('reactions').append(b)
}
function usablePhotoWidth(width,height){
 return Number.isFinite(width)&&Number.isFinite(height)?Math.max(0,Math.min(width,height*16/9)):0
}
function articlePicture(src,run=articleRun,onSmall){
 if(typeof src!=='string'||(!/^https:\/\//.test(src)&&src!=='/quiet-library.jpg'))return
 const region=$('articlePicture')
 if([...region.querySelectorAll('img')].some(img=>img.getAttribute('src')===src))return
 const img=node('img','');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer'
 img.onload=()=>{
  if(run!==articleRun||!$('reader').open)return
  const candidate=usablePhotoWidth(img.naturalWidth,img.naturalHeight), existing=region.firstElementChild
  const existingWidth=existing?usablePhotoWidth(existing.naturalWidth,existing.naturalHeight):0
  if(!candidate||(existingWidth&&candidate<existingWidth*1.18))return
  const visible=Math.min(624,Math.max(300,$('reader').clientWidth-40))
  const small=candidate<visible
  img.classList.toggle('reader-small-photo',small)
  if(small)img.style.setProperty('--reader-photo-limit',Math.floor(Math.min(visible,img.naturalWidth*1.25))+'px')
  region.replaceChildren(img)
  if(candidate<visible*1.25)onSmall?.()
 }
 img.src=src
}
function articleText(text){
 const content=typeof text==='string'?text.trim():''
 $('articleText').replaceChildren(...content.split(/\n\s*\n/).filter(Boolean).slice(0,70).map(s=>node('p',s.trim())))
}
let currentOriginalArticle=null
function safeOriginalArticle(value){
 try{const u=new URL(value);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password?u.href:null}catch{return null}
}
function makeOriginalArticleLink(){
 if(!currentOriginalArticle)return null
 const link=node('a','Open original article','reader-original-link')
 link.href=currentOriginalArticle;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';return link
}
function articleStatus(message,offerOriginal=false){
 const container=$('articleStatus');container.textContent=message
 const link=offerOriginal?makeOriginalArticleLink():null
 if(link)container.append(document.createTextNode(' '),link)
}
$('reader').addEventListener('close',()=>{
 if($('reader').open)return
 const run=++articleRun,anchor=readerReturn;readerReturn=null
 readerRequest?.abort();setReaderOpening(false);showReactions(false);restoreReaderReturn(anchor,run)
})
function usableStoryBody(body,title){
 if(typeof body!=='string'||!body.trim())return false
 const normalize=s=>String(s||'').trim().replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLocaleLowerCase()
 return normalize(body)!==normalize(title)
}
let publisherPrompt
function confirmPublisherStory(story,destination){
 if(!publisherPrompt){
  const dialog=node('dialog','','publisher-open-prompt'),heading=node('h2','Open the publisher’s website?'),description=node('p','','publisher-open-description'),actions=node('div','','publisher-open-actions')
  const cancel=node('button','Cancel'),open=node('a','Open website')
  heading.id='publisherOpenTitle';description.id='publisherOpenDescription';dialog.setAttribute('aria-labelledby',heading.id);dialog.setAttribute('aria-describedby',description.id)
  heading.tabIndex=-1;heading.autofocus=true
  cancel.type='button';cancel.onclick=()=>dialog.close()
  open.target='_blank';open.rel='noopener noreferrer';open.referrerPolicy='no-referrer'
  open.addEventListener('click',()=>dialog.close())
  actions.append(cancel,open);dialog.append(heading,description,actions);document.body.append(dialog)
  publisherPrompt={dialog,description,open}
 }
 const {dialog,description,open}=publisherPrompt
 description.textContent='This story isn’t available in the in-app reader. Continue to '+(story.source||new URL(destination).hostname)+' to read it.'
 open.href=destination
 if(!dialog.open)dialog.showModal()
}
async function loadPublisherArticle(query,signal){
 const res=await fetch('/api/article?'+new URLSearchParams(query),{signal})
 if(res.status===404)return null
 if(!res.ok)throw Error()
 return res.json()
}
async function openStory(story,{fromFeed=false,trigger=null}={}){
 const returnTo=fromFeed?captureReaderReturn(story,trigger):null
 if(fromFeed&&document.documentElement.dataset.feedInput==='pointer'&&document.activeElement===trigger)trigger.blur()
 const run=++articleRun
 pendingReaderTrigger?.removeAttribute('aria-busy');pendingReaderTrigger=null;setReaderOpening(false)
 readerRequest?.abort();readerRequest=new AbortController()
 const controller=readerRequest
 const original=story.sample?null:safeOriginalArticle(story.url)
 const publisher=story.publisher||({'KAIT 8':'kait','NEA Report':'nea','Jonesboro Right Now':'jrn'})[story.source]
 const query=story.publisher&&story.url?{id:publisher,url:story.url}:{id:publisher,title:story.title}
 const hasSource=!!publisher
 let photoRequested=false
 async function requestSharperPhoto(){
  if(photoRequested||!hasSource||story.sample||run!==articleRun)return
  photoRequested=true
  try{
   const data=await loadPublisherArticle({...query,photo:'1'},controller.signal)
   if(run===articleRun&&$('reader').open)articlePicture(data?.image,run)
  }catch{}
 }
 let prepared=null
 const verifyFirst=fullAppPreview&&fromFeed&&original&&!usableStoryBody(story.body,story.title)
 if(verifyFirst){
  if(!hasSource){confirmPublisherStory(story,original);return}
  pendingReaderTrigger=trigger;trigger?.setAttribute('aria-busy','true');setReaderOpening(true)
  const timer=setTimeout(()=>controller.abort(),9500)
  try{prepared=await loadPublisherArticle(query,controller.signal)}catch{}finally{
   clearTimeout(timer)
   if(run===articleRun){pendingReaderTrigger=null;trigger?.removeAttribute('aria-busy');setReaderOpening(false)}
   else if(trigger!==pendingReaderTrigger)trigger?.removeAttribute('aria-busy')
  }
  if(run!==articleRun)return
  if(!usableStoryBody(prepared?.body,story.title)){confirmPublisherStory(story,safeOriginalArticle(prepared?.url)||original);return}
 }
 currentOriginalArticle=original
 openArticleKey=story.url||story.source+'|'+story.title
 put('articleTitle',story.title)
 if($('readerQuietCategory'))put('readerQuietCategory',story.sample?'Community · Sample':({world:'World news',news:'Local news',government:'Government',traffic:'Traffic',public:'Community',alerts:'Weather alert'})[story.category]||'Local story')
 put('articleCredit',[story.source,Number.isFinite(story.time)?stamp(story.time):''].filter(Boolean).join(' · '))
 $('articlePicture').replaceChildren();articlePicture(story.image,run,requestSharperPhoto);articleText(story.body)
 showReactions(false);reactionStates()
 articleStatus(hasSource?'Loading publisher text…':story.body?'':'Only the headline was available from this source.',!story.body)
 document.dispatchEvent(new CustomEvent('pulse:story-open',{detail:{story}}))
 if(!$('reader').open){readerReturn=returnTo;$('reader').showModal();$('articleTitle').focus({preventScroll:true})}
 $('reader').scrollTop=0
 if(!hasSource)return
 const timeout=prepared?null:setTimeout(()=>controller.abort(),story.body?6900:9500)
 try{
  const d=prepared||await loadPublisherArticle(query,controller.signal)
  if(run!==articleRun||!$('reader').open)return
  if(!d){articleStatus(story.body?'Publisher excerpt':'Only the headline was available from this source.',!story.body);return}
  articlePicture(d.image,run,requestSharperPhoto)
  if(!story.sample&&safeOriginalArticle(d.url))currentOriginalArticle=safeOriginalArticle(d.url)
  if(d.body)articleText(d.body)
  const available=d.body||story.body
  articleStatus(available?(d.publisherDescription?'Publisher summary':d.body&&!d.excerpt?'':'Publisher excerpt'):'Only the headline was available from this source.',!available||!!d.publisherDescription)
 }catch{
  if(run===articleRun&&$('reader').open)articleStatus(story.body?'Showing the publisher excerpt.':'Publisher text is unavailable right now.',!story.body)
 }finally{clearTimeout(timeout)}
}

function publisherName(url){
 try{return ({'kait8.com':'kait','neareport.com':'nea','jonesbororightnow.com':'jrn'})[new URL(url).hostname.replace(/^www\./,'')]||''}catch{return ''}
}
