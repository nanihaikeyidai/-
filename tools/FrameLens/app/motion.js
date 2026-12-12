'use strict'
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')

function measure(cv,prev,now,sx,sy){
 const owned=[]
 function mat(){const m=new cv.Mat();owned.push(m);return m}
 try{
  const a=mat(),b=mat(),ok=mat(),err=mat(),back=mat(),valid=mat(),e=mat()
  cv.goodFeaturesToTrack(prev,a,140,.012,6)
  if(a.rows<4)return null
  cv.calcOpticalFlowPyrLK(prev,now,a,b,ok,err)
  cv.calcOpticalFlowPyrLK(now,prev,b,back,valid,e)
  const vectors=[]
  for(let j=0;j<a.rows;j++){
   const k=2*j,x=a.data32F[k],y=a.data32F[k+1],u=b.data32F[k],v=b.data32F[k+1]
   if(!ok.data[j]||!valid.data[j]||err.data32F[j]>25||u<0||u>=now.cols||v<0||v>=now.rows)continue
   if(Math.hypot(back.data32F[k]-x,back.data32F[k+1]-y)>1.2)continue
   vectors.push([(u-x)*sx,(v-y)*sy])
  }
  if(vectors.length<Math.max(4,a.rows*.25))return null
  const med=k=>vectors.map(v=>v[k]).sort((a,b)=>a-b)[vectors.length>>1]
  const dx=med(0),dy=med(1)
  const points=vectors.filter(([x,y])=>Math.hypot((x-dx)/sx,(y-dy)/sy)<1.8).length
  return points>=Math.max(4,vectors.length*.5)?{dx,dy,points}:null
 }finally{for(const m of owned)m.delete()}
}
function summarize(raw,t,fps){
 const out=[]
 let prev=null
 for(let k=0;k<raw.length;k++){
  const v=raw[k],dt=t[k+1]-t[k]
  if(!v||dt<=0){out.push(null);prev=null;continue}
  const distance=Math.hypot(v.dx,v.dy)
  const direction=distance<.25?null:(Math.atan2(v.dy,v.dx)*180/Math.PI+360)%360
  let x=v.dx,y=v.dy,j=k
  // Sum the displacement across one animation tick to suppress duplicated video samples.
  while(j>0&&raw[j-1]&&t[j]>t[j-1]&&t[k+1]-t[j]<1000/fps-.5){
   j--;x+=raw[j].dx;y+=raw[j].dy
  }
  const span=t[k+1]-t[j],speed=Math.hypot(x,y)*1000/span
  const flags=[]
  const full=span>=1000/fps-.5
  const acceleration=prev&&full?(speed-prev.speed)*1000/dt:null
  if(prev&&full){
   const threshold=Math.max(25,.5*prev.speed)
   if(speed-prev.speed>threshold)flags.push('突加速')
   if(prev.speed-speed>threshold)flags.push('突减速')
   if(speed>20&&prev.speed>20&&x*prev.x+y*prev.y<-.7071*Math.hypot(x,y)*Math.hypot(prev.x,prev.y))flags.push('反向')
  }
  out.push({...v,distance,direction,speed,instant:distance*1000/dt,acceleration,flags})
  prev=full?{x,y,speed}:null
 }
 return out
}
function startFlow(bin,s,{lo,hi,fps,rect},progress){
 if(![lo,hi].every(Number.isInteger)||lo<0||hi>=s.t.length||lo>=hi||!Number.isFinite(fps)||fps<1||fps>1000)throw Error('请选取至少两帧，并检查动画帧率')
 const {width:W,height:H}=s.info
 const [x,y,w,h]=rect||[0,0,W,H]
 if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||x+w>W||y+h>H||w<32||h<32)throw Error('请框选至少 32 × 32 像素的区域')
 const worker=new Worker(__filename,{workerData:{bin,dir:s.dir,lo,hi,fps,t:s.t.slice(lo,hi+1),x,y,w,h}})
 const done=new Promise((resolve,reject)=>{
  worker.on('message',msg=>{
   if(msg.error)reject(Error(msg.error))
   else if(msg.result)resolve(msg.result)
   else progress(msg)
  })
  worker.once('error',reject)
  worker.once('exit',()=>reject(Error('光流任务已停止')))
 })
 return {done,stop:()=>worker.postMessage('cancel')}
}
async function run({bin,dir,lo,hi,fps,t,x,y,w,h}){
 const local=path.join(__dirname,'..','opencv.js')
 const cv=await require(fs.existsSync(local)?local:'@techstark/opencv-js')
 const scale=Math.min(1,800/w,600/h),width=Math.max(32,Math.round(w*scale)),height=Math.max(32,Math.round(h*scale))
 const size=width*height,raw=[]
 let prev=null,cancel=false,n=0,part=Buffer.alloc(size),used=0,errors=''
 const child=spawn(bin,['-nostdin','-loglevel','error','-start_number',String(lo),'-i','%08d.jpg','-frames:v',String(hi-lo+1),'-vf','crop='+[w,h,x,y].join(':')+':exact=1,scale='+width+':'+height+',format=gray','-threads','1','-f','rawvideo','pipe:1'],{cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe']})
 parentPort.on('message',()=>{cancel=true;child.kill()})
 child.stderr.on('data',b=>errors=(errors+b).slice(-300))
 const exit=new Promise(resolve=>{child.on('error',e=>{errors=e.message;resolve(-1)});child.on('close',resolve)})
 try{
  for await(const buf of child.stdout){
   for(let offset=0;offset<buf.length;){
    const len=Math.min(size-used,buf.length-offset)
    buf.copy(part,used,offset,offset+len);used+=len;offset+=len
    if(used!==size)continue
    used=0
    const mat=cv.matFromArray(height,width,cv.CV_8UC1,part)
    if(prev){raw.push(measure(cv,prev,mat,w/width,h/height));prev.delete()}
    prev=mat;n++
    if(n%10===0)parentPort.postMessage({analysis:'光流',n,total:t.length})
   }
  }
  const code=await exit
  if(cancel)throw Error('已取消光流分析')
  if(code||n!==t.length)throw Error('无法读取选段 '+errors)
  parentPort.postMessage({result:summarize(raw,t,fps)})
 }finally{prev?.delete();child.kill()}
}
if(!isMainThread)run(workerData).catch(e=>parentPort.postMessage({error:String(e.message||e)})).finally(()=>parentPort.close())
module.exports={startFlow,summarize,measure}
