const $ = s => document.querySelector(s)
const paths = {
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
 share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M19 5 5 19',
 zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
 sort:'M3 5h11M3 11h8M3 17h5M18 5v15m-4-4 4 4 4-4',check:'M4 13l5 5L20 6'
}
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const {title,subtitle,status:state,year,country,cover,tags,description,chapters}=manga
document.title=title+' — ReadG'
$('.cover').src=cover
$('h1').textContent=title
$('#subtitle').textContent=subtitle
$('#meta').innerHTML='<b>'+state+'</b> · '+year+' · '+country
$('#tags').innerHTML=tags.map(t=>'<span>'+t+'</span>').join('')
$('p').textContent=description
$('small').textContent=chapters.length
function theme(light){
 document.documentElement.classList.toggle('light',light)
 $('#theme').innerHTML=icon(light?'moon':'sun')
}
theme(false)
$('#theme').onclick=()=>theme(!document.documentElement.classList.contains('light'))
$('#share').onclick=async()=>{
 const url=location.href.split('#')[0]
 try{
  if(navigator.share) return await navigator.share({title,url})
  await navigator.clipboard.writeText(url)
  $('#share').innerHTML=icon('check')
  setTimeout(()=>$('#share').innerHTML=icon('share'),1800)
 }catch(e){if(e.name!=='AbortError') prompt('Ссылка на мангу',url)}
}
const dialog=$('dialog'), select=$('select'), range=$('input'), stage=$('#stage')
let key='readg:'+title
let c=0,p=0,newest=true,saved=false
try{
 const pos=JSON.parse(localStorage.getItem(key))
 if(pos && chapters[pos.c]?.pages[pos.p]){c=pos.c;p=pos.p;saved=true}
}catch{}
function home(){
 $('#read').innerHTML=icon('book')+(saved?'Продолжить · Глава '+(c+1):'Начать читать')
 $('#read').disabled=!chapters[c].pages.length
 if($('#read').disabled)$('#read').textContent='Главы готовятся'
 $('#order').innerHTML=icon('sort')+(newest?'Сначала новые':'Сначала старые')
 $('#rows').replaceChildren()
 chapters.forEach(({pages,name,date,thumb},i)=>{
  const row=document.createElement('button')
  row.className='row'
  row.innerHTML='<img alt="" src="'+(thumb||pages[0]||cover)+'"><span>Глава '+(i+1)+'<em>'+name+'</em></span><time>'+date+'</time>'+icon('right')
  if(!pages.length){
   row.disabled=true
   row.innerHTML='<span>Глава '+(i+1)+'<em>Готовится к загрузке</em></span>'
  }else row.onclick=()=>openChapter(i,0)
  $('#rows')[newest?'prepend':'append'](row)
 })
}
home()
$('#order').onclick=()=>{newest=!newest;home()}
chapters.forEach(({name},i)=>select.add(new Option('Глава '+(i+1)+(name?' · '+name:''),i)))
$('#read').onclick=()=>openChapter(c,p)
function openChapter(i,j){
 if(!dialog.open)dialog.showModal()
 show(i,j)
}
const paper=$('#paper'), loading=$('#loading'), mode=$('#spread')
const cache=new Map()
let spread=false, sequence=0, count=1, displayed, timer
try{spread=localStorage.getItem('spread')==='true'}catch{}
mode.setAttribute('aria-pressed',spread)

