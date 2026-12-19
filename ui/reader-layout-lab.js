;(()=>{
 const reader=$('reader')
 if(!reader.classList.contains('reader-quiet'))return
 const storage='localPulseQuietLayoutV1'
 const fields=[
  {key:'headline',label:'Headline',prop:'--quiet-headline',measure:'#articleTitle',css:'fontSize',min:24,max:54,step:1,unit:'px'},
  {key:'body',label:'Body text',prop:'--quiet-body',measure:'#articleText',css:'fontSize',min:14,max:26,step:1,unit:'px'},
  {key:'line',label:'Line spacing',prop:'--quiet-line-height',measure:'#articleText',css:'lineHeight',min:1.3,max:2,step:.05,unit:''},
  {key:'side',label:'Side margins',prop:'--quiet-side',measure:'.reader-copy',css:'paddingLeft',min:12,max:36,step:1,unit:'px'},
  {key:'photo',label:'Photo height',prop:'--quiet-photo',measure:'#articlePicture img',css:'height',min:100,max:330,step:5,unit:'px'},
  {key:'radius',label:'Photo corners',prop:'--quiet-radius',measure:'#articlePicture img',css:'borderRadius',min:0,max:24,step:1,unit:'px'},
 ]
 const defaults={headline:34,body:18,line:1.6,side:20,photo:190,radius:6}
 let overrides={}
 try{
  const v=JSON.parse(localStorage.getItem(storage)||'{}')
  for(const f of fields)if(Number.isFinite(v?.[f.key])&&v[f.key]>=f.min&&v[f.key]<=f.max)overrides[f.key]=v[f.key]
 }catch{}
 const saveTune=()=>{try{localStorage.setItem(storage,JSON.stringify(overrides))}catch{}}
 const heading=reader.querySelector('.reader-top'), topActions=node('div','','quiet-lab-top-actions')
 const button=node('button','Layout','quiet-lab-toggle');button.type='button';button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','quietLab')
 if(fullAppPreview){topActions.append(button);$('articleCredit').after(topActions)}
 else{topActions.append(button,heading.querySelector('.done'));heading.append(topActions)}
 const panel=node('section','','quiet-lab');panel.id='quietLab';panel.hidden=true;panel.setAttribute('aria-labelledby','quietLabTitle')
 const title=node('h2','Reader layout');title.id='quietLabTitle'
 const help=node('p','These changes stay in this preview on this device. Body text here is the base size before Aa.')
 const grid=node('div','','quiet-lab-grid'), tools=node('div','','quiet-lab-actions')
 const reset=node('button','Reset layout'), copy=node('button','Copy values'), out=node('input',''), info=node('p','','quiet-lab-info')
 reset.type=copy.type='button';out.readOnly=true;out.type='text';out.setAttribute('aria-label','Reader layout values');out.spellcheck=false
 info.setAttribute('role','status');tools.append(copy,reset);panel.append(title,help,grid,tools,out,info);(fullAppPreview?topActions:heading).after(panel)
 const vals={}
 function snap(f,n){const raw=Math.round(Math.max(f.min,Math.min(f.max,n))/f.step)*f.step;return +raw.toFixed(f.key==='line'?2:0)}
 function measured(f){
  const el=reader.querySelector(f.measure)
  if(!el||!reader.open)return defaults[f.key]
  const style=getComputedStyle(el);let n=parseFloat(style[f.css])
  if(f.key==='body'||f.key==='line'){
   if(f.key==='body')n/=parseFloat(reader.style.getPropertyValue('--reader-scale'))||1
   else n/=parseFloat(style.fontSize)||18
  }
  return Number.isFinite(n)&&n>0?snap(f,n):defaults[f.key]
 }
 function display(f,n){return (f.key==='line'?n.toFixed(2):n)+f.unit}
 function apply(f){const n=overrides[f.key];if(n===undefined)reader.style.removeProperty(f.prop);else reader.style.setProperty(f.prop,n+f.unit)}
 function update(){
  for(const f of fields){
   const n=overrides[f.key]??measured(f), v=vals[f.key]
   v.slider.value=String(n);v.value.textContent=display(f,n);v.slider.setAttribute('aria-valuetext',display(f,n))
  }
  out.value='Quiet Read v1 · '+fields.map(f=>f.key+'='+vals[f.key].value.textContent).join(' · ')
 }
 for(const f of fields){
  const label=node('label','','quiet-lab-field'), title=node('span',f.label), v=node('output',''), slider=node('input','')
  slider.type='range';slider.min=String(f.min);slider.max=String(f.max);slider.step=String(f.step)
  slider.id='quietLab-'+f.key;label.htmlFor=slider.id;v.htmlFor=slider.id
  slider.setAttribute('aria-label',f.label)
  slider.oninput=()=>{overrides[f.key]=snap(f,Number(slider.value));apply(f);saveTune();update();info.textContent=''}
  label.append(title,v,slider);grid.append(label);vals[f.key]={slider,value:v};apply(f)
 }
 function toggle(show){panel.hidden=!show;button.setAttribute('aria-expanded',String(show));if(show)update();else info.textContent=''}
 button.onclick=()=>toggle(panel.hidden)
 reset.onclick=()=>{overrides={};fields.forEach(apply);saveTune();update();info.textContent='Layout reset to the preview defaults.'}
 copy.onclick=async()=>{
  update()
  try{await navigator.clipboard.writeText(out.value);info.textContent='Copied. Paste these values into our chat.'}
  catch{out.focus();out.select();info.textContent='Select and copy this line to share your values.'}
 }
 out.onclick=()=>out.select()
 reader.addEventListener('close',()=>toggle(false))
})()
