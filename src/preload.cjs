// Sandboxed preload: exposes a minimal, promise-based bridge to the renderer.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vtx', {
  paths: () => ipcRenderer.invoke('vtx:paths'),
  log: (message) => ipcRenderer.invoke('vtx:log', message),
  messageBox: (options) => ipcRenderer.invoke('vtx:message-box', options),
  saveWav: (bytes, suggestedName) => ipcRenderer.invoke('vtx:save-wav', bytes, suggestedName),
  chooseMediaFile: () => ipcRenderer.invoke('vtx:choose-media-file'),
  analyzeReference: (request) => ipcRenderer.invoke('vtx:analyze-reference', request),
  historyAppend: (entry) => ipcRenderer.invoke('vtx:history-append', entry),
  historyDelete: () => ipcRenderer.invoke('vtx:history-delete'),
});
