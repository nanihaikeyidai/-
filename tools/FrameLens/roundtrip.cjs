const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {scan}=require('./app/scan'),{encode,recover}=require('./app/video')
const {analyze}=require('./app/segment')
const root=fs.mkdtempSync(path.join(require('os').tmpdir(),'FrameLens-test-'))
const bin=process.argv[2]?path.resolve(process.argv[2]):process.platform==='win32'?path.join(__dirname,'ffmpeg.exe'):'ffmpeg'
async function read(file){
 const dir=fs.mkdtempSync(path.join(root,'frames-'))
 const {t,d}=await scan(bin,file,dir,()=>{}).done
 const {size,mtimeMs:mtime}=fs.statSync(file)
 return {file,t,d,size,mtime,dir,restored:recover(file,t.length)}
}
async function run(){
 const s=await read(path.join(__dirname,'demo.mp4'))
 const dest=path.join(root,'标注 视频.mp4')
 const rows=analyze(s.t,s.d,{lo:0,hi:s.t.length-1,fps:30,threshold:.45}).events
 rows.push({type:'手动标记',a:73,b:74,ms:s.t[74]-s.t[73]})
 await encode(bin,s,dest,rows,()=>{}).done
 const out=await read(dest)
 assert.equal(out.t.length,115)
 assert.deepEqual(out.t,s.t)
 assert.deepEqual(out.restored.map(e=>[e.first+1,e.end+1]),[[15,25],[41,41],[75,75]])
 console.log('FrameLens export and reimport OK')
}
run().finally(()=>fs.rmSync(root,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1})
