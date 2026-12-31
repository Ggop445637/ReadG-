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
 stage.classList.remove('big')
 stage.scrollTo(0,0)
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
 paper.replaceChildren(sheet)
 if(d&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  sheet.animate([{transform:'translate3d('+d*5+'%,0,0)',opacity:.78},{transform:'translate3d(0,0,0)',opacity:1}],
   {duration:185,easing:'cubic-bezier(.2,.7,.25,1)'})
 }
 displayed={c,p}
 saved=true
 try{localStorage.setItem(key,JSON.stringify(displayed))}catch{}
 controls()
 const buffer=spread?2:1
 const keep=new Set(pages.slice(Math.max(0,p-buffer),p+count+buffer))
 if(p+count===pages.length&&chapters[c+1])keep.add(chapters[c+1].pages[0])
 for(const src of cache.keys())if(!keep.has(src))cache.delete(src)
 for(const src of keep)load(src)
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
 sequence++
 clearTimeout(timer)
 if(displayed){c=displayed.c;p=displayed.p}
 paper.replaceChildren()
 home()
}
select.onchange=()=>show(select.selectedIndex,0)
range.oninput=()=>show(c,+range.value-1)
$('#zoom').onclick=()=>{
 if(stage.classList.toggle('big'))stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)/2
}
dialog.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.target===select)return
 e.preventDefault()
 turn(e.key==='ArrowRight'?1:-1)
}
let start
stage.onpointerdown=e=>{
 start=e.isPrimary&&!stage.classList.contains('big')?e.clientX:null
}
stage.onpointercancel=()=>start=null
stage.onpointerup=e=>{
 if(start==null||window.visualViewport?.scale>1)return
 const dx=e.clientX-start
 start=null
 if(Math.abs(dx)>35)turn(dx<0?1:-1)
 else if(Math.abs(dx)<9)turn(e.clientX<innerWidth/2?-1:1)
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
