const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('api',{
 flow:opts=>ipcRenderer.invoke("flow",opts),trace:()=>ipcRenderer.invoke("trace"),
 video:rows=>ipcRenderer.invoke('video',rows),open:()=>ipcRenderer.invoke('open'),cancel:()=>ipcRenderer.invoke('cancel'),
 pack:(rows,opts)=>ipcRenderer.invoke('pack',rows,opts),detect:opts=>ipcRenderer.invoke('detect',opts),save:e=>ipcRenderer.invoke('save',e),
 progress:f=>ipcRenderer.on('progress',(_,p)=>f(p))
})