// Keep decoded neighbours alive, but bound memory on long chapters.
function load(src){
 if(!cache.has(src)){
  const img=new Image()
  img.draggable=false
  img.decoding='async'
  img.src=src
  const ready=img.decode().then(()=>img,()=>{
   cache.delete(src)
   return null
  })
  cache.set(src,ready)
 }
 return cache.get(src)
}
function end(){return c===chapters.length-1 && p+count>=chapters[c].pages.length}
function controls(){
 select.selectedIndex=c
 const n=chapters[c].pages.length
 range.max=n
 range.value=p+1
 $('output').textContent=(p+1)+(count===2?'–'+(p+2):'')+' / '+n
 $('#prev').disabled=!c&&!p
 $('#next').innerHTML=icon(end()?'check':'right')
 $('#next').ariaLabel=end()?'Завершить чтение':'Далее'
}
const wide=img=>img.naturalWidth>img.naturalHeight
// Anchor pairs to the first portrait after each full-width illustration.
function groupStart(index,widePages){
 if(widePages.includes(index))return index
 const first=1+Math.max(-1,...widePages.filter(k=>k<index))
 return index-(index-first)%2
}
async function show(i,j,d=0){
 const token=++sequence
 const pages=chapters[i].pages
 const widePages=chapters[i].wide
 if(spread&&widePages)j=groupStart(j,widePages)
 const paired=spread&&!widePages?.includes(j)&&!widePages?.includes(j+1)
 c=i;p=j;count=paired&&j+1<pages.length?2:1
 clearTimeout(timer)
 loading.hidden=true
 timer=setTimeout(()=>{
  loading.textContent='Загрузка…'
  loading.hidden=false
 },140)
 clearTimeout(tapTimer)
 finishFlip()
 resetZoom()
 const reverse=!widePages&&d<0&&paired&&j>0
 const other=reverse?j-1:j+1
 const first=load(pages[j])
 const second=paired&&pages[other]?load(pages[other]):null
 const a=await first
 if(token!==sequence)return
 const b=a&&!wide(a)&&second?await second:null
 if(token!==sequence)return
 clearTimeout(timer)
 loading.hidden=true
 if(!a||(second&&!wide(a)&&!b)){
  loading.textContent='Ошибка загрузки · Повторить'
  loading.onclick=()=>show(i,j,d)
  loading.hidden=false
  count=1
  controls()
  return
 }
 const images=b&&!wide(b)?(reverse?[b,a]:[a,b]):[a]
 count=images.length
 if(reverse&&count===2)p--
 const sheet=document.createElement('div')
 sheet.className='sheet'
 images.forEach((img,k)=>{
  img.alt='Глава '+(i+1)+', страница '+(p+k+1)
  sheet.append(img)
 })
 finishFlip()
 const old=paper.firstElementChild
 paper.replaceChildren(sheet)
 fit(sheet)
 if(d&&old&&!reduced.matches)flip(old,sheet,d)
 displayed={c,p}
 saved=true
 try{localStorage.setItem(key,JSON.stringify(displayed))}catch{}
 controls()
 const buffer=2
 const keep=new Set(pages.slice(Math.max(0,p-buffer),p+count+buffer))
 if(p+count===pages.length&&chapters[c+1])keep.add(chapters[c+1].pages[0])
 for(const src of cache.keys())if(!keep.has(src))cache.delete(src)
 for(const src of keep)load(src)
 warmChapter(token,pages,p+count+buffer)
}
function turn(d){
 if(d<0&&!c&&!p)return
 if(d>0&&end()){
  if(displayed?.c===c&&displayed.p===p)dialog.close()
  return
 }
 const j=d<0?p-1:p+count
 if(j<0)show(c-1,chapters[c-1].pages.length-1,d)
 else if(j>=chapters[c].pages.length)show(c+1,0,d)
 else show(c,j,d)
}
mode.onclick=()=>{
 spread=!spread
 mode.setAttribute('aria-pressed',spread)
 try{localStorage.setItem('spread',spread)}catch{}
 show(c,p)
}
$('#next').onclick=()=>turn(1)
$('#prev').onclick=()=>turn(-1)
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{
 finishFlip()
 resetZoom()
 clearTimeout(tapTimer)
 cache.clear()
 sequence++
 clearTimeout(timer)
 if(displayed){c=displayed.c;p=displayed.p}
 paper.replaceChildren()
 home()
}
select.onchange=()=>show(select.selectedIndex,0)
range.oninput=()=>show(c,+range.value-1)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))

// Warm the HTTP cache one file at a time without retaining every decoded bitmap.
const warmed=new Set()
let background=Promise.resolve()
function warmChapter(token,pages,start){
 if(navigator.connection?.saveData)return
 background=background.then(async()=>{
  for(const src of pages.slice(start)){
   if(token!==sequence||!dialog.open)return
   if(cache.has(src)||warmed.has(src)||src.startsWith('blob:'))continue
   const image=new Image()
   image.fetchPriority='low'
   await new Promise(resolve=>{
    image.onload=()=>{warmed.add(src);resolve()}
    image.onerror=resolve
    image.src=src
   })
  }
 })
}
function fit(sheet){
 const ratio=Array.from(sheet.children).reduce((sum,img)=>sum+img.naturalWidth/img.naturalHeight,0)
 const height=Math.min(stage.clientHeight,stage.clientWidth/ratio)
 sheet.style.height=height+'px'
 sheet.style.width=height*ratio+'px'
}

