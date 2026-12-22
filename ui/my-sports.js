const mySports=(()=>{
 const store='localPulseMySportsV004'
 const E=(tag,text='',cls='')=>node(tag,text,cls)
 const normalize=text=>String(text??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 const clean=text=>/^[\p{L}\p{N} .’'&()+-]{2,70}$/u.test(text)&&/\p{L}/u.test(text)
 let following=[],catalog=null,directoryJob=null,newsJob=null,newsKey='',cache=null,cacheAt=0
 try{
  const saved=JSON.parse(localStorage.getItem(store)||'[]')
  if(Array.isArray(saved))following=[...new Set(saved.filter(v=>typeof v==='string'&&clean(v)))].slice(0,8)
 }catch{}
 const listeners=new Set()
 const signature=()=>JSON.stringify(following)
 function toggle(topic){
  const old=following.find(x=>normalize(x)===normalize(topic))
  if(!old&&following.length>=8)return 'You can follow up to eight topics. Unfollow one to add another.'
  following=old?following.filter(x=>x!==old):[...following,topic]
  let note=old?'Unfollowed '+old+'.':'Following '+topic+'.'
  try{localStorage.setItem(store,JSON.stringify(following))}catch{note+=' This change lasts for this session only.'}
  for(const redraw of listeners)redraw()
  return note
 }
 function directory(){
  if(catalog)return Promise.resolve(catalog)
  if(!directoryJob)directoryJob=fetch('/sports-topics.json',{signal:AbortSignal.timeout(6000)})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(j=>{if(!Array.isArray(j))throw Error();return catalog=j})
   .finally(()=>{directoryJob=null})
  return directoryJob
 }
 function headlines(force){
  const key=signature()
  if(!force&&cache&&newsKey===key&&Date.now()-cacheAt<120000)return Promise.resolve(cache)
  if(newsJob?.key===key)return newsJob.request
  const params=new URLSearchParams();for(const topic of following)params.append('topic',topic)
  const job={key,request:null}
  job.request=fetch('/api/my-sports-news?'+params,{cache:'no-store',signal:AbortSignal.timeout(12000)})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(data=>{if(signature()===key){newsKey=key;cache=data;cacheAt=Date.now()}return data})
   .finally(()=>{if(newsJob===job)newsJob=null})
  newsJob=job;return job.request
 }
 // Keep the main Feed on the same follow list and request cache as My Sports.
 let feedKey='',feedAttempt=0,feedJob=0
 function syncMainFeed(){
  const key=signature(), changed=key!==feedKey
  if(changed){
   feedKey=key;feedAttempt=0;feedJob++
   setFollowedSports([])
  }
  if(filter!=='all'||!following.length||feedAttempt&&Date.now()-feedAttempt<120000)return
  feedAttempt=Date.now()
  const job=++feedJob
  void headlines(false).then(data=>{
   if(job===feedJob&&key===signature()&&Array.isArray(data.stories))setFollowedSports(data.stories)
  }).catch(()=>{})
 }
 listeners.add(syncMainFeed)
 document.addEventListener('pulse:feed-render',syncMainFeed)
 document.addEventListener('DOMContentLoaded',syncMainFeed,{once:true})
 function mount(panel,active,beforeStory=()=>{}){
  const searchForm=E('form','','sports-topic-search'),input=E('input'),submit=E('button','Search')
  const searchStatus=E('p','','world-status'),results=E('div','','sports-topic-results'),follows=E('div','','sports-follows')
  const heading=E('div','','world-head'),refresh=E('button','Refresh headlines'),status=E('p','','world-status'),feed=E('div','','world-list')
  input.type='search';input.maxLength=70;input.placeholder='Team, league, or association';input.setAttribute('aria-label','Search teams, leagues, or associations')
  submit.type='submit';refresh.type='button';searchStatus.setAttribute('role','status');status.setAttribute('role','status')
  searchForm.append(input,submit);heading.append(E('h3','Followed headlines'),refresh)
  panel.append(E('p','Follow a team or league. Your choices stay on this device.'),searchForm,searchStatus,results,follows,heading,status,feed)
  let query='',searchRun=0,feedRun=0
  function resultButton(label,extra){
   const matched=following.some(x=>normalize(x)===normalize(label))
   const b=E('button',matched?'Unfollow':'Follow')
   b.type='button';b.setAttribute('aria-label',(matched?'Unfollow ':'Follow ')+label)
   b.setAttribute('aria-pressed',String(matched))
   b.onclick=()=>{searchStatus.textContent=toggle(label)}
   const row=E('div','','sports-topic-row'),copy=E('div')
   copy.append(E('strong',label));if(extra)copy.append(E('small',extra))
   row.append(copy,b);return row
  }
  async function showSearch(){
   const run=++searchRun,term=query,text=normalize(term)
   results.replaceChildren()
   if(!term)return
   let pool=[]
   try{pool=await directory()}catch{}
   if(run!==searchRun||!active())return
   const hits=pool.filter(x=>[x.label,x.group,...x.aliases].some(word=>normalize(word).includes(text)))
    .sort((a,b)=>Number(!normalize(a.label).startsWith(text))-Number(!normalize(b.label).startsWith(text))||a.label.localeCompare(b.label)).slice(0,10)
   for(const hit of hits)results.append(resultButton(hit.label,hit.group))
   if(clean(term)&&!hits.some(x=>[x.label,...x.aliases].some(v=>normalize(v)===text))){
    results.append(resultButton(term,'Follow this exact phrase as a custom sports topic'))
   }
  }
  searchForm.onsubmit=e=>{
   e.preventDefault();query=input.value.trim().replace(/\s+/g,' ');searchStatus.textContent=''
   if(!clean(query)){searchStatus.textContent='Enter a team, league, or association name.';results.replaceChildren();return}
   void showSearch()
  }
  function present(data){
   feed.replaceChildren()
   const missed=data.topics.filter(t=>!t.available).map(t=>t.topic)
   status.textContent=missed.length?'Some headlines couldn’t load: '+missed.join(', ')+'.':data.stories.length?'Recent publisher headlines for your follows.':'No recent matching headlines.'
   for(const story of data.stories){
    const article=E('article','','feed-card sports-headline'),h=E('h3'),button=E('button',story.title,'headline-action')
    button.type='button';button.dataset.storyKey=feedStoryKey(story);button.onclick=()=>{beforeStory();openStory(story,{fromFeed:true,trigger:button})}
    h.append(button);article.append(h,E('div',story.source+' · '+stamp(story.time),'feed-meta'),E('div',story.topics.join(' · '),'card-kicker'));feed.append(article)
   }
  }
  async function load(force=false){
   if(!active())return
   const run=++feedRun,key=signature()
   follows.replaceChildren(...following.map(name=>resultButton(name,'')))
   feed.replaceChildren();refresh.disabled=!following.length
   if(!following.length){status.textContent='Follow a team or league to see its headlines.';return}
   status.textContent='Checking followed sports headlines…';refresh.disabled=true
   try{const data=await headlines(force);if(run===feedRun&&active()&&key===signature())present(data)}
   catch{if(run===feedRun&&active())status.textContent='Sports headlines are unavailable. Try refreshing.'}
   finally{if(run===feedRun)refresh.disabled=false}
  }
  const sync=()=>{if(active()){void showSearch();void load()}}
  refresh.onclick=()=>load(true)
  listeners.add(sync)
  return sync
 }
 return {mount}
})()
