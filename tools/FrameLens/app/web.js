'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {randomBytes} = require('node:crypto')
const {pipeline} = require('node:stream/promises')
const {parseArgs} = require('node:util')
const {spawn} = require('node:child_process')
const {normalize,recover,encode} = require('./video')
const {analyze} = require('./segment')
const usage = 'framelens.cmd web [VIDEO] [--result result.json | --fps 30] [--compare 61,79] [--out DIR] [--port 0] [--no-open]'
const assets = new Map([['','text/html'],['ui.js','text/javascript'],['browser.js','text/javascript'],
  ['analysis.js','text/javascript'],['ui.css','text/css']])
function check(ok,msg=usage) {
  if (!ok) throw Object.assign(Error(msg),{usage:true})
}
function parse(args) {
  const options = Object.fromEntries(['result','fps','compare','out','port'].map(k=>[k,{type:'string'}]))
  options['no-open']={type:'boolean'}
  options.help={type:'boolean',short:'h'}
  let parsed
  try { parsed=parseArgs({args,options,allowPositionals:true}) } catch(e) { check(false,e.message) }
  const {positionals,values:v}=parsed
  if(v.help)return null
  check(positionals.length<=1 && (!v.result || (positionals[0] && !v.fps)) && (!v.compare || positionals[0]))
  const port=Number(v.port??0),fps=Number(v.fps??30)
  check(Number.isInteger(port)&&port>=0&&port<=65535&&fps>=1&&fps<=1000)
  const file=positionals[0]&&path.resolve(positionals[0])
  if(file)check(fs.statSync(file).isFile(),'请提供本地视频文件')
  const saved=v.result&&JSON.parse(fs.readFileSync(v.result,'utf8'))
  return {file,saved,fps,port,compare:v.compare?.split(',').map(Number),open:!v['no-open'],
    output:path.resolve(v.out||'FrameLens-exports')}
}
function preview(s,c) {
  const r=c.saved,a=r?.analysis, n=s.t.length
  const opts={lo:a?a.start-1:0,hi:a?a.end-1:n-1,fps:a?.fps??c.fps,threshold:a?.threshold??.45}
  analyze(s.t,s.d,opts)
  let marks=[],snapshot
  if(r){
    check(r.frameBase===1 && a && r.video?.frames===n && r.video.name===s.name &&
      r.video.width===s.info.width && r.video.height===s.info.height &&
      r.video.durationMs===s.info.durationMs && Array.isArray(r.markers),'result.json 与视频不匹配，请选择同一原片')
    const rows=normalize(r.markers.map(m=>({type:m.type,a:m.compareA-1,b:m.compareB-1,
      end:m.endFrame-1,ms:m.intervalOrHoldMs})),n)
    check(rows.every((e,k)=>e.first+1===r.markers[k].startFrame && e.end+1===r.markers[k].endFrame &&
      s.t[e.first]===r.markers[k].startMs && s.t[e.end]===r.markers[k].endMs),'标记时间与视频不匹配')
    const extra=rows.filter(e=>!s.restored?.some(f=>f.type===e.type&&f.a===e.a&&f.b===e.b))
    marks=extra.filter(e=>e.type==='手动标记')
    snapshot=extra.filter(e=>e.type!=='手动标记')
    if(r.flow)check(r.flow.samples?.length===opts.hi-opts.lo,'光流数据不完整')
    if(r.trace)check(Array.isArray(r.trace.events),'Trace 数据不完整')
  }
  const p=r?.comparison
  const pair=c.compare??(p?[p.a,p.b]:null)
  if(pair)check(pair.length===2&&pair.every(k=>Number.isInteger(k)&&k>=1&&k<=n),'对比帧超出视频范围')
  return {opts,marks,snapshot,pair,mode:c.compare?'blend':p?.mode,alpha:c.compare ? 0.5 : p?.alpha,
    flow:r?.flow,trace:r?.trace}
}
async function body(req) {
  const chunks=[]
  let length=0
  for await(const data of req){
    length+=data.length
    check(length<=32*1024*1024,'请求过大')
    chunks.push(data)
  }
  return JSON.parse(Buffer.concat(chunks).toString()||'{}')
}
function launch(url) {
  const win=process.platform==='win32'
  const cmd=win?path.join(process.env.SystemRoot,'System32','rundll32.exe'):process.platform==='darwin'?'open':'xdg-open'
  const child=spawn(cmd,win?['url.dll,FileProtocolHandler',url]:[url],{stdio:'ignore',windowsHide:true})
  child.on('error',()=>console.error('请复制终端中的网址打开浏览器'))
  child.unref()
}
function remove(dir) { fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}) }
async function serve(root,bin,args) {
  const config=parse(args)
  if(!config)return {usage}
  const prefix='/'+randomBytes(24).toString('hex')+'/'
  let origin,current,job,progress=null,busy=false,serial=0
  async function run(task) {
    job=task
    try{return await task.done}finally{job=null}
  }
  const update=value=>{progress=value}
  async function load(req) {
    const base=fs.mkdtempSync(path.join(root,'session-'))
    try{
      let file=config.file,name
      if(req){
        name=decodeURIComponent(req.headers['x-filename']||'')
        check(/^[^/\\\x00-\x1f]+\.(mp4|m4v|mov|webm|avi|mkv|ts|flv)$/i.test(name),'不支持该视频格式')
        file=path.join(base,'input'+path.extname(name))
        await pipeline(req,fs.createWriteStream(file))
      } else name=path.basename(file)
      const dir=path.join(base,'cache')
      fs.mkdirSync(dir)
      const {size,mtimeMs:mtime}=fs.statSync(file)
      const data=await run(require('./scan').scan(bin,file,dir,update))
      const s={...data,base,file,name,dir,size,mtime,id:++serial,restored:recover(file,data.t.length)}
      s.preview=preview(s,req?{fps:config.fps}:config)
      if(current)remove(current.base)
      current=s
    }catch(err){remove(base);throw err}
  }
  async function action(req,key){
    if(key==='open')await load(req)
    check(current,'请先打开视频')
    const s=current
    if(key==='open'||key==='current'){
      const {id,t,d,name,restored,preview}=s
      return {id,t,d,name,restored,preview}
    }
    check(req.headers['x-video']===String(s.id),'视频已更换，请刷新网页')
    if(key==='trace'){
      const file=path.join(s.base,'upload.trace')
      await pipeline(req,fs.createWriteStream(file))
      try{return {...await run(require('./trace').loadTrace(file)),name:decodeURIComponent(req.headers['x-filename'])}}
      finally{fs.rmSync(file,{force:true})}
    }
    const {opts,items}=await body(req)
    if(key==='detect')return analyze(s.t,s.d,opts)
    if(key==='flow')return run(require('./motion').startFlow(bin,s,opts,update))
    check(['pack','video','save'].includes(key),'未知操作')
    const rows=normalize(items,s.t.length)
    fs.mkdirSync(config.output,{recursive:true})
    const dest=fs.mkdtempSync(path.join(config.output,'review-'))
    if(key==='save')return require('./evidence')(s,rows,dest)
    if(key==='pack')return run(require('./pack').pack(bin,s,path.join(dest,'review.zip'),rows,opts,update))
    return run(encode(bin,s,path.join(dest,'marked.mp4'),rows,update))
  }
  const server=http.createServer(async(req,res)=>{
    const json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))}
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Content-Type-Options','nosniff')
    if('http://'+req.headers.host!==origin || !req.url.startsWith(prefix) ||
      (req.headers.origin && req.headers.origin!==origin)){res.writeHead(403);return res.end()}
    const key=req.url.slice(prefix.length)
    try{
      if(req.method==='GET'){
        if(assets.has(key)){
          res.setHeader('Content-Type',assets.get(key)+'; charset=utf-8')
          let text=fs.readFileSync(path.join(__dirname,key||'index.html'),'utf8')
          if(!key) text=text.replace('<script src="ui.js">','<script src="browser.js"></script><script src="ui.js">')
          return res.end(text)
        }
        const match=/^frame\/(\d+)\/(\d+)$/.exec(key)
        if(match&&current&&+match[1]===current.id&&+match[2]<current.t.length){
          res.setHeader('Content-Type','image/jpeg')
          res.setHeader('Cache-Control','private, max-age=3600')
          return await pipeline(fs.createReadStream(path.join(current.dir,match[2].padStart(8,'0')+'.jpg')),res)
        }
        res.writeHead(404);return res.end()
      }
      check(req.method==='POST'&&req.headers['x-framelens']==='1','请求无效')
      if(key==='state')return json({available:!!current,fps:config.fps,output:config.output})
      if(key==='progress')return json(progress)
      if(key==='cancel'){job?.stop();return json(true)}
      check(!busy,'有任务正在执行，请稍后再试')
      busy=true
      try{json(await action(req,key))}finally{busy=false;progress=null}
    }catch(e){if(!res.headersSent){res.statusCode=400;json({error:e.message})}}
  })
  if(config.file)await load()
  server.requestTimeout=0
  await new Promise((resolve,reject)=>server.once('error',reject).listen(config.port,'127.0.0.1',resolve))
  origin='http://127.0.0.1:'+server.address().port
  const url=origin+prefix
  process.stdout.write(JSON.stringify({ok:true,url,output:config.output})+'\n')
  if(config.open)launch(url)
  await new Promise(resolve=>{
    function stop(){
      job?.stop()
      server.close(resolve)
      server.closeAllConnections()
    }
    process.once('SIGINT',stop)
    process.once('SIGTERM',stop)
  })
}
module.exports={serve}
