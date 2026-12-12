const assert=require('node:assert/strict')
const {analyze}=require('./app/segment')
function run(fps,video,groups,lo=0,hi,offset=0){
 const d=groups.flatMap(n=>[5,...Array(n-1).fill(0)])
 const t=d.map((_,i)=>Math.round(i*1000000/video)/1000+(i>3?offset:0))
 return analyze(t,d,{lo,hi:hi??d.length-1,fps,threshold:.45}).events
}
assert.equal(run(30,60,[2,2,2,2]).length,0)
assert.equal(run(30,59.94,[2,2,2,2]).length,0)
assert.equal(run(24,60,[2,3,2,3,2]).length,0)
assert.equal(run(30,120,[4,4,4,4]).length,0)
assert.equal(run(60,60,[1,1,2,1]).length,1)
assert.equal(run(30,30,[1,1,2,1]).length,1)
assert.equal(run(30,60,[2,3,2])[0].extraFrames,1)
assert.equal(run(30,60,[2,10,2],12,13).length,0)
assert.equal(run(30,60,[2,10,2],3,4).length,0)
const e=run(30,60,[2,10,2],3,8)[0]
assert.deepEqual([e.a,e.b,e.end],[3,8,8])
assert.equal(run(30,60,[2,2,2,2],0,7,100)[0].type,'时间间隔')
console.log('Segment tests OK')
