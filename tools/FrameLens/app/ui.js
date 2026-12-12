'use strict'
const $=id=>document.getElementById(id), on=(id,fn)=>$(id).onclick=fn
let t=[],d=[],id=0,i=0,events=[],marks=[],selected=null,comparing=false,playing=false,timer,step=0
let A=null,B=null,which='A',difference=false,x=0,y=0,drag=null
let restored=null,red=new Uint8Array()
const first=e=>e.type==='疑似停帧'?e.a:e.b
const last=e=>e.end??e.b
const url=n=>api.frame?api.frame(id,n):'frame://cache/'+id+'/'+n
const shot=n=>({n,src:url(n),name:'F'+(n+1)})
const fmt=ms=>new Date(Math.round(ms)).toISOString().slice(11,23)
const tone=e=>e.type==='手动标记'?'#57e4c4':e.type==='疑似停帧'?'#eeb853':'#ff9775'
const all=()=>events.concat(marks).sort((a,b)=>a.a-b.a)
function stop(){clearTimeout(timer);const wasPlaying=playing;playing=false;$('play').textContent='▶';if(wasPlaying)window.refreshAnalysis?.()}
function source(el,s){
 if(s){if(el.getAttribute('src')!==s)el.src=s}
 else el.removeAttribute('src')
}
function transform(){
 const z=+$('zoom').value
 x=Math.min(Math.max(x,-(z-1)*$('stage').clientWidth/2),(z-1)*$('stage').clientWidth/2)
 y=Math.min(Math.max(y,-(z-1)*$('stage').clientHeight/2),(z-1)*$('stage').clientHeight/2)

 $('stage').style.cursor=z>1?'grab':'default';blend()
}
function reset(){x=y=0;$('zoom').value='1';transform()}
$('zoom').onchange=transform
$('stage').ondblclick=reset
$('stage').onpointerdown=e=>{drag=[e.clientX-x,e.clientY-y];$('stage').setPointerCapture(e.pointerId)}
$('stage').onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];transform()}}
$('stage').onlostpointercapture=()=>drag=null
let locked=false,loopRange=null
function blend(){
 const layout=difference?'diff':$('layout').value
 const wipe=comparing&&layout==='wipe'
 const side=comparing&&layout==='side'
 $('layer').classList.toggle('side',side)
 const z=+$('zoom').value
 const zoom='translate('+(side?x/2:x)+'px,'+y+'px) scale('+z+')'
 $('layer').style.transform=side?'':zoom
 for(const img of [$('base'),$('over')])img.style.transform=side?zoom:''
 $('divider').hidden=!wipe
 $('pin').classList.toggle('active',locked)
 $('pin').disabled=!t.length
 $('swap').disabled=!A||!B

 const v=+$('alpha').value
 $('left').textContent='A '+(100-v)+'%';$('right').textContent='B '+v+'%'
 $('divider').style.left=v+'%'
 const split=50+(v-50-x*100/Math.max(1,$('stage').clientWidth))/+$('zoom').value
 $('over').style.clipPath=wipe?'inset(0 0 0 '+split+'%)':''
 $('over').style.opacity=difference||!A||side||wipe?1:v/100
 if(wipe){$('left').textContent='A '+v+'%';$('right').textContent='B '+(100-v)+'%'}
 if(side||difference){$('left').textContent='A';$('right').textContent='B'}
 $('over').style.mixBlendMode=difference?'difference':'normal'
 $('alpha').disabled=difference||side
 $('alpha').hidden=side||difference
 $('diff').classList.toggle('active',difference)
}
$('alpha').oninput=blend
$('layout').onchange=()=>{difference=false;blend()}
on('swap',()=>{[A,B]=[B,A];if(B?.n!=null)i=B.n;paint()})
on('pin',()=>{locked=!locked;if(locked&&B?.n!=null)i=B.n;paint()})
$('divider').onpointerdown=e=>{e.stopPropagation();$('divider').setPointerCapture(e.pointerId)}
$('divider').onpointermove=e=>{
 if(!$('divider').hasPointerCapture(e.pointerId))return
 const r=$('stage').getBoundingClientRect()
 $('alpha').value=(e.clientX-r.x)*100/r.width;blend()
}
on('diff',()=>{difference=!difference;blend()})
function borders(){
 $('stage').classList.toggle('flagged',!comparing&&!!red[i]&&!restored?.some(e=>first(e)<=i&&i<=last(e)))
 for(const [j,el] of [...$('strip').children].entries())el.classList.toggle('flagged',!!red[Number(el.lastChild.textContent.slice(1))-1])
}
function view(){
 borders()
 $('welcome').hidden=!!t.length||comparing
 $('blend').hidden=!comparing
 $('single').classList.toggle('active',!comparing)
 $('compare').classList.toggle('active',comparing)
 source($('base'),comparing?A?.src:t.length?url(i):null)
 source($('over'),comparing?B?.src:null)
 $('tag').hidden=!t.length&&!comparing
 $('tag').textContent=comparing?'A  '+(A?.name||'待导入')+'    /    B  '+(B?.name||'待导入')+(A?.n!=null&&B?.n!=null?'   Δ '+(B.n-A.n)+' 帧 / '+(t[B.n]-t[A.n]).toFixed(2)+' ms':''):'F'+(i+1)
 for(const [side,obj] of [['A',A],['B',B]])$('set'+side).textContent=obj?.n!=null?side+' · '+obj.name:'设为 '+side
 $('setA').title=A?.name||'快捷键 A';$('setB').title=B?.name||'快捷键 B'
 if(!t.length&&!comparing)$('res').textContent=''
 blend()
}
$('base').onload=()=>{
 const a=$('base'),b=$('over')
 $('res').textContent=a.naturalWidth+' × '+a.naturalHeight+(comparing&&b.naturalWidth?' / '+b.naturalWidth+' × '+b.naturalHeight:'')
}
$('over').onload=$('base').onload
function mode(c){stop();comparing=c;if(c&&locked&&B?.n!=null)i=B.n;paint()}
on('single',()=>mode(false))
on('compare',()=>{if(t.length){A??=shot(Math.max(0,i-1));B??=shot(i||Math.min(t.length-1,1))}mode(true)})
function pair(a,b){i=b;release(A);release(B);A=shot(a);B=shot(b);difference=false;$('alpha').value=50;mode(true)}
on('pair',()=>pair(Math.max(0,i-1),i||Math.min(1,t.length-1)))
function release(obj){if(obj?.src.startsWith('blob:'))URL.revokeObjectURL(obj.src)}
function assign(side,obj){
 const old=side==='A'?A:B
 release(old)
 if(side==='A')A=obj;else B=obj
 view()
}
for(const side of ['A','B']){
 on('set'+side,()=>{stop();assign(side,shot(i));$('set'+side).textContent=side+' · F'+(i+1)})
 on('load'+side,()=>{which=side;$('picker').multiple=false;$('picker').click()})
}
on('pictures',()=>{which='both';$('picker').multiple=true;$('picker').click()})
$('picker').onchange=async e=>{
 const files=Array.from(e.target.files).slice(0,2)
 e.target.value=''
 if(!files.length)return
 for(const [k,file] of files.entries()){
  const src=URL.createObjectURL(file),test=new Image()
  test.src=src
  try{await test.decode()}catch{URL.revokeObjectURL(src);alert('无法读取图片');continue}
  assign(which==='both'?(k?'B':'A'):which,{src,name:file.name})
 }
 reset();mode(true)
}
function wave(){
 const c=$('wave'),w=c.width=c.clientWidth,h=c.height=33,ctx=c.getContext('2d')
 if(!t.length)return
 const pos=n=>Math.round(n*(w-2)/Math.max(1,t.length-1))
 ctx.fillStyle='#477075'
 for(let n=1;n<t.length;n++){
  let v=Math.min(31,2+Math.sqrt(d[n])*5)
  ctx.fillRect(pos(n),h-v,Math.max(1,w/t.length),v)
 }
 for(let e of all()){ctx.fillStyle=tone(e);ctx.fillRect(pos(first(e)),0,Math.max(3,pos(last(e))-pos(first(e))),h)}
}
window.onresize=()=>{wave();transform()}
on('wave',e=>go(Math.round(e.offsetX/$('wave').clientWidth*(t.length-1))))
function paint(){
 view()
 window.refreshAnalysis?.()
 if(!t.length)return
 $('setLo').disabled=i>hi;$('setHi').disabled=i<lo
 $('num').value=i+1;$('count').textContent='/ '+t.length;$('seek').value=i
 $('stamp').textContent=fmt(t[i]);$('stamp').title=t[i]+' ms'
 const dt=t[i]-t[i-1]
 $('delta').textContent=i?dt.toFixed(2)+' ms':'—'
 $('delta').style.color=dt>step*1.6?'#ff9775':''
 $('fps').textContent=dt>0?(1000/dt).toFixed(2):'—'
 $('avg').textContent=t.at(-1)>0?((t.length-1)*1000/t.at(-1)).toFixed(2):'—'
 const strip=$('strip'),start=Math.max(0,Math.min(t.length-7,i-3))
 for(let j=0;j<Math.min(t.length,7);j++){
  const n=start+j
  let el=strip.children[j]
  if(!el){el=document.createElement('button');el.innerHTML='<img><span></span>';strip.append(el)}
  el.className='thumb'+(n===i?' active':'')+(red[n]?' flagged':'')
  source(el.firstChild,url(n));el.lastChild.textContent='F'+(n+1)
  el.title=fmt(t[n]);el.onclick=()=>go(n)
 }
}
function go(n){
 if(!t.length)return
 stop();i=Math.min(t.length-1,Math.max(0,Math.round(n)||0))
 if(comparing&&locked){release(B);B=shot(i)}else comparing=false
 paint()
}
$('stride').onchange=()=>{$('back').textContent='−'+$('stride').value;$('forward').textContent='+'+$('stride').value}
on('back',()=>go(i-Number($('stride').value)))
on('forward',()=>go(i+Number($('stride').value)))
$('stage').onwheel=e=>{
 if(!t.length||e.ctrlKey||!e.deltaY)return
 e.preventDefault();go(i+Math.sign(e.deltaY)*(e.shiftKey?+$('stride').value:1))
}
function navigate(dir){
 const rows=all()
 if(!rows.length)return
 const ordered=dir>0?rows:[...rows].reverse()
 const target=ordered.find(e=>dir*(first(e)-i)>0)||ordered[0]
 selected=target;go(first(target));list();document.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
function clearLoop(){if(loopRange)stop();loopRange=null;$('loop').title='循环播放选段，或当前标记前后各 1 秒（L）';$('loop').classList.remove('active');$('loop').textContent='循环'}
on('loop',()=>{
 if(loopRange){clearLoop();stop();return}
 const e=all().find(e=>i>=first(e)&&i<=last(e))
 let a=lo,b=hi
 if(e){
  a=first(e);b=last(e)
  while(a>0&&t[first(e)]-t[a-1]<=1000)a--
  while(b<t.length-1&&t[b+1]-t[last(e)]<=1000)b++
 }
 if(a>=b)return
 loopRange=[a,b];$('loop').classList.add('active');$('loop').textContent='停止循环'
 $('loop').title='F'+(a+1)+' – F'+(b+1)
 go(a);$('play').click()
})
on('prev',()=>go(i-1));on('next',()=>go(i+1))
$('num').onchange=e=>go(+e.target.value-1)
$('seek').oninput=e=>go(+e.target.value)
on('play',()=>{
 if(playing)return stop()
 if(loopRange&&(i<loopRange[0]||i>=loopRange[1]))i=loopRange[0];else if(i===t.length-1)i=0
 playing=true;comparing=false;$('play').textContent='Ⅱ';paint()
 let due=performance.now()
 function tick(){
  if(loopRange&&i>=loopRange[1]){
   due+=Math.max(1,step)/parseFloat($('rate').value)
   timer=setTimeout(()=>{i=loopRange[0];paint();tick()},Math.max(1,due-performance.now()));return
  }
  if(i===t.length-1)return stop()
  due+=Math.max(1,t[i+1]-t[i])/parseFloat($('rate').value)
  timer=setTimeout(()=>{i++;paint();tick()},Math.max(1,due-performance.now()))
 }
 tick()
})
function list(){
 const items=all(),box=$('list')
 red=new Uint8Array(t.length)
 for(const e of items)red.fill(1,first(e),last(e)+1)
 borders()
 $('total').textContent=items.length;$('export').disabled=!items.length
 box.replaceChildren()
 if(!items.length)box.innerHTML=t.length?'<p>当前阈值下未发现疑点<br>可调整阈值，或按 M 手动标记</p>':'<p>打开视频后自动分析<br>点击标记查看前后帧</p>'
 for(const e of items){
  const el=document.createElement('div')
  el.className='item'+(selected===e?' chosen':'')
  el.style.setProperty('--tone',tone(e))
  el.innerHTML='<button title="移除标记">×</button><button>对比</button><strong>'+e.type+'</strong><div>F'+(e.a+1)+' → F'+(e.b+1)+'　 '+e.ms.toFixed(1)+' ms</div><div>'+fmt(t[e.a])+'</div>'
  el.lastElementChild.textContent='红框 F'+(first(e)+1)+(first(e)===last(e)?'':'–'+(last(e)+1))+'  '+fmt(t[first(e)])
  if(e.excessMs!=null){
   const extra=document.createElement('div')
   extra.style.color='#f5c56a'
   extra.textContent='同画面 '+(e.end-e.a+1)+' 帧 · 多停约 '+e.excessMs.toFixed(1)+' ms'
   el.append(extra)
  }
  if(restored?.includes(e))el.firstElementChild.hidden=true
  el.onclick=ev=>{
   if(ev.target===el.children[0]){
    marks=marks.filter(m=>m!==e);events=events.filter(m=>m!==e);list();return
   }
   selected=e;go(first(e))
   if(ev.target===el.children[1]){go(e.b);pair(e.a,e.b)}
   list()
  }
  box.append(el)
 }
 wave()
}
on('mark',()=>{
 stop()
 const a=Math.max(0,i-1),b=i
 selected=marks.find(e=>e.b===b)
 if(!selected){selected={a,b,type:'手动标记',ms:t[b]-t[a]};marks.push(selected)}
 list();document.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
})
let lo=0,hi=0,revision=0,applied=null
const options=()=>({lo,hi,fps:+$('target').value,threshold:+$('level').value})
function rangeView(){
 const n=Math.max(1,t.length-1)
 $('region').style.left=(100*lo/n)+'%'
 $('region').style.right=(100*(n-hi)/n)+'%'
 $('bounds').textContent='F'+(lo+1)+' – F'+(hi+1)+' · '+(hi-lo+1)+' 帧'
 $('bounds').title=fmt(t[lo])+' – '+fmt(t[hi])
 $('setLo').disabled=i>hi
 $('setHi').disabled=i<lo
}
function selectEdge(edge,n){
 if(edge==='lo')lo=Math.max(0,Math.min(n,hi))
 else hi=Math.min(t.length-1,Math.max(lo,n))
 go(edge==='lo'?lo:hi);rangeView()
}
for(const edge of ['lo','hi']){
 const btn=$(edge)
 btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);stop()}
 btn.onpointermove=e=>{
  if(!btn.hasPointerCapture(e.pointerId))return
  const r=$('rail').getBoundingClientRect()
  selectEdge(edge,Math.round((e.clientX-r.left)*(t.length-1)/r.width))
 }
 btn.onlostpointercapture=()=>analyze()
}
on('setLo',()=>{selectEdge('lo',i);analyze()})
on('setHi',()=>{selectEdge('hi',i);analyze()})
on('resetRange',()=>{lo=0;hi=t.length-1;analyze()})
on('runRange',()=>analyze())
async function analyze(){
 if(!t.length)return
 clearLoop();const rev=++revision
 $('pack').disabled=true;$('video').disabled=true
 if(!$('target').checkValidity()||!$('target').value)$('target').value=applied?.fps||30
 rangeView()
 const opts=options()
 const result=await api.detect(opts)
 if(rev!==revision)return
 $('pack').disabled=false;$('video').disabled=false
 applied=opts;events=restored?restored.slice():result.events;step=result.step
 const q=result.settings
 $('cadence').textContent=restored?'内嵌标记已锁定，重新分析请打开原片':(step?'视频约 '+(1000/step).toFixed(2)+' FPS · 允许同画面 '+q.maxFrames+' 帧':'采样不足')+'\n动画周期 '+q.period.toFixed(2)+' ms · 区间疑点 '+events.length+' 处'
 list();paint()
}
$('target').onchange=$('level').onchange=analyze
function enabled(){
 for(const k of 'dev loop back forward stride prev next play rate seek num setA setB mark target level pair pack'.split(' '))$(k).disabled=!t.length
 $('video').disabled=!t.length
 $('restored').hidden=!restored
 $('region').hidden=$('segment').hidden=!t.length||!!restored
 if(restored){$('target').disabled=true;$('level').disabled=true}
 $('num').max=t.length;$('seek').max=Math.max(0,t.length-1)
}
function busy(msg,cancel){
 stop();$('cancel').textContent='取消';$('status').textContent=msg;$('detail').textContent='';$('cancel').hidden=!cancel
 document.querySelector('progress').removeAttribute('value');$('busy').showModal()
}
$('busy').oncancel=e=>e.preventDefault()
api.progress(({n,time,duration,exporting,total,packing,analysis})=>{
 if(analysis){$('detail').textContent=analysis+' · '+n+' / '+total;document.querySelector('progress').value=n/total;return}
 if(packing){$('detail').textContent='正在打包原片、标注视频和 JSON…';document.querySelector('progress').value=n/total;return}
 if(exporting){
  $('detail').textContent='已编码 '+n+' / '+total+' 帧'
  document.querySelector('progress').value=n/total
  return
 }
 $('detail').textContent='已分析 '+n+' 帧　'+fmt(time)
 if(duration)document.querySelector('progress').value=Math.min(1,time/duration)
})
on('cancel',()=>api.cancel())
const hideDrop=()=>{$('dropHint').hidden=true}
window.addEventListener('dragover',e=>{
 e.preventDefault()
 if(!e.dataTransfer.types.includes('Files'))return
 e.dataTransfer.dropEffect=$('busy').open?'none':'copy'
 $('dropHint').hidden=$('busy').open
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)hideDrop()})
window.addEventListener('dragend',hideDrop)
window.addEventListener('blur',hideDrop)
window.addEventListener('drop',e=>{
 e.preventDefault()
 hideDrop()
 if($('busy').open)return
 const files=e.dataTransfer.files
 if(!files.length)return
 if(files.length!==1)return alert('请一次拖入一个视频文件。')
 if(!/\.(mp4|mov|mkv|avi|webm|m4v|ts|flv)$/i.test(files[0].name))
  return alert('请拖入 MP4、MOV、MKV、AVI、WebM、M4V、TS 或 FLV 视频。')
 openVideo(files[0])
})
on('open',()=>openVideo())
async function openVideo(file){
 if($('busy').open)return
 if((file?marks:all()).length&&!confirm('打开新视频会清空当前标记。继续吗？'))return
 busy('正在解码并分析视频…',true)
 try{
  const result=await api.open(file)
  if(!result)return
  ;({t,d,id,restored}=result);i=0;lo=0;hi=t.length-1;applied=null;marks=[];events=[];selected=null;comparing=false
  for(const obj of [A,B])if(obj?.src.startsWith('blob:'))URL.revokeObjectURL(obj.src)
  window.resetAnalysis?.();locked=false;difference=false;$('layout').value='blend';A=B=null;$('file').textContent=result.name;$('strip').replaceChildren();reset();enabled()
  const preview=result.preview
  if(preview){
   const opts=preview.opts
   lo=opts.lo;hi=opts.hi;marks=preview.marks
   $('target').value=opts.fps
   $('level').value=Array.from($('level').options).find(o=>+o.value===opts.threshold).value
  }
  await analyze()
  if(preview){
   window.loadPreview(preview)
   const pairFrames=preview.pair
   if(pairFrames){
    pair(pairFrames[0]-1,pairFrames[1]-1)
    difference=preview.mode==='diff'
    $('layout').value=['side','wipe'].includes(preview.mode)?preview.mode:'blend'
    $('alpha').value=Math.round(100*(preview.alpha??.5))
    paint()
   }else if(all().length)go(first(all()[0]))
   else go(lo)
  }
 }catch(e){if(!e.message.includes('已取消'))alert(e.message)}finally{$('busy').close()}
}
on('start',()=>$('open').click())
on('pack',async()=>{
 stop()
 if(!confirm('打包完整输入视频（含原音频和元数据）、标注 MP4 和 report.json。\n分析区间仅限制自动检测，手动标记全部保留。\n请确认原片内容适合分享。'))return
 busy('正在生成测试包…',true)
 try{
  const file=await api.pack(all(),applied)
  if(file)alert('已保存测试包\n'+file)
 }catch(e){if(!e.message.includes('已取消'))alert(e.message)}finally{$('busy').close()}
})
on('video',async()=>{
 stop()
 const rows=all(),count=red.reduce((a,b)=>a+b,0)
 if(!confirm('导出整段 MP4，共 '+t.length+' 帧。\n每帧显示帧号和时间戳，'+count+' 帧带红框。\n'+(restored?'已写入画面的标记将保留。':'可先移除不需要的自动标记。')+'\n继续导出吗？'))return
 busy('正在导出标注视频…',true)
 try{
  const file=await api.video(rows)
  if(file)alert('已导出 '+file+'\n重新打开该 MP4 可恢复标记。')
 }catch(e){if(!e.message.includes('已取消'))alert(e.message)}finally{$('busy').close()}
})
on('export',async()=>{
 busy('正在导出标记及前后帧…',false)
 try{const dir=await api.save(all());if(dir)alert('已导出到\n'+dir)}catch(e){alert(e.message)}finally{$('busy').close()}
})
window.onkeydown=e=>{
 if($('busy').open||e.ctrlKey||e.altKey||e.metaKey)return
 if(['num','target','filter','anchor'].includes(e.target.id)){if(e.key==='Enter')e.target.blur();return}
 if(e.target.id==='alpha'&&e.altKey)return
 if(t.length&&['n','p'].includes(e.key.toLowerCase())){navigate(e.key.toLowerCase()==='n'?1:-1);return}
 if(e.key==='Escape'){mode(false);return}
 if(e.repeat&&['m','l',' ','c'].includes(e.key.toLowerCase())){e.preventDefault();return}
 const key={l:'loop',arrowleft:e.shiftKey?'back':'prev',arrowright:e.shiftKey?'forward':'next',' ':'play',m:'mark',a:'setA',b:'setB',c:comparing?'single':'compare'}[e.key.toLowerCase()]
 if(key){e.preventDefault();$(key).click()}
}
enabled();list();view()
