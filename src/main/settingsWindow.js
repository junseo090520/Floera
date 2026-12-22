// 설정 창: 필요할 때만 만들고, 닫으면 메모리에서 해제한다.
const { BrowserWindow } = require('electron');
const path = require('node:path');

const WINDOW_SIZE = { width: 400, height: 620 };

let window = null;

function open() {
  if (window) {
    if (window.isMinimized()) window.restore();
    window.focus();
    return;
  }
  window = new BrowserWindow({
    ...WINDOW_SIZE,
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    title: 'Floera 설정',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/settingsPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.removeMenu();
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => { window = null; });
  window.loadFile(path.join(__dirname, '../html/settings.html'));
}

const isSender = (webContents) => window !== null && window.webContents === webContents;

function sendSettings(settings) {
  window?.webContents.send('settings:changed', settings);
}

module.exports = { open, isSender, sendSettings };
