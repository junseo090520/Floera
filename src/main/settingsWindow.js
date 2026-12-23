// 설정 창: 필요할 때만 만들고, 닫으면 메모리에서 해제한다.
const { BrowserWindow, screen } = require('electron');
const path = require('node:path');

const WINDOW_SIZE = { width: 370, height: 496 };
const SCREEN_MARGIN = 60;

let window = null;

function open() {
  if (window) {
    if (window.isMinimized()) window.restore();
    window.focus();
    return;
  }
  window = new BrowserWindow({
    width: WINDOW_SIZE.width,
    // 작은 화면에서는 창을 줄이고 내용을 스크롤한다.
    height: Math.min(WINDOW_SIZE.height, screen.getPrimaryDisplay().workAreaSize.height - SCREEN_MARGIN),
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    title: 'Floera 설정',
    icon: path.join(__dirname, '../assets/icon.ico'),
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
