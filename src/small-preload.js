// The small window can read what it shows, tick the next thing, note a glass, and open Forty.
const { contextBridge, ipcRenderer } = require('electron');

const call = (name) => (...a) => ipcRenderer.invoke(`small:${name}`, ...a);
contextBridge.exposeInMainWorld('small', { onChanged: (fn) => ipcRenderer.on('small:changed', () => fn()), get: call('get'), tick: call('tick'), undo: call('undo'), drink: call('drink'), add: call('add'), open: call('open'), close: call('close') });
