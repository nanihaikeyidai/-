const fs=require('fs'),path=require('path'),{spawn}=require('child_process')
function scan(bin,file,dir,progress){
 const info={}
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
   if(!info.codec&&line.includes('Video:'))info.codec=line.match(/Video:\s*(\w+)/)?.[1]
   if(!info.width&&line.includes('showinfo')){
    const sz=line.match(/\bs:(\d+)x(\d+)/)
    if(sz){info.width=+sz[1];info.height=+sz[2]}
   }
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
   resolve({t,d,info:{...info,durationMs:duration||null}})
  })
 })
 return {stop,done}
}
module.exports={scan}
