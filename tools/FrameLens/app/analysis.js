'use strict'
;(()=>{
 let lastPaint=0,rect=null,selecting=false,origin=null,flow=null,trace=null,offset=null,filtered=[],frameTimer
 const show=(id,txt)=>$(id).textContent=txt
 function panel(open){
  $('analysis').hidden=!open;$('markers').hidden=open;$('dev').classList.toggle('active',open)
  if(!open)cancelSelection()
  refresh()
 }
 function tab(motion){
  $('motionPanel').hidden=!motion;$('tracePanel').hidden=motion
  $('motionTab').classList.toggle('active',motion);$('traceTab').classList.toggle('active',!motion)
  cancelSelection();refresh()
 }
 on('dev',()=>panel($('analysis').hidden));on('closeDev',()=>panel(false))
 on('motionTab',()=>tab(true));on('traceTab',()=>tab(false))
 function cancelSelection(){
  selecting=false;origin=null;$('selectRoi').classList.remove('active');transform()
 }
 function geometry(){
  const img=$('base'),W=img.naturalWidth,H=img.naturalHeight
  const {width,height,left,top}=$('stage').getBoundingClientRect()
  const scale=Math.min(width/W,height/H),ox=(width-scale*W)/2,oy=(height-scale*H)/2
  return {W,H,scale,ox,oy,left,top}
 }
 function coords(e){
  const {W,H,scale,ox,oy,left,top}=geometry()
  return [Math.max(0,Math.min(W,Math.round((e.clientX-left-ox)/scale))),Math.max(0,Math.min(H,Math.round((e.clientY-top-oy)/scale)))]
 }
 function draw(area=rect){
  $('roi').hidden=!area||comparing||$('analysis').hidden||$('motionPanel').hidden
  if($('roi').hidden)return
  const {scale,ox,oy}=geometry()
  const [x,y,w,h]=area
  Object.assign($('roi').style,{left:ox+x*scale+'px',top:oy+y*scale+'px',width:w*scale+'px',height:h*scale+'px'})
 }
 new ResizeObserver(()=>draw()).observe($('stage'))
 $('base').addEventListener('load',()=>draw())
 function clearFlow(){
  flow=null;$('anomalies').replaceChildren();$('speeds').hidden=$('saveFlow').hidden=true
  show('motionStats','');show('area',rect?'目标区域 '+rect.join(' · ')+' px':'全画面 · 建议框选单一运动目标')
  show('motionHint','按选段计算。右为 0°，顺时针增加。仅反映画面中的主导运动。')
  draw()
 }
 on('whole',()=>{cancelSelection();rect=null;clearFlow()})
 on('selectRoi',()=>{
  if(selecting)return cancelSelection()
  mode(false);reset();selecting=true;$('selectRoi').classList.add('active');$('stage').style.cursor='crosshair'
 })
 for(const name of ['pointerdown','pointermove','pointerup','pointercancel']){
  $('stage').addEventListener(name,e=>{
   if(!selecting||comparing||!$('base').naturalWidth)return
   e.stopImmediatePropagation()
   if(name==='pointerdown'){origin=coords(e);$('stage').setPointerCapture(e.pointerId);return}
   if(!origin)return
   const [a,b]=origin,[c,d]=coords(e)
   const area=[Math.min(a,c),Math.min(b,d),Math.abs(a-c),Math.abs(b-d)]
   if(name==='pointermove')return draw(area)
   cancelSelection()
   if(name==='pointerup'&&area[2]>=32&&area[3]>=32){rect=area;clearFlow()}
   else {draw();show('area','请框选至少 32 × 32 像素，原范围未变')}
  },true)
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){cancelSelection();draw()}})
 function graph(){
  const c=$('speeds'),ctx=c.getContext('2d'),w=c.width=Math.max(1,c.clientWidth*2),h=c.height=128
  const rows=flow.rows
  for(let j=0;j<rows.length;j++){
   const v=rows[j];if(!v)continue
   const px=Math.max(1,w/rows.length)
   ctx.fillStyle=v.flags.length?'#ff996c':'#4ca495'
   ctx.fillRect(j*w/rows.length,h,px,-Math.max(2,v.speed*116/flow.max))
  }
  if(i>flow.lo&&i<=flow.hi){ctx.fillStyle='white';ctx.fillRect((i-flow.lo-.5)*w/rows.length,0,2,h)}
 }
 on('speeds',e=>{if(flow)go(flow.lo+1+Math.min(flow.rows.length-1,Math.floor(e.offsetX*flow.rows.length/$('speeds').clientWidth)))})
 function rowButton(box,text,fn,active=false){
  const el=document.createElement('button');el.textContent=text;el.onclick=fn
  if(active)el.className='overlap'
  box.append(el)
 }
 function displayFlow(rows,fps){
   flow={lo,hi,rows,fps,max:rows.reduce((a,v)=>Math.max(a,v?.speed||0),1)}
   $('anomalies').replaceChildren()
   let flags=0,tracked=0
   rows.forEach((v,j)=>{
    if(!v)return
    tracked++
    if(!v.flags.length)return
    const n=lo+j+1
    if(++flags<=150)rowButton($('anomalies'),'F'+(n+1)+' · '+v.flags.join(' / ')+' · '+v.speed.toFixed(1)+' px/s',()=>go(n))
   })
   show('motionHint','F'+(lo+1)+'–'+(hi+1)+' · '+fps+' FPS · 有效 '+tracked+'/'+rows.length+'\n速度曲线 · '+flags+' 处突变'+(flags>150?'（列出前 150）':'')+' · 点击定位')
   $('speeds').hidden=$('saveFlow').hidden=false
 }
 on('flow',async()=>{
  stop();cancelSelection();mode(false)
  if(hi<=lo)return alert('选段至少需要两帧')
  busy('正在计算 OpenCV 光流…',true)
  try{
   const fps=+$('target').value
   const rows=await api.flow({lo,hi,fps,rect})
   displayFlow(rows,fps)
   if(i<=lo||i>hi)go(lo+1)
   refresh()
  }catch(e){if(!e.message.includes('已取消'))alert(e.message)}finally{$('busy').close()}
 })
 function motion(){
  if(!flow)return
  if(flow.lo!==lo||flow.hi!==hi||flow.fps!==+$('target').value){clearFlow();return}
  graph()
  const v=flow.rows[i-flow.lo-1]
  if(!v)return show('motionStats',i<=flow.lo||i>flow.hi?'请选择计算范围内的后一帧':'有效跟踪点不足或时间异常，无法判断')
  show('motionStats','F'+i+' → F'+(i+1)+' · '+v.points+' 个跟踪点\n位移 '+v.distance.toFixed(2)+' px　方向 '+(v.direction==null?'—':(Math.round(v.direction*10)%3600/10).toFixed(1)+'°')+
   '\nΔX '+v.dx.toFixed(2)+'　ΔY '+v.dy.toFixed(2)+' px\n逐帧 '+v.instant.toFixed(1)+' px/s\n周期速度 '+v.speed.toFixed(1)+' px/s\n加速度 '+(v.acceleration==null?'—':v.acceleration.toFixed(1)+' px/s²')+' '+v.flags.join(' '))
 }
 on('saveFlow',()=>{
  if(!flow)return
  const rows=['frame,pts_ms,dx_px,dy_px,distance_px,direction_deg,instant_px_s,speed_px_s,accel_px_s2,points,flags']
  flow.rows.forEach((v,j)=>{
   const n=flow.lo+j+1
   rows.push([n+1,t[n],v?.dx,v?.dy,v?.distance,v?.direction,v?.instant,v?.speed,v?.acceleration,v?.points,v?v.flags.join(' '):'untracked'].join(','))
  })
  const link=document.createElement('a')
  link.download='FrameLens-motion.csv';link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 })
 function resetTrace(){
  offset=null;trace=null;filtered=[];$('sync').hidden=true;$('filter').value='';$('traceRows').replaceChildren()
  $('anchor').value=0;$('traceKind').value='all'
  show('traceInfo','导入同次测试的 Perfetto 或 Chrome Trace JSON。选择共同事件对齐。')
 }
 on('unload',resetTrace)
 on('loadTrace',async()=>{
  busy('读取 Perfetto 事件…',true)
  try{
   const data=await api.trace()
   if(!data)return
   resetTrace();trace=data;$('sync').hidden=false
   show('traceInfo',data.name+' · '+data.duration.toFixed(1)+' ms\n起点 '+data.origin+' ns'+(data.truncated?'\n仅保留每类时长前 5 万条':''))
   filter()
  }catch(e){if(!e.message.includes('已取消'))alert(e.message)}finally{$('busy').close()}
 })
 function filter(){
  if(!trace)return
  const q=$('filter').value.trim().toLowerCase(),kind=$('traceKind').value
  filtered=trace.rows.filter(r=>(kind==='all'||r.cpu===(kind==='cpu'))&&(r.name+' '+r.lane).toLowerCase().includes(q))
  timeline()
 }
 $('filter').oninput=$('traceKind').onchange=filter
 $('span').onchange=()=>timeline()
 on('align',()=>{
  if(!trace)return
  stop()
  const ms=+$('anchor').value
  if(!$('anchor').value||ms<0||ms>trace.duration)return alert('请输入 Trace 范围内的相对毫秒数')
  offset=ms-t[i];show('aligned','锚点 F'+(i+1)+' ↔ '+ms+' ms · 偏移 '+offset.toFixed(3)+' ms')
  timeline()
 })
 function nearest(ms){
  let l=0,r=t.length-1
  while(l<r){const m=(l+r)>>1;if(t[m]<ms)l=m+1;else r=m}
  return l&&Math.abs(t[l-1]-ms)<Math.abs(t[l]-ms)?l-1:l
 }
 let chartStart=0,chartSpan=0
 on('bars',e=>{
  if(offset==null)return
  go(nearest(chartStart+chartSpan*e.offsetX/$('bars').clientWidth-offset))
 })
 function chart(rows,start,end,margin){
  const c=$('bars'),ctx=c.getContext('2d'),w=c.width=Math.max(1,c.clientWidth*2),h=c.height=108
  chartStart=start-margin;chartSpan=Math.max(.01,end-start+2*margin)
  const px=v=>(v-chartStart)*w/chartSpan
  ctx.fillStyle='#243340';ctx.fillRect(0,53,w,2)
  const level=[0,0]
  for(const r of rows){
   const k=Number(r.cpu)
   ctx.fillStyle=k?'#daab5d':'#55b6d0'
   ctx.fillRect(px(r.start),k*54+5+(level[k]++%4)*11,Math.max(2,w*r.ms/chartSpan),8)
  }
  ctx.fillStyle='#54ffd33f';ctx.fillRect(px(start),0,px(end)-px(start),h)
  ctx.fillStyle='#79ffdf';ctx.fillRect(px(start),0,2,h)
 }
 function timeline(){
  lastPaint=performance.now()
  if(!trace)return
  const box=$('traceRows');box.replaceChildren()
  const pending=offset===null,start=t[i]+offset,stopAt=(t[i+1]??(t[i]+step))+offset,margin=+$('span').value
  const rows=pending?filtered:filtered.filter(r=>r.start<stopAt+margin&&(r.ms?r.start+r.ms>start-margin:r.start>=start-margin))
  $('bars').hidden=pending
  if(!pending)chart(rows,start,stopAt,margin)
  show('traceNow',pending?'尚未对齐 · 点事件取开始时间，或输入相对毫秒，再点对齐。':(start<0||start>trace.duration?'超出 Trace 范围\n':'')+'F'+(i+1)+' ↔ '+start.toFixed(3)+' ms\n绿色边线表示与当前帧重叠')
  if(pending)show('aligned','筛选后点击下方事件可选取锚点')
  const overlaps=r=>!pending&&r.start<stopAt&&(r.ms?r.start+r.ms>start:r.start>=start)
  if(!pending)rows.sort((a,b)=>Number(overlaps(b))-Number(overlaps(a))||Math.abs(a.start-start)-Math.abs(b.start-start))
  box.append(document.createTextNode(rows.length+' 条'+(rows.length>80?' · 显示前 80 条':'')))
  for(const r of rows.slice(0,80)){
   rowButton(box,r.lane+' · '+r.name+'\n'+r.start.toFixed(3)+' ms　耗时 '+r.ms.toFixed(3)+' ms',()=>{
    if(offset===null){$('anchor').value=r.start;show('aligned','已选 '+r.name+'，点击对齐当前帧确认');return}
    const target=r.start-offset
    if(target<0||target>t.at(-1)+step)return show('traceNow','事件起点在视频范围外')
    go(nearest(target))
   },overlaps(r))
  }
 }
 function refresh(){
  draw();clearTimeout(frameTimer)
  if($('analysis').hidden)return
  if(!$('motionPanel').hidden)motion()
  else if(playing&&performance.now()-lastPaint<120)frameTimer=setTimeout(timeline,125)
  else timeline()
 }
 window.loadPreview=data=>{
  if(data.flow){
   rect=data.flow.rect
   displayFlow(data.flow.samples.map(sample=>sample.motion),+$('target').value)
  }
  if(data.trace){
   trace={...data.trace,rows:data.trace.events}
   offset=trace.offsetMs
   $('sync').hidden=false
   show('traceInfo',trace.name+' · CLI 选段事件'+(trace.truncated?'（已截断）':''))
   show('aligned','偏移 '+offset.toFixed(3)+' ms')
   filter()
  }
 }
 window.refreshAnalysis=refresh
 window.resetAnalysis=()=>{rect=null;clearFlow();resetTrace();panel(false);tab(true)}
})()