// Reflect the turning portion across x + slope*y = edge in sheet coordinates.
let finishFlip=()=>{}
function flip(old,current,direction){
 const leaf=direction>0?old:current
 const under=direction>0?current:old
 paper.append(under,leaf)
 const back=leaf.cloneNode(true)
 back.className='fold'
 back.setAttribute('aria-hidden','true')
 paper.append(back)
 const w=leaf.offsetWidth,h=leaf.offsetHeight
 let frame
 finishFlip=()=>{
  cancelAnimationFrame(frame)
  back.remove()
  old.remove()
  current.style.clipPath=''
  current.style.filter=''
  finishFlip=()=>{}
 }
 const start=performance.now()
 function draw(now){
  const u=clamp((now-start)/510,0,1)
  const t=direction>0?u:1-u
  const k=.16*Math.sin(Math.PI*t)*Math.min(1,w/h)
  const edge=w*(1-t*t*(3-2*t))+k*h/2
  const top=edge+'px 0',bottom=(edge-k*h)+'px 100%'
  leaf.style.clipPath='polygon(0 0,'+top+','+bottom+',0 100%)'
  back.style.clipPath='polygon('+top+',100% 0,100% 100%,'+bottom+')'
  const f=2/(1+k*k)
  back.style.transform='matrix('+[1-f,-f*k,-f*k,1-f*k*k,f*edge,f*k*edge]+')'
  const angle=90+Math.atan(k)*180/Math.PI
  const stop=edge/Math.sqrt(1+k*k)
  back.style.setProperty('--shade-fold','linear-gradient('+angle+'deg,#0006 '+stop+'px,#fff9 '+(stop+24)+'px,#0002 '+(stop+100)+'px)')
  back.style.opacity=clamp((1-t)*3,0,1)
  under.style.filter='brightness('+(.72+.28*t)+')'
  if(u<1)frame=requestAnimationFrame(draw)
  else finishFlip()
 }
 draw(start)
}

let scale=1,tx=0,ty=0,tapTimer
const pointers=new Map()
function renderZoom(){
 const sheet=paper.firstElementChild
 const bound=(size,viewport)=>Math.max(0,(size*scale-viewport)/2)
 const x=bound(sheet?.offsetWidth||0,stage.clientWidth)
 const y=bound(sheet?.offsetHeight||0,stage.clientHeight)
 tx=clamp(tx,-x,x)
 ty=clamp(ty,-y,y)
 paper.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+scale+')'
 $('#zoom').textContent=Math.round(scale*100)+'%'
 $('#minus').disabled=scale<=1
 $('#plus').disabled=scale>=6
 stage.classList.toggle('enlarged',scale>1)
}
function resetZoom(){
 scale=1
 tx=ty=0
 pointers.clear()
 renderZoom()
}
function zoomTo(value,x=0,y=0,dx=0,dy=0){
 finishFlip()
 clearTimeout(tapTimer)
 const next=clamp(value,1,6)
 tx=x-(x-dx-tx)*next/scale
 ty=y-(y-dy-ty)*next/scale
 scale=next
 renderZoom()
}
function point(e){
 const r=stage.getBoundingClientRect()
 return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
}
$('#zoom').onclick=()=>zoomTo(1)
$('#plus').onclick=()=>zoomTo(scale*1.25)
$('#minus').onclick=()=>zoomTo(scale/1.25)
stage.onwheel=e=>{
 e.preventDefault()
 const {x,y}=point(e)
 zoomTo(scale*Math.exp(-e.deltaY*(e.deltaMode ? .04 : e.ctrlKey ? .012 : .002)),x,y)
}
new ResizeObserver(()=>{
 if(!dialog.open)return
 finishFlip()
 if(paper.firstElementChild)fit(paper.firstElementChild)
 renderZoom()
}).observe(stage)
dialog.onkeydown=e=>{
 if(['+','=','-','0'].includes(e.key)){
  e.preventDefault()
  zoomTo(e.key==='0'?1:scale*(e.key==='-' ? .8 : 1.25))
 }else if(['ArrowLeft','ArrowRight'].includes(e.key)&&e.target!==select){
  e.preventDefault()
  turn(e.key==='ArrowRight'?1:-1)
 }
}
function gesture(){
 const [a,b]=pointers.values()
 if(!b)return {...a,distance:0}
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)}
}
let origin,pinched,lastTap
stage.onpointerdown=e=>{
 if(e.button!==0||e.target===loading)return
 stage.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,point(e))
 if(pointers.size===1){
  origin=point(e)
  pinched=false
 }else{
  pinched=true
  clearTimeout(tapTimer)
  lastTap=null
 }
}
stage.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 const before=gesture()
 pointers.set(e.pointerId,point(e))
 const after=gesture()
 if(scale>1||before.distance){
  const factor=before.distance?after.distance/before.distance:1
  zoomTo(scale*factor,after.x,after.y,after.x-before.x,after.y-before.y)
 }
}
stage.onpointercancel=()=>pointers.clear()
stage.onpointerup=e=>{
 if(!pointers.delete(e.pointerId)||pinched)return
 const {x,y}=point(e)
 const dx=x-origin.x,dy=y-origin.y
 if(scale===1&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){
  turn(dx<0?1:-1)
  return
 }
 if(Math.hypot(dx,dy)>9)return
 const now=performance.now()
 if(lastTap&&now-lastTap.time<260&&Math.hypot(x-lastTap.x,y-lastTap.y)<36){
  zoomTo(scale>1?1:2.5,x,y)
  lastTap=null
 }else{
  lastTap={x,y,time:now}
  if(scale===1){
   clearTimeout(tapTimer)
   tapTimer=setTimeout(()=>turn(x<0?-1:1),260)
  }
 }
}

