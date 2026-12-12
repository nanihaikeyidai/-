const assert=require('node:assert/strict')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {createInterface}=require('node:readline')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'FrameLens web-'))
const env={...process.env,ELECTRON_RUN_AS_NODE:'1'}
const cli=path.join(__dirname,'app/cli.js'),file=path.join(__dirname,'demo.mp4')
async function run(){
 const result=JSON.parse(execFileSync(process.execPath,[cli,'analyze',file,'--mark','2','--compare','1,2','--out',path.join(root,'results')],{env}))
 const server=spawn(process.execPath,[cli,'web',file,'--result',result.files['result.json'],'--no-open','--out',root],{env,stdio:['ignore','pipe','inherit']})
 try{
  const lines=createInterface({input:server.stdout})
  const {value}=await lines[Symbol.asyncIterator]().next()
  const {url}=JSON.parse(value)
  const post=(action,body,extra={})=>fetch(url+action,{method:'POST',headers:{'x-framelens':'1',...extra},body})
  assert.equal(new URL(url).hostname,'127.0.0.1')
  assert.equal((await fetch(new URL(url).origin)).status,403)
  assert.equal((await post('state',null,{origin:'https://example.com'})).status,403)
  assert.equal((await fetch(url+'web.js')).status,404)
  assert.match(await (await fetch(url)).text(),/browser.js/)
  const s=await (await post('current')).json()
  assert.deepEqual(s.preview.pair,[1,2])
  assert.equal(s.preview.marks[0].b,1)
  assert.equal((await fetch(url+'frame/'+s.id+'/1')).headers.get('content-type'),'image/jpeg')
  const upload=await (await post('open',fs.readFileSync(file),{'x-filename':encodeURIComponent('测试 A.mp4')})).json()
  assert.equal(upload.name,'测试 A.mp4')
  assert.equal((await post('detect','{}',{'x-video':String(s.id)})).status,400)
  const data=await (await post('detect',JSON.stringify({opts:upload.preview.opts}),{'x-video':String(upload.id)})).json()
  assert.equal(data.settings.fps,30)
  console.log('FrameLens Web OK')
 }finally{
  if(server.exitCode===null&&server.signalCode===null){const stopped=once(server,'exit');server.kill();await stopped}
 }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(root,{recursive:true,force:true}))
