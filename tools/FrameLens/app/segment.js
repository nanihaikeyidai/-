function analyze(t,d,options){
 const {lo,hi,fps,threshold}=options
 if(![lo,hi].every(Number.isInteger)||lo<0||hi>=t.length||lo>hi||!Number.isFinite(fps)||fps<1||fps>1000||![.08,.45,1.5].includes(threshold))throw Error('请检查分析范围、帧率和相似度')
 const intervals=(a,b)=>t.slice(a+1,b+1).map((v,n)=>v-t[a+n]).filter(v=>v>0).sort((a,b)=>a-b)
 let times=intervals(lo,hi)
 if(times.length<4)times=intervals(0,t.length-1)
 const step=times[times.length>>1]||0
 const period=1000/fps, tolerance=Math.min(1,period*.03,step*.08)
 const maxFrames=step?Math.max(1,Math.ceil((period-tolerance)/step)):1
 const events=[]
 let start=lo
 function finish(end,next){
  const span=t[end]-t[start]
  // Count the elapsed time up to the LAST identical sample, not the next changed sample.
  if(end>start&&span>=period-tolerance){
   const ms=span+(next>end?t[next]-t[end]:step)
   events.push({type:'疑似停帧',a:start,b:next,end,ms,excessMs:Math.max(0,ms-Math.max(step,period)),extraFrames:Math.max(0,end-start+1-maxFrames)})
  }
 }
 for(let k=lo+1;k<=hi;k++){
  const gap=t[k]-t[k-1]
  if(gap<=0||gap>step*1.6){
   finish(k-1,k-1)
   events.push({a:k-1,b:k,ms:gap,type:gap<=0?'时间戳异常':'时间间隔'})
   start=k
  }else if(d[k]>threshold){
   finish(k-1,k)
   start=k
  }
 }
 finish(hi,hi)
 return {step,events,settings:{lo,hi,fps,threshold,step,period,tolerance,maxFrames}}
}
module.exports={analyze}
