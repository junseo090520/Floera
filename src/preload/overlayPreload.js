const { contextBridge, ipcRenderer } = require('electron');

const listen = (channel) => (callback) => ipcRenderer.on(channel, (_event, payload) => callback(payload));

contextBridge.exposeInMainWorld('floera', {
  onSettings: listen('overlay:settings'),
  onRenderMode: listen('overlay:render-mode'),
  onPower: listen('overlay:power'),
  onWindows: listen('overlay:windows'),
  onIcons: listen('overlay:icons'),
  onCursor: listen('overlay:cursor'),
  setInteractive: (interactive) => ipcRenderer.send('overlay:set-interactive', interactive),
});
