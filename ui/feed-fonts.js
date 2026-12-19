;(()=>{
 const choice=previewQuery.get('feedFonts')
 if(!fullAppPreview||!['1','angular'].includes(choice))return
 const angular=choice==='angular'
 if(angular){
  const fontStyles=document.createElement('link');fontStyles.rel='stylesheet';fontStyles.href='/feed-fonts-angular.css';document.head.append(fontStyles)
 }else ensureFonts()
 const fontNames=angular?['Space Grotesk','IBM Plex Sans','Barlow Semi Condensed','Chivo','Saira Semi Condensed']:['Public Sans','Inter','Source Sans 3','Manrope','Atkinson Hyperlegible Next']
 const details=angular?[
  'Sharp details and open counters. My pick for character without clutter.',
  'Precise, slightly industrial shapes with comfortable spacing.',
  'Compact news-style headlines that echo the Local Pulse wordmark.',
  'Heavy, blunt headline shapes balanced by quiet body text.',
  'Squared-off shapes with a more technical feel.'
 ]:['Crisp and balanced. My first pick across the feeds.','Compact and neutral, with clear small text.','An open, editorial feel for longer headlines.','Rounded and modern, with more personality.','Distinct letter shapes for easier scanning.']
 const feeds=[
  ['Feed','Library adds Saturday hours for the winter','The change starts next week and gives families another time to stop by.','Local desk · 2 hours ago'],
  ['News','A new grocery store is coming to the east side','The store announced its plans this week. An opening date hasn’t been confirmed.','Local news · 10:30 AM'],
  ['Government','City council posts its January meeting agenda','The agenda includes a park improvement proposal and a public comment period.','City notices · Today'],
  ['Traffic','Lane closure planned near the downtown bridge','The eastbound lane will be closed during scheduled maintenance.','Road reports · Updated today'],
  ['Events','Saturday market returns to the downtown square','Local vendors and live music are on the schedule from 10 AM to 2 PM.','This weekend · Downtown square']
 ]
 const mk=(tag,t='',cl='')=>node(tag,t,cl)
 const lab=mk('dialog','','page feed-font-lab');lab.id='feedFontLab';lab.setAttribute('aria-labelledby','feedFontLabTitle')
 const header=mk('header','','font-lab-header'),title=mk('h1',angular?'Feed fonts: more character':'Feed font comparison'),close=mk('button','Back to feed','done')
 title.id='feedFontLabTitle';close.type='button';close.onclick=()=>lab.close();header.append(title,close)
 const selector=mk('div','','font-lab-options');selector.setAttribute('role','group');selector.setAttribute('aria-label','Font options')
 const detail=mk('p','','font-lab-note');detail.setAttribute('role','status')
 const samples=mk('section','','font-lab-samples');samples.setAttribute('aria-label','Sample feed cards')
 const buttons=fontNames.map((name,i)=>{
  const button=mk('button',name);button.type='button'
  button.onclick=()=>select(i);selector.append(button);return button
 })
 function select(i){
  samples.style.setProperty('--comparison-font','"'+fontNames[i]+'",system-ui,sans-serif')
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  detail.textContent=fontNames[i]+' · '+details[i]
 }
 for(const [section,headline,summary,meta] of feeds){
  const card=mk('article','','font-lab-card')
  card.append(mk('span',section,'font-lab-section'),mk('h2',headline),mk('p',summary),mk('div',meta,'feed-meta'))
  samples.append(card)
 }
 lab.append(header,mk('p','Same sample cards, five fonts. Nothing you pick here changes your settings.','font-lab-intro'),selector,detail,samples)
 document.body.append(lab);select(0)
 lab.showModal()
})()
