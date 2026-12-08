const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('hud',{get:()=>ipcRenderer.invoke('get'),do:(k,v)=>ipcRenderer.send('do',{k,v}),on:(f)=>ipcRenderer.on('state',(_,s)=>f(s))});
