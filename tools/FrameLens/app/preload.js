const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('api',{
 flow:opts=>ipcRenderer.invoke("flow",opts),trace:()=>ipcRenderer.invoke("trace"),
 video:rows=>ipcRenderer.invoke('video',rows),open:file=>ipcRenderer.invoke('open',file?webUtils.getPathForFile(file):undefined),cancel:()=>ipcRenderer.invoke('cancel'),
 pack:(rows,opts)=>ipcRenderer.invoke('pack',rows,opts),detect:opts=>ipcRenderer.invoke('detect',opts),save:e=>ipcRenderer.invoke('save',e),
 progress:f=>ipcRenderer.on('progress',(_,p)=>f(p))
})
