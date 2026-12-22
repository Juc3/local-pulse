;(()=>{
 if(!fullAppPreview)return
 const mk=(tag,text='',cls='')=>node(tag,text,cls)
 const nav=mk('div','','news-modes'), local=mk('button','Local'),world=mk('button','World'),sports=mk('button','My Sports'),panel=mk('section','','world-news'),sportsPanel=mk('section','','my-sports-panel')
 nav.setAttribute('role','group');nav.setAttribute('aria-label','News edition')
 panel.id='worldNews';panel.setAttribute('aria-label','World news')
 const hd=mk('div','','world-head'), title=mk('h3','World headlines'), intro=mk('p','Top stories from international newsrooms. Related coverage is grouped.')
 const status=mk('p','','world-status'),list=mk('div','','world-list'),foot=mk('details','','world-sources'),refresh=mk('button','Refresh headlines')
 status.setAttribute('role','status');refresh.type='button'
 hd.append(title,refresh);panel.append(hd,intro,status,list,foot)
 for(const b of [local,world,sports])b.type='button'
 sportsPanel.id='mySportsNews';sportsPanel.setAttribute('aria-label','Followed sports news');sportsPanel.hidden=true;sports.setAttribute('aria-controls',sportsPanel.id)
 world.setAttribute('aria-controls',panel.id);local.setAttribute('aria-controls','feed')
 nav.append(local,world,sports)
 const feed=$('feed');feed.before(nav,panel,sportsPanel)
 const syncMySports=mySports.mount(sportsPanel,()=>!sportsPanel.hidden)
 let loaded=0,pending=false,cache
 local.onclick=()=>{localPulseNewsEdition='local';sync()}
 world.onclick=()=>{localPulseNewsEdition='world';sync()}
 sports.onclick=()=>{localPulseNewsEdition='my-sports';sync()}
 refresh.onclick=()=>load(true)
 function sync(){
  const inNews=filter==='news', edition=localPulseNewsEdition
  if(inNews)put('feedTitle',newsHeading())
  nav.hidden=!inNews;panel.hidden=!inNews||edition!=='world';sportsPanel.hidden=!inNews||edition!=='my-sports';feed.hidden=inNews&&edition!=='local'
  local.setAttribute('aria-pressed',String(edition==='local'));world.setAttribute('aria-pressed',String(edition==='world'))
  sports.setAttribute('aria-pressed',String(edition==='my-sports'))
  if(!sportsPanel.hidden)syncMySports()
  if(!panel.hidden)void load()
 }
 function present(data){
  const readable=data.providers.filter(p=>p.available)
  status.textContent=readable.length?'Checked '+stamp(data.updated)+' · '+readable.length+' of '+data.providers.length+' feeds responded.':'World news sources are unavailable. Try again shortly.'
  list.replaceChildren()
  if(!data.stories.length&&readable.length)list.append(mk('p','No recent headlines returned.'))
  for(const story of data.stories){
   const article=mk('article','','feed-card'), headline=mk('h3'), action=mk('button',story.title,'headline-action');action.type='button';action.dataset.storyKey=feedStoryKey(story);action.onclick=()=>openStory(story,{fromFeed:true,trigger:action})
   article.onclick=e=>{if(!e.target.closest('button,a')&&!getSelection()?.toString())openStory(story,{fromFeed:true,trigger:action})}
   headline.append(action)
   article.append(mk('div','WORLD','card-kicker'),headline,mk('div',story.source+' · '+stamp(story.time),'feed-meta'))
   if(story.related.length){
    const more=mk('p','','world-related');more.append(document.createTextNode('Also covered by '))
    story.related.forEach((x,i)=>{
     if(i)more.append(document.createTextNode(' · '))
     const a=mk('a',x.name);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';more.append(a)
    });article.append(more)
   }
   list.append(article)
  }
  foot.replaceChildren(mk('summary','Sources and ordering'),mk('p','Recent headlines and independent coverage help determine the order. Full articles stay with their publishers.'))
  for(const s of data.providers)foot.append(mk('p',s.name+' · '+(s.available?'Responded':'Unavailable')))
 }
 async function load(force=false){
  if(panel.hidden||pending||(!force&&loaded>Date.now()-120000))return
  pending=true;refresh.disabled=true;status.textContent='Checking world news…'
  try{
   const r=await fetch('/api/world-news',{cache:'no-store',signal:AbortSignal.timeout(11000)})
   if(!r.ok)throw Error()
   cache=await r.json();loaded=Date.now();present(cache)
  }catch{
   if(cache){present(cache);status.textContent+=' Showing the last successful check.'}
   else status.textContent='World headlines are unavailable. Try refreshing.'
  }finally{pending=false;refresh.disabled=false}
 }
 document.addEventListener('pulse:feed-render',sync)
 sync()
})()
