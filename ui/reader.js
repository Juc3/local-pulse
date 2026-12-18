let openArticleKey='', articleRun=0, readerRequest
let votes=new Map()
try{votes=new Map(JSON.parse(localStorage.getItem('localPulseReactions')||'[]'))}catch{}
const emoji=[['❤️','Heart'],['💔','Broken heart'],['👍','Thumbs up'],['👎','Thumbs down'],['💩','Poop'],['😮','Surprised'],['😢','Sad'],['😂','Laugh'],['🔥','Fire']]
function reactionStates(){
 const voted=votes.get(openArticleKey)
 put('reactBtn',voted?voted+' Reaction':'♡ React')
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
function articlePicture(src){
 if(typeof src!=='string'||(!/^https:\/\//.test(src)&&src!=='/quiet-library.jpg')||$('articlePicture').firstChild?.src===src)return
 const img=node('img','');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer'
 img.onerror=()=>img.remove();img.src=src;$('articlePicture').replaceChildren(img)
}
function articleText(text){
 const content=typeof text==='string'?text.trim():''
 $('articleText').replaceChildren(...content.split(/\n\s*\n/).filter(Boolean).slice(0,70).map(s=>node('p',s.trim())))
}
$('reader').addEventListener('close',()=>{if($('reader').open)return;articleRun++;readerRequest?.abort();showReactions(false)})
async function openStory(story){
 const run=++articleRun
 readerRequest?.abort();readerRequest=new AbortController()
 openArticleKey=story.url||story.source+'|'+story.title
 put('articleTitle',story.title)
 if($('readerQuietCategory'))put('readerQuietCategory',story.sample?'Community · Sample':({news:'Local news',government:'Government',traffic:'Traffic',public:'Community',alerts:'Weather alert'})[story.category]||'Local story')
 put('articleCredit',[story.source,Number.isFinite(story.time)?stamp(story.time):''].filter(Boolean).join(' · '))
 $('articlePicture').replaceChildren();articlePicture(story.image);articleText(story.body)
 showReactions(false);reactionStates()
 const publisher=story.publisher||({'KAIT 8':'kait','NEA Report':'nea','Jonesboro Right Now':'jrn'})[story.source]
 const query=story.publisher&&story.url?{id:publisher,url:story.url}:{id:publisher,title:story.title}
 const hasSource=!!publisher
 put('articleStatus',hasSource?'Loading publisher text…':story.body?'':'Only the headline was available from this source.')
 if(!$('reader').open)$('reader').showModal()
 $('reader').scrollTop=0
 if(!hasSource)return
 const timeout=setTimeout(()=>readerRequest&&run===articleRun&&readerRequest.abort(),6900)
 try{
  const res=await fetch('/api/article?'+new URLSearchParams(query),{signal:readerRequest.signal})
  if(res.status===404){if(run===articleRun&&$('reader').open)put('articleStatus',story.body?'Publisher excerpt':'Only the headline was available from this source.');return}
  if(!res.ok)throw Error()
  const d=await res.json()
  if(run!==articleRun||!$('reader').open)return
  articlePicture(d.image)
  if(d.body)articleText(d.body)
  put('articleStatus',d.body?(d.excerpt?'Publisher excerpt':''):'Only the headline was available from this source.')
 }catch{
  if(run===articleRun&&$('reader').open)put('articleStatus',story.body?'Showing the publisher excerpt.':'Publisher text is unavailable right now.')
 }finally{clearTimeout(timeout)}
}

function publisherName(url){
 try{return ({'kait8.com':'kait','neareport.com':'nea','jonesbororightnow.com':'jrn'})[new URL(url).hostname.replace(/^www\./,'')]||''}catch{return ''}
}
