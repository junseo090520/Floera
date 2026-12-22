const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('floera', {
  load: () => ipcRenderer.invoke('settings:load'),
  update: (changes) => ipcRenderer.invoke('settings:update', changes),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('settings:set-launch-at-login', enabled),
  quit: () => ipcRenderer.invoke('app:quit'),
  onChanged: (callback) => ipcRenderer.on('settings:changed', (_event, settings) => callback(settings)),
});
