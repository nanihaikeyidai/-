const fs=require('fs'),path=require('path')
const frame=(s,i)=>path.join(s.dir,String(i).padStart(8,'0')+'.jpg')
module.exports=async function evidence(s,events,dest){
 const rows=['标记,起始帧,结束帧,起始时间_ms,结束时间_ms,帧间隔或持续_ms,文件夹']
 for(const [k,e] of events.entries()){
  if(!Number.isInteger(e.a)||!Number.isInteger(e.b)||e.a<0||e.a>e.b||e.b>=s.t.length)throw Error('标记范围错误')
  let sub=String(k+1).padStart(3,'0')+'_F'+(e.a+1)+'-F'+(e.b+1)
  const folder=path.join(dest,sub)
  await fs.promises.mkdir(folder)
  const wanted=new Set()
  for(let n of [e.a,e.b])for(let i=n-2;i<=n+2;i++)if(i>=0&&i<s.t.length)wanted.add(i)
  for(let i of wanted)await fs.promises.copyFile(frame(s,i),path.join(folder,'F'+String(i+1).padStart(6,'0')+'_'+s.t[i]+'ms.jpg'))
  rows.push([['时间间隔','时间戳异常','疑似停帧'].includes(e.type)?e.type:'手动标记',e.a+1,e.b+1,s.t[e.a],s.t[e.b],Number(e.ms).toFixed(3),sub].join(','))
 }
 await fs.promises.writeFile(path.join(dest,'markers.csv'),'\ufeff'+rows.join('\r\n'))
 await fs.promises.writeFile(path.join(dest,'frames.csv'),'\ufeff帧,相对PTS_ms,间隔_ms,瞬时FPS,灰度平均差\n'+s.t.map((v,i)=>{const dt=v-s.t[i-1];return [i+1,v,i?dt.toFixed(3):'',dt>0?(1000/dt).toFixed(3):'',s.d[i].toFixed(5)].join(',')}).join('\n'))
 await fs.promises.writeFile(path.join(dest,'source.txt'),s.name)
 return dest
}
