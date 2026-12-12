const fs=require('node:fs'), path=require('node:path'),{spawn}=require('node:child_process')
const signature=Buffer.from('8cd5956e15f5496ca83e4c91b3314892','hex')
const magic=Buffer.from('FLMARK01')
const types=['手动标记','疑似停帧','时间间隔','时间戳异常']
function normalize(rows,count){
 if(!Array.isArray(rows)||rows.length>3*count)throw Error('标记数量无效')
 return rows.map(({a,b,type,ms,end})=>{
  if(!types.includes(type)||![a,b].every(Number.isInteger)||a<0||a>b||b>=count||!Number.isFinite(ms))throw Error('标记数据无效')
  const first=type==='疑似停帧'?a:b
  const last=type==='疑似停帧'&&end===b-1&&end>=a?end:b
  return {a,b,type,ms,first,end:last}
 })
}
// An MP4 user-defined box at EOF lets a local reader recover the list without a sidecar.
function embed(file,count,rows){
 const data=Buffer.from(JSON.stringify({version:1,count,rows}))
 const box=Buffer.alloc(data.length+36)
 box.writeUInt32BE(box.length);box.write('uuid',4);signature.copy(box,8)
 data.copy(box,24);box.writeUInt32BE(box.length,box.length-12);magic.copy(box,box.length-8)
 fs.appendFileSync(file,box)
}
function recover(file,count){
 const fd=fs.openSync(file,'r')
 try{
  const size=fs.fstatSync(fd).size,tail=Buffer.alloc(12)
  if(size<36||fs.readSync(fd,tail,0,12,size-12)!==12||!tail.subarray(4).equals(magic))return null
  const n=tail.readUInt32BE()
  if(n<36||n>size||n>32*1024*1024)return null
  const box=Buffer.alloc(n)
  if(fs.readSync(fd,box,0,n,size-n)!==n||box.readUInt32BE()!==n||box.toString('ascii',4,8)!=='uuid'||!box.subarray(8,24).equals(signature))return null
  const obj=JSON.parse(box.toString('utf8',24,n-12))
  return obj.version===1&&obj.count===count?normalize(obj.rows,count):null
 }catch{return null}finally{fs.closeSync(fd)}
}
function filters(rows,restored){
 const chain=['settb=1/1000000','setpts=PTS-STARTPTS','pad=ceil(iw/2)*2:ceil(ih/2)*2','format=yuv420p']
 if(!restored)chain.push("drawtext=fontfile=label.ttf:text='F%{eif\\:n+1\\:d\\:6}  %{pts\\:hms}':fontsize='max(6,min(w/16,h/23))':fontcolor=white:x='max(4,min(w,h)*0.048)':y='h-th-max(4,min(w,h)*0.048)':box=1:boxborderw=5:boxcolor=black@0.78")
 const ranges=[]
 for(const {first,end} of [...rows].sort((x,y)=>x.first-y.first)){
  const prev=ranges.at(-1)
  if(prev&&prev[1]+1>=first)prev[1]=Math.max(end,prev[1])
  else ranges.push([first,end])
 }
 function expression(lo,hi){
  if(hi-lo===1)return 'between(n,'+ranges[lo].join(',')+')'
  const mid=(hi+lo)>>1
  return 'if(lt(n,'+ranges[mid][0]+'),'+expression(lo,mid)+','+expression(mid,hi)+')'
 }
 if(ranges.length)chain.push("drawbox=x=0:y=0:w=iw:h=ih:t='max(2,ceil(min(iw,ih)/65))':color=red:enable='"+expression(0,ranges.length)+"'")
 return chain.join(',')
}
function encode(bin,s,dest,items,progress){
 const rows=normalize(items,s.t.length)
 const tmp=path.join(path.dirname(dest),'.framelens-'+require('crypto').randomUUID()+'.mp4')
 const stat=fs.statSync(s.file)
 if(stat.size!==s.size||stat.mtimeMs!==s.mtime)throw Error('原视频已更改，请重新打开。')
 if(path.resolve(dest).toLowerCase()===path.resolve(s.file).toLowerCase())throw Error('请另存为新文件，保留原视频。')
 if(!s.restored){
  const fonts=process.platform==='win32'?['consola.ttf','cour.ttf','arial.ttf'].map(f=>path.join(process.env.SystemRoot||'C:\\Windows','Fonts',f)):['/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf','/usr/share/fonts/truetype/liberation2/LiberationMono-Regular.ttf']
  const font=fonts.find(f=>fs.existsSync(f))
  if(!font)throw Error('未找到标注字体，请确认系统字体可用。')
  fs.copyFileSync(font,path.join(s.dir,'label.ttf'))
 }
 fs.writeFileSync(path.join(s.dir,'overlay.txt'),filters(rows,!!s.restored))
 const args=['-hide_banner','-nostdin','-nostats','-loglevel','error','-progress','pipe:1','-protocol_whitelist','file','-i',s.file,'-map','0:V:0','-map','0:a:0?','-map_metadata','-1','-map_chapters','-1','-/filter:v','overlay.txt','-fps_mode','passthrough','-enc_time_base:v','1:1000000','-c:v','libopenh264','-profile:v','high','-allow_skip_frames','0','-b:v','16M','-maxrate','32M','-video_track_timescale','1000000','-c:a','aac','-b:a','160k','-movflags','+faststart','-n',tmp]
 const p=spawn(bin,args,{cwd:s.dir,windowsHide:true,stdio:['ignore','pipe','pipe']})
 let stopped=false,error='',frames=0,tail=''
 p.stderr.on('data',b=>error=(error+b).slice(-700))
 p.stdout.on('data',b=>{
  let lines=(tail+b).split(/\r?\n/);tail=lines.pop()
  for(const line of lines)if(/^frame=\s*\d+/.test(line)){
   frames=Number(line.split('=')[1]);progress({exporting:true,n:frames,total:s.t.length})
  }
 })
 const done=new Promise((resolve,reject)=>{
  p.once('error',err=>error=err.message)
  p.once('close',code=>{
   try{
    if(stopped)throw Error('已取消导出')
    if(code!==0||frames!==s.t.length)throw Error('视频导出失败或帧数不匹配，请检查编码支持与磁盘空间。\n'+error)
    embed(tmp,frames,rows)
    fs.renameSync(tmp,dest)
    resolve(dest)
   }catch(e){try{fs.unlinkSync(tmp)}catch{}reject(e)}
  })
 })
 return {done,stop(){stopped=true;p.kill()}}
}
module.exports={encode,recover,normalize}
