const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('api',{
 open:()=>ipcRenderer.invoke('open'),cancel:()=>ipcRenderer.invoke('cancel'),
 detect:(h,l)=>ipcRenderer.invoke('detect',h,l),save:e=>ipcRenderer.invoke('save',e),
 progress:f=>ipcRenderer.on('progress',(_,p)=>f(p))
})
