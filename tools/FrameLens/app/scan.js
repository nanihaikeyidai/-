const fs=require('fs'),path=require('path'),{spawn}=require('child_process')
function detect(t,d,hold=80,threshold=.45){
 const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
 const dt=t.map((v,i)=>i?v-t[i-1]:0), step=median(dt.filter(v=>v>0))||0, events=[]
 for(let i=1;i<t.length;i++){
  if(step && dt[i]>step*1.6)events.push({a:i-1,b:i,type:'时间间隔',ms:dt[i]})
  if(dt[i]<=0)events.push({a:i-1,b:i,type:'时间戳异常',ms:dt[i]})
 }
 for(let i=1;i<t.length;){
  if(d[i]>threshold){i++;continue}
  let start=i-1
  while(i<t.length && d[i]<=threshold)i++
  const ms=t[i-1]-t[start]+step
  if(ms>=hold-.01 && (d[start]>threshold||d[i]>threshold))
   events.push({a:start,b:Math.min(i,t.length-1),end:i-1,ms,type:'疑似停帧'})
 }
 return {step,events:events.sort((a,b)=>a.a-b.a)}
}
function scan(bin,file,dir,progress){
 const args=['-hide_banner','-nostdin','-nostats','-loglevel','info','-protocol_whitelist','file','-format_whitelist','mov,matroska,webm,avi,mpegts,flv,mpeg,mov,mp4,m4a,3gp,3g2,mj2','-i',file,
 '-filter_complex',"[0:V:0]settb=1/1000000,setpts=PTS-STARTPTS,showinfo=checksum=0,split=2[main][tmp];[tmp]scale=160:90:flags=area,format=gray[g]",
 '-map','[main]','-fps_mode','passthrough','-c:v','mjpeg','-threads','3','-q:v','2','-pix_fmt','yuvj444p','-start_number','0','-f','image2','%08d.jpg',
 '-map','[g]','-fps_mode','passthrough','-threads','1','-f','rawvideo','pipe:1']
 const p=spawn(bin,args,{cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe']})
 let t=[],d=[],last,rest=Buffer.alloc(0),tail='',err='',duration=0,reason=''
 const stop=(msg='已取消分析')=>{reason=msg;p.kill()}
 p.stderr.setEncoding('utf8')
 p.stderr.on('data',s=>{
  err=(err+s).slice(-1000)
  let lines=(tail+s).split(/\r?\n/);tail=lines.pop()
  for(const line of lines){
   let m=line.match(/showinfo.*?\bn:\s*(\d+)\s+pts:\s*(-?\d+)/)
   if(m){t[+m[1]]=+m[2]/1000;continue}
   m=line.match(/Duration: (\d+):(\d+):([\d.]+)/)
   if(m)duration=(+m[1]*3600 + +m[2]*60 + +m[3])*1000
  }
 })
 p.stdout.on('data',buf=>{
  rest=Buffer.concat([rest,buf])
  while(rest.length>=14400){
   let now=rest.subarray(0,14400),sum=0
   if(last)for(let i=0;i<14400;i++)sum+=Math.abs(now[i]-last[i])
   d.push(sum/14400);last=now;rest=rest.subarray(14400)
   if(d.length%30===0&&!reason){
    progress({n:d.length,time:t.at(-1)||0,duration})
    try{
     const st=fs.statfsSync(dir)
     if(st.bavail*st.bsize<600*1024**2||d.length>=100000)stop('缓存空间不足或超过 10 万帧，请截取短片分析。')
    }catch{}
   }
  }
 })
 const done=new Promise((resolve,reject)=>{
  p.on('error',reject)
  p.on('close',code=>{
   if(reason)return reject(Error(reason))
   if(code||!d.length||t.length!==d.length||t.includes(undefined)||fs.readdirSync(dir).length!==t.length)
    return reject(Error('无法完整解码视频，请检查格式、磁盘空间或文件完整性。\n'+err))
   resolve({t,d})
  })
 })
 return {stop,done}
}
module.exports={scan,detect}
