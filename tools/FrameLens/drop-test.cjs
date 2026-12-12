// Run with Electron. Pass a local FrameLens web session URL to exercise the browser bridge.
const {app,BrowserWindow,dialog}=require('electron')
const path=require('node:path')
const assert=require('node:assert/strict')
const web=process.argv.find(a=>a.startsWith('http://127.0.0.1:'))
let dialogs=0
dialog.showOpenDialog=async()=>{dialogs++;return {filePaths:[]}}
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents
 const js=code=>wc.executeJavaScript(code)
 wc.once('did-finish-load',async()=>{
  try{
   await js(`
    window.errors=[]
    window.alert=msg=>errors.push(msg)
    window.confirm=()=>false
    const input=document.createElement('input')
    input.type='file';input.id='dropSource';document.body.append(input)
    window.simulateDrop=(...files)=>{
     const dataTransfer=new DataTransfer()
     files.forEach(f=>dataTransfer.items.add(f))
     for(const type of ['dragover','drop']){
      const e=new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true})
      document.querySelector('#stage').dispatchEvent(e)
      if(!e.defaultPrevented || $('dropHint').hidden!==(type==='drop'))throw Error(type)
     }
    }
    true`)
   wc.debugger.attach('1.3')
   const send=(method,params)=>wc.debugger.sendCommand(method,params)
   const {root}=await send('DOM.getDocument')
   const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#dropSource'})
   await send('DOM.setFileInputFiles',{nodeId,files:[path.join(__dirname,'demo.mp4')]})
   const drop='simulateDrop(document.querySelector("#dropSource").files[0])'
   await js(drop)
   for(let j=0;j<300 && await js("$('busy').open");j++)await new Promise(r=>setTimeout(r,100))
   assert.deepEqual(await js('errors'),[])
   assert.equal(await js("$('file').textContent"),'demo.mp4')
   assert.ok(await js('t.length>1'))
   await js("$('mark').click();"+drop)
   assert.ok(await js("marks.length===1&&!$('busy').open"))
   await js("simulateDrop(new File([],'text.txt'));simulateDrop(new File([],'a.mp4'),new File([],'b.mp4'))")
   assert.equal(await js('errors.length'),2)
   assert.equal(dialogs,0)
   console.log(web?'Web drop OK':'Desktop drop OK')
   win.close()
   if(web)app.quit()
  }catch(e){console.error(e);app.exit(1)}
 })
})
if(web)app.whenReady().then(()=>new BrowserWindow({show:false}).loadURL(web))
else require('./app/main')
