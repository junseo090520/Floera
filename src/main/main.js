// 앱의 시작점: 각 모듈을 연결하고 앱의 생명주기를 관리한다.
const { app, ipcMain } = require('electron');
const settingsStore = require('./settingsStore');
const overlayWindows = require('./overlayWindows');
const settingsWindow = require('./settingsWindow');
const tray = require('./tray');

// Windows 시작 시 자동 실행된 경우를 구분하는 실행 인자. 이때는 설정 창을 열지 않는다.
const HIDDEN_LAUNCH_ARG = '--hidden';

function applySettings(settings) {
  overlayWindows.applySettings(settings);
  settingsWindow.sendSettings(settings);
  tray.refresh(settings);
}

function updateSettings(changes) {
  const settings = settingsStore.update(changes);
  applySettings(settings);
  return settings;
}

function getLaunchAtLogin() {
  return {
    // 개발 모드에서는 electron.exe 자체가 등록되므로 설치된 앱에서만 허용한다.
    available: app.isPackaged,
    enabled: app.isPackaged && app.getLoginItemSettings({ args: [HIDDEN_LAUNCH_ARG] }).openAtLogin,
  };
}

function registerSettingsIpc() {
  const handleFromSettings = (channel, handler) => {
    ipcMain.handle(channel, (event, payload) => {
      if (!settingsWindow.isSender(event.sender)) throw new Error('허용되지 않은 요청입니다.');
      return handler(payload);
    });
  };

  handleFromSettings('settings:load', () => ({
    settings: settingsStore.get(),
    defaults: settingsStore.DEFAULTS,
    ranges: settingsStore.RANGES,
    launchAtLogin: getLaunchAtLogin(),
  }));
  handleFromSettings('settings:update', (changes) => updateSettings(changes));
  handleFromSettings('settings:set-launch-at-login', (enabled) => {
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: enabled === true, args: [HIDDEN_LAUNCH_ARG] });
    }
    return getLaunchAtLogin();
  });
  handleFromSettings('app:quit', () => app.quit());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // 이미 실행 중일 때 다시 실행하면 설정 창을 보여준다.
  app.on('second-instance', () => settingsWindow.open());
  // 창이 모두 닫혀도 트레이에서 계속 실행한다.
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => overlayWindows.stop());

  app.whenReady().then(() => {
    app.setAppUserModelId('com.floera.app');
    settingsStore.load();
    registerSettingsIpc();
    tray.create({
      onOpenSettings: settingsWindow.open,
      onUpdateSettings: updateSettings,
      onQuit: () => app.quit(),
    });
    overlayWindows.start();
    applySettings(settingsStore.get());
    if (!process.argv.includes(HIDDEN_LAUNCH_ARG)) settingsWindow.open();
  });
}
