'use strict'
const {execFile}=require('node:child_process')
const path=require('node:path')
// Fixed query. Event names are hex encoded to keep line breaks and quotes out of CSV.
const query=[
 'SELECT trace_start(),trace_end();',
 ...[
  "SELECT s.ts,s.dur,substr(s.name,1,120) name,coalesce(t.name,tr.name,'track') lane FROM slice s LEFT JOIN thread_track tt ON tt.id=s.track_id LEFT JOIN thread t USING(utid) LEFT JOIN track tr ON tr.id=s.track_id WHERE s.dur>=0",
  "SELECT s.ts,s.dur,'CPU '||s.cpu name,coalesce(t.name,'tid '||t.tid) lane FROM sched s JOIN thread t USING(utid) WHERE s.dur>0 AND t.tid!=0"
 ].map(sql=>"SELECT (ts-trace_start()),dur,hex(name),hex(substr(lane,1,80)) FROM ("+sql+") ORDER BY dur DESC,ts LIMIT 50001;")
].join('\n')
function parse(text){
 let duration=null,origin=null,group=-1,count=0,truncated=false
 const rows=[]
 for(const line of text.split(/\r?\n/)){
  if(line.startsWith('"')){group++;count=0;continue}
  if(!line)continue
  const m=line.match(/^(-?\d+),(-?\d+)(?:,"([a-f0-9]*)","([a-f0-9]*)")?$/i)
  if(!m)continue
  if(group===0){origin=m[1];duration=Number(BigInt(m[2])-BigInt(m[1]))/1e6;continue}
  if(++count>50000){truncated=true;continue}
  if(m[3]!=null)rows.push({start:+m[1]/1e6,ms:+m[2]/1e6,name:Buffer.from(m[3],'hex').toString(),lane:Buffer.from(m[4],'hex').toString(),cpu:group===2})
 }
 if(!rows.length||origin===null)throw Error('未找到有效的 slice 或 CPU 调度记录，请检查 Trace 数据源。')
 return {origin,duration,truncated,rows:rows.sort((a,b)=>a.start-b.start)}
}
function loadTrace(file){
 const bin=process.platform==='win32'?path.join(__dirname,'..','trace_processor_shell.exe'):'trace_processor_shell'
 let child,cancelled=false
 const done=new Promise((resolve,reject)=>{
  child=execFile(bin,['query','--no-agent','--format','csv',file,query],{windowsHide:true,timeout:180000,maxBuffer:100*1024*1024},(err,text,stderr)=>{
   if(cancelled)return reject(Error('已取消导入'))
   if(err)return reject(Error('Trace Processor 读取失败。'+(stderr||err.message).slice(-400)))
   try{resolve({...parse(text),name:path.basename(file)})}catch(e){reject(e)}
  })
 })
 return {done,stop(){cancelled=true;child.kill()}}
}
module.exports={loadTrace,parse}
