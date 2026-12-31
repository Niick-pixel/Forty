// What a break, a stand and the guide can do. Nothing else in the app is reachable from them.
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (fn) => { ipcRenderer.on(channel, (_e, v) => fn(v)); };
contextBridge.exposeInMainWorld('rest', {
  onBreak: on('rest:break'), onNote: on('rest:note'), onWaiting: on('rest:waiting'), onStand: on('rest:stand'), onState: on('rest:state'), onClosing: on('rest:closing'), onTheme: on('rest:theme'),
  act: (what, arg) => ipcRenderer.invoke('restwin:act', what, arg),
  size: (w, h) => ipcRenderer.invoke('restwin:size', w, h),
  guide: () => ipcRenderer.invoke('restwin:guide'),
  remember: (what, value) => ipcRenderer.invoke('restwin:remember', what, value),
});
