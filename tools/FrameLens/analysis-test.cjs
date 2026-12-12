const assert=require('node:assert/strict')
const {summarize,measure}=require('./app/motion')
const {parse}=require('./app/trace')
const sample=x=>({dx:x,dy:0,points:20})
const m=summarize([2,8,-3].map(sample),[0,40,80,120],25)
assert.equal(m[0].speed,50)
assert.equal(m[1].speed,200)
assert.deepEqual(m[1].flags,['突加速'])
assert.deepEqual(m[2].flags,['突减速','反向'])
assert.equal(m[2].direction,180)
const repeated=summarize([0,4,0,4,0,4].map(sample),Array.from({length:7},(_,i)=>i*1000/60),30)
assert.ok(repeated.every(e=>!e.flags.length))
assert.ok(repeated.slice(1).every(e=>Math.abs(e.speed-120)<.01))
assert.deepEqual(summarize([null,sample(2)],[0,20,20],60),[null,null])
const trace=parse('"start","end"\n1000000000,1200000000\n\n"ts","dur","name","lane"\n5000000,20000000,"4743","5549"\n\n"ts","dur","name","lane"\n0,3000000,"4350552030","5549"\n')
assert.equal(trace.duration,200)
assert.equal(trace.rows[0].cpu,true)
assert.deepEqual(trace.rows[1],{start:5,ms:20,name:'GC',lane:'UI',cpu:false})
console.log('Motion and trace tests OK')
async function vision(){
 const cv=await require(process.argv[2]||require.resolve('@techstark/opencv-js',{paths:[__dirname+'/app']}))
 const a=cv.Mat.zeros(180,300,cv.CV_8UC1),b=cv.Mat.zeros(180,300,cv.CV_8UC1)
 try{
  assert.equal(measure(cv,a,b,1,1),null)
  for(let j=0;j<100;j++){
   const x=15+(73*j%260),y=15+(j*j*11%142)
   for(const [mat,dx] of [[a,0],[b,4]])cv.circle(mat,new cv.Point(x+dx,y),3+j%3,[255,0,0,0],-1)
  }
  const move=measure(cv,a,b,1,1)
  assert.ok(Math.abs(move.dx-4)<.1&&Math.abs(move.dy)<.1)
  console.log('OpenCV translation OK')
 }finally{a.delete();b.delete()}
}
if(process.argv[2])vision().catch(err=>{console.error(err);process.exitCode=1})
