const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {crc32}=require('node:zlib')
const {encode,normalize}=require('./video')
const {analyze}=require('./segment')
const u16=n=>{const a=Buffer.alloc(2);a.writeUInt16LE(n);return a}
const u32=n=>{const a=Buffer.alloc(4);a.writeUInt32LE(n);return a}
const u64=n=>{const a=Buffer.alloc(8);a.writeBigUInt64LE(BigInt(n));return a}
const max=0xffffffff, cat=(...a)=>Buffer.concat(a)
// Stream already-compressed videos directly into the archive and backfill CRC fields.
async function archive(dest,entries,check,progress){
 const out=await fs.promises.open(dest,'wx')
 let pos=0
 async function write(buf,offset){
  let n=0
  while(n<buf.length){
   const {bytesWritten}=await out.write(buf,n,buf.length-n,(offset??pos)+n)
   if(!bytesWritten)throw Error('无法写入压缩包')
   n+=bytesWritten
  }
  if(offset===undefined)pos+=n
 }
 try{
  const directory=[],hashes={}
  const now=new Date(),stamp=cat(u16(now.getHours()*2048+now.getMinutes()*32+(now.getSeconds()>>1)),u16((now.getFullYear()-1980)*512+(now.getMonth()+1)*32+now.getDate()))
  let sum=0,total=entries.reduce((a,e)=>a+(e.file?fs.statSync(e.file).size:0),0)
  for(const entry of entries){
   check()
   const name=Buffer.from(entry.name),data=entry.json?Buffer.from(JSON.stringify(entry.json(hashes),(_,v)=>typeof v==='number'?Number(v.toFixed(4)):v,2)):null
   const start=pos,size=data?data.length:fs.statSync(entry.file).size
   const wide=size>=max,far=start>=max
   const extra=wide?cat(u16(1),u16(16),u64(size),u64(size)):Buffer.alloc(0)
   const ce=wide||far?cat(u16(1),u16((wide?16:0)+(far?8:0)),wide?cat(u64(size),u64(size)):Buffer.alloc(0),far?u64(start):Buffer.alloc(0)):extra
   const head=crc=>cat(u16(wide||far?45:20),u16(2048),u16(0),stamp,u32(crc),u32(Math.min(size,max)),u32(Math.min(size,max)),u16(name.length))
   await write(cat(u32(0x04034b50),head(0),u16(extra.length),name,extra))
   let crc=0,n=0
   const hash=crypto.createHash('sha256')
   for await(const chunk of data?[data]:fs.createReadStream(entry.file,{highWaterMark:1024*1024})){
    check();crc=crc32(chunk,crc);hash.update(chunk);n+=chunk.length
    await write(chunk)
    if(!data){sum+=chunk.length;progress({packing:true,n:sum,total})}
   }
   if(size!==n)throw Error('打包时源文件发生变化')
   hashes[entry.name]=hash.digest('hex')
   await write(u32(crc),start+14)
   directory.push(cat(u32(0x02014b50),u16(45),head(crc),u16(ce.length),Buffer.alloc(10),u32(Math.min(start,max)),name,ce))
  }
  const start=pos,count=directory.length
  await write(Buffer.concat(directory))
  const len=pos-start
  if(start>=max)await write(cat(u32(0x06064b50),u64(44),u16(45),u16(45),Buffer.alloc(8),u64(count),u64(count),u64(len),u64(start),u32(0x07064b50),u32(0),u64(pos),u32(1)))
  await write(cat(u32(0x06054b50),u32(0),u16(count),u16(count),u32(len),u32(Math.min(start,max)),u16(0)))
 }finally{await out.close()}
}
function pack(bin,s,dest,items,options,progress){
 const rows=normalize(items,s.t.length)
 const settings=s.restored?null:analyze(s.t,s.d,options).settings
 const {t}=s,at=n=>({frame:n+1,timeMs:t[n]})
 const source='original'+path.extname(s.file).toLowerCase()
 const tmp=dest+'.'+crypto.randomUUID()+'.tmp',marked=path.join(s.dir,'marked.mp4')
 const report=hashes=>({
  version:'1.3',createdAt:new Date().toISOString(),frameBase:1,timeOrigin:'first video frame',sha256:hashes,
  video:{name:s.name,file:source,bytes:s.size,frames:t.length,...s.info,lastTimestampMs:t.at(-1),averageFps:t.at(-1)>0?(t.length-1)*1000/t.at(-1):null,alreadyAnnotated:!!s.restored},
  analysis:settings?{start:at(settings.lo),end:at(settings.hi),animationFps:settings.fps,animationPeriodMs:settings.period,medianVideoFrameMs:settings.step,typicalVideoFps:settings.step?1000/settings.step:null,allowedSameFrames:settings.maxFrames,toleranceMs:settings.tolerance,grayDifferenceThreshold:settings.threshold}:null,
  markerCount:rows.length,markers:rows.map((e,i)=>({id:i+1,type:e.type,redStart:at(e.first),redEnd:at(e.end),compareA:at(e.a),compareB:at(e.b),redFrameCount:e.end-e.first+1,intervalOrHoldMs:+e.ms.toFixed(3),
   ...(settings&&e.type==='疑似停帧'?{estimatedExcessMs:+Math.max(0,e.ms-Math.max(settings.step,settings.period)).toFixed(3),extraVideoFrames:Math.max(0,e.end-e.first+1-settings.maxFrames)}:{}),
   origin:s.restored&&s.restored.some(r=>r.a===e.a&&r.b===e.b&&r.type===e.type)?'embedded':e.type==='手动标记'?'manual':'automatic'}))
 })
 let stopped=false
 const check=()=>{if(stopped)throw Error('已取消导出')}
 const task=encode(bin,s,marked,rows,progress)
 const done=(async()=>{
  try{
   await task.done;check()
   await archive(tmp,[{name:source,file:s.file},{name:'marked.mp4',file:marked},{name:'report.json',json:report}],check,progress)
   check()
   const st=fs.statSync(s.file)
   if(st.size!==s.size||st.mtimeMs!==s.mtime)throw Error('原片已变更，请重新打开视频')
   await fs.promises.rename(tmp,dest)
   return dest
  }finally{for(const file of [tmp,marked])await fs.promises.unlink(file).catch(()=>{})}
 })()
 return {done,stop(){stopped=true;task.stop()}}
}
module.exports={pack}