// Local author preview. No file controls on the hosted site.
if(location.protocol==='file:' || location.hash==='#import'){
 const folder=document.createElement('input')
 folder.type='file'
 folder.webkitdirectory=true
 folder.multiple=true
 const pick=document.createElement('button')
 pick.textContent='Выбрать папку главы'
 pick.style.padding='0 18px'
 pick.onclick=()=>folder.click()
 const note=document.createElement('p')
 note.style.fontSize='14px'
 $('#rows').after(pick,note)
 function display(files){
  displayed=null
  cache.clear()
  for(const src of chapters.flatMap(ch=>ch.pages))if(src.startsWith('blob:'))URL.revokeObjectURL(src)
  const pages=files.map(file=>URL.createObjectURL(file))
  chapters.splice(0,chapters.length,{name:'Моя манга',pages,date:pages.length+' стр.'})
  key='readg:local:'+files[0].name+':'+files[0].size
  c=p=0;saved=false
  try{
   const pos=JSON.parse(localStorage.getItem(key))
   if(pos && pages[pos.p]){p=pos.p;saved=true}
  }catch{}
  select.replaceChildren(new Option('Глава 1',0))
  $('small').textContent='1'
  $('.cover').src=pages[0]
  $('h1').textContent=document.title='Моя манга'
  $('#meta').textContent='Локальный просмотр'
  $('#subtitle').textContent='Глава 1'
  $('#tags').replaceChildren()
  $('.details p').textContent=pages.length+' стр.'
  $('#share').hidden=true
  $('#share').style.display=$('#order').style.display='none'
  home()
 }
 let db
 try{
  const request=indexedDB.open('ReadG-local',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('books')
  request.onsuccess=()=>{
   db=request.result
   const read=db.transaction('books').objectStore('books').get(1)
   read.onsuccess=()=>{if(read.result&&!folder.files.length)display(read.result)}
  }
 }catch{}
 folder.onchange=()=>{
  const files=Array.from(folder.files).filter(f=>/\.(jpe?g|png|webp|avif)$/i.test(f.name))
  files.sort((a,b)=>a.webkitRelativePath.localeCompare(b.webkitRelativePath,'ru',{numeric:true}))
  if(!files.length){note.textContent='В папке нет страниц JPG, PNG, WebP или AVIF.';return}
  display(files)
  openChapter(0,0)
  note.textContent='После перезапуска может потребоваться снова выбрать папку.'
  if(db){
   const tx=db.transaction('books','readwrite')
   tx.objectStore('books').put(files,1)
   tx.oncomplete=()=>note.textContent='Глава сохранена в этом браузере.'
   tx.onabort=()=>note.textContent='Глава доступна только до закрытия страницы.'
  }
 }
}
