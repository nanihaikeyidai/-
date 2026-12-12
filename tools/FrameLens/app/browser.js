'use strict'
;(()=>{
 let video=0, notify=()=>{}, initial=false, snapshot
 async function request(action,value,file){
  const headers={'X-FrameLens':'1','X-Video':String(video)}
  if(file)headers['X-Filename']=encodeURIComponent(file.name)
  let response
  try{
   response=await fetch(action,{method:'POST',headers,body:file||JSON.stringify(value)})
  }catch{throw Error('连接已断开，请检查 FrameLens 终端是否仍在运行。')}
  const result=await response.json()
  if(!response.ok)throw Error(result.error)
  return result
 }
 async function task(...args){
  const timer=setInterval(()=>request('progress').then(p=>{if(p)notify(p)}).catch(()=>{}),350)
  try{return await request(...args)}finally{clearInterval(timer)}
 }
 function pick(accept){
  return new Promise(resolve=>{
   const input=document.createElement('input')
   input.type='file';input.accept=accept
   input.onchange=()=>resolve(input.files[0])
   input.oncancel=()=>resolve(null)
   input.click()
  })
 }
 window.api={
  frame:(id,n)=>'frame/'+id+'/'+n,
  progress:f=>{notify=f},
  async open(dropped){
   const existing=initial&&!dropped
   initial=false
   const file=existing?null:dropped??await pick('.mp4,.m4v,.mov,.mkv,.avi,.ts,.flv,.webm')
   if(!existing&&!file)return
   const result=await task(existing?'current':'open',null,file)
   video=result.id
   snapshot=result.preview.snapshot
   return result
  },
  async detect(opts){
   const result=await request('detect',{opts})
   if(snapshot){
    result.events=snapshot.map(e=>result.events.find(x=>x.type===e.type&&x.a===e.a&&x.b===e.b)??e)
    snapshot=null
   }
   return result
  },
  cancel:()=>request('cancel'),
  flow:opts=>task('flow',{opts}),
  async trace(){
   const file=await pick('.trace,.perfetto-trace,.pftrace,.pb,.json,.gz,.ctrace')
   if(file)return task('trace',null,file)
  },
  video:items=>task('video',{items}),
  pack:(items,opts)=>task('pack',{items,opts}),
  save:items=>task('save',{items})
 }
 addEventListener('DOMContentLoaded',async()=>{
  try{
   const state=await request('state')
   const badge=document.createElement('small')
   badge.textContent='本机网页'
   badge.title='导出目录 '+state.output+'。刷新会丢失尚未导出的修改。'
   badge.style.cssText='color:#57e4c4;white-space:nowrap'
   document.querySelector('header strong').after(badge)
   document.querySelector('#welcome p').textContent='拖入视频即可分析 · 文件只在本机处理'
   if(state.available){initial=true;document.getElementById('open').click()}
  }catch(e){alert(e.message)}
 })
})()
