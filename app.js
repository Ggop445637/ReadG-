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
const {title,subtitle,status:state,year,age,cover,tags,description,chapters}=manga
document.title=title+' — ReadG'
$('.cover').src=cover
$('h1').textContent=title
$('#subtitle').textContent=subtitle
$('#meta').innerHTML='<b>'+state+'</b> · '+year+' · '+age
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
const dialog=$('dialog'), select=$('select'), range=$('input'), stage=$('#stage'), page=$('#page')
const key='readg:'+title
let c=0,p=0,newest=true,saved=false
try{
 const pos=JSON.parse(localStorage.getItem(key))
 if(pos && chapters[pos.c]?.pages[pos.p]){c=pos.c;p=pos.p;saved=true}
}catch{}
function home(){
 $('#read').innerHTML=icon('book')+(saved?'Продолжить · Глава '+(c+1):'Начать читать')
 $('#order').innerHTML=icon('sort')+(newest?'Сначала новые':'Сначала старые')
 $('#rows').replaceChildren()
 chapters.forEach(({pages,name,date},i)=>{
  const row=document.createElement('button')
  row.className='row'
  row.innerHTML='<img alt="" src="'+pages[0]+'"><span>Глава '+(i+1)+'<em>'+name+'</em></span><time>'+date+'</time>'+icon('right')
  row.onclick=()=>openChapter(i,0)
  $('#rows')[newest?'prepend':'append'](row)
 })
}
home()
$('#order').onclick=()=>{newest=!newest;home()}
chapters.forEach(({name},i)=>select.add(new Option('Глава '+(i+1)+' · '+name,i)))
$('#read').onclick=()=>openChapter(c,p)
function openChapter(i,j){
 if(!dialog.open)dialog.showModal()
 show(i,j)
}
function end(){return c===chapters.length-1 && p===chapters[c].pages.length-1}
function show(i,j){
 c=i;p=j;saved=true
 try{localStorage.setItem(key,JSON.stringify({c,p}))}catch{}
 stage.classList.remove('big')
 stage.scrollTo(0,0)
 select.selectedIndex=c
 const pages=chapters[c].pages
 page.src=pages[p]
 page.alt='Глава '+(c+1)+', страница '+(p+1)
 range.max=pages.length
 range.value=p+1
 $('output').textContent=(p+1)+' / '+pages.length
 $('#prev').disabled=!c&&!p
 $('#next').innerHTML=icon(end()?'check':'right')
 $('#next').ariaLabel=end()?'Завершить чтение':'Далее'
 const preload=pages[p+1]||chapters[c+1]?.pages[0]
 if(preload)new Image().src=preload
}
page.onload=()=>$('#paper').style.aspectRatio=page.naturalWidth+'/'+page.naturalHeight
function turn(d){
 if(d<0&&!c&&!p)return
 if(d>0&&end()){dialog.close();return}
 const leaf=page.cloneNode()
 leaf.removeAttribute('id')
 leaf.className='leaf'
 const j=p+d
 if(j<0)show(c-1,chapters[c-1].pages.length-1)
 else if(j>=chapters[c].pages.length)show(c+1,0)
 else show(c,j)
 $('.leaf')?.remove()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 if(d<0)leaf.src=page.src
 $('#paper').append(leaf)
 const frames=[
  {transform:'rotateY(0)',filter:'brightness(1)',opacity:1},
  {transform:'rotateY(-65deg)',filter:'brightness(.62)',opacity:1},
  {transform:'rotateY(-132deg)',filter:'brightness(.28)',opacity:0}
 ]
 leaf.animate(frames,{duration:460,easing:'ease-in-out',direction:d>0?'normal':'reverse'}).onfinish=()=>leaf.remove()
}
$('#next').onclick=()=>turn(1)
$('#prev').onclick=()=>turn(-1)
$('#close').onclick=()=>dialog.close()
dialog.onclose=home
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
