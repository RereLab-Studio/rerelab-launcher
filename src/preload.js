'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('dream', {
  call: (name, ...args) => ipcRenderer.invoke('api', name, ...args),
  pathOf: (file) => webUtils.getPathForFile(file),
});
