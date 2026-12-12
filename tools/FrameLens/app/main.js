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
const extensions=['mp4','mov','mkv','avi','webm','m4v','ts','flv']
ipcMain.handle('open',async(_,file)=>{
 if(job)return
 if(file===undefined){
  const result=await dialog.showOpenDialog(win,{filters:[{name:'视频',extensions}]})
  file=result.filePaths[0]
  if(!file)return
 }
 if(typeof file!=='string'||!path.isAbsolute(file)||!extensions.includes(path.extname(file).slice(1).toLowerCase())||!fs.statSync(file).isFile())
  throw Error('请拖入一个本地视频文件')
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
 return require('./evidence')(s,events,dest)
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
