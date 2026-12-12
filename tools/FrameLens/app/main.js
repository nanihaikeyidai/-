const {app,BrowserWindow,ipcMain,dialog,protocol,net}=require('electron')
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{scan}=require('./scan')
let win,job,current,id=0
const {encode,recover}=require('./video')
const bin=process.platform==='win32'?path.join(__dirname,'..','ffmpeg.exe'):'ffmpeg'
const frame=(s,i)=>path.join(s.dir,String(i).padStart(8,'0')+'.jpg')
const remove=dir=>fs.rm(dir,{recursive:true,force:true,maxRetries:5},()=>{})
protocol.registerSchemesAsPrivileged([{scheme:'frame',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
app.whenReady().then(()=>{
 protocol.handle('frame',r=>{
  const m=/^frame:\/\/cache\/(\d+)\/(\d+)$/.exec(r.url)
  if(!m||!current||+m[1]!==current.id||+m[2]>=current.t.length)return new Response('',{status:404})
  return net.fetch(pathToFileURL(frame(current,+m[2])).href)
 })
 win=new BrowserWindow({width:1420,height:880,minWidth:1050,minHeight:690,backgroundColor:'#101318',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true}})
 win.removeMenu()
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.loadFile(path.join(__dirname,'index.html'))
})
app.on('window-all-closed',()=>{
 job?.stop()
 if(current)try{fs.rmSync(current.dir,{recursive:true,force:true})}catch{}
 app.quit()
})
ipcMain.handle('open',async()=>{
 if(job)return
 const {filePaths:[file]}=await dialog.showOpenDialog(win,{filters:[{name:'视频',extensions:['mp4','mov','mkv','avi','webm','m4v','ts','flv']}]})
 if(!file)return
 let dir=fs.mkdtempSync(path.join(app.getPath('temp'),'FrameLens-'))
 try{
  job=scan(bin,file,dir,v=>{if(!win.isDestroyed())win.webContents.send('progress',v)})
  const {t,d,info}=await job.done
  const {size,mtimeMs:mtime}=fs.statSync(file)
  const restored=recover(file,t.length)
  if(current)remove(current.dir)
  current={t,d,info,dir,file,size,mtime,restored,id:++id,name:path.basename(file)}
  return {t,d,id,name:current.name,restored}
 }catch(e){remove(dir);throw e}finally{job=null}
})
ipcMain.handle('cancel',()=>job?.stop())
ipcMain.handle('detect',(_,options)=>current&&require('./segment').analyze(current.t,current.d,options))
ipcMain.handle('save',async(_,events)=>{
 const s=current
 if(!s||!Array.isArray(events)||!events.length)return
 const {filePaths:[dir]}=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']})
 if(!dir)return
 const dest=fs.mkdtempSync(path.join(dir,'FrameLens-'))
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
})
ipcMain.handle('video',async(_,items)=>{
 const s=current
 if(!s||job)return
 const {filePath}=await dialog.showSaveDialog(win,{title:'导出标注视频',defaultPath:path.parse(s.name).name+'-标注.mp4',filters:[{name:'MP4 视频',extensions:['mp4']}]})
 if(!filePath)return
 const dest=/\.mp4$/i.test(filePath)?filePath:filePath+'.mp4'
 if(dest!==filePath&&fs.existsSync(dest))throw Error('同名文件已存在，请换一个文件名。')
 try{
  job=encode(bin,s,dest,items,v=>{if(!win.isDestroyed())win.webContents.send('progress',v)})
  return await job.done
 }finally{job=null}
})
ipcMain.handle('pack',async(_,items,options)=>{
 const s=current
 if(!s||job)return
 const {filePath}=await dialog.showSaveDialog(win,{title:'保存测试包',defaultPath:path.parse(s.name).name+'-FrameLens.zip',filters:[{name:'ZIP 测试包',extensions:['zip']}]})
 if(!filePath)return
 const dest=/\.zip$/i.test(filePath)?filePath:filePath+'.zip'
 if(dest!==filePath&&fs.existsSync(dest))throw Error('同名文件已存在，请换一个文件名。')
 try{
  job=require('./pack').pack(bin,s,dest,items,options,v=>{if(!win.isDestroyed())win.webContents.send('progress',v)})
  return await job.done
 }finally{job=null}
})
ipcMain.handle('flow',async(_,options)=>{
 if(job||!current)throw Error('请先加载视频，等待当前任务完成')
 try{
  job=require('./motion').startFlow(bin,current,options,v=>{if(!win.isDestroyed())win.webContents.send('progress',v)})
  return await job.done
 }finally{job=null}
})
ipcMain.handle('trace',async()=>{
 if(!current||job)return
 const {filePaths:[file]}=await dialog.showOpenDialog(win,{title:'打开 Perfetto Trace',filters:[{name:'Perfetto / Chrome Trace',extensions:['perfetto-trace','trace','pftrace','pb','json','gz','ctrace']},{name:'全部文件',extensions:['*']}]})
 if(!file)return
 try{job=require('./trace').loadTrace(file);return await job.done}finally{job=null}
})
