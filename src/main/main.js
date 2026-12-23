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

// 설치하지 않고 실행하면 electron.exe가 등록되므로, 어떤 앱을 열지 프로젝트 폴더도 함께 넘긴다.
function getLoginItem() {
  const args = app.isPackaged ? [HIDDEN_LAUNCH_ARG] : [app.getAppPath(), HIDDEN_LAUNCH_ARG];
  return { path: process.execPath, args };
}

// 작업 관리자의 시작 앱에서 꺼 두었으면 등록되어 있어도 꺼진 것으로 본다.
function isLaunchedAtLogin() {
  const { openAtLogin, executableWillLaunchAtLogin } = app.getLoginItemSettings(getLoginItem());
  return openAtLogin && executableWillLaunchAtLogin;
}

function setLaunchAtLogin(enabled) {
  app.setLoginItemSettings({ ...getLoginItem(), openAtLogin: enabled === true });
  return isLaunchedAtLogin();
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
    launchAtLogin: isLaunchedAtLogin(),
  }));
  handleFromSettings('settings:update', (changes) => updateSettings(changes));
  handleFromSettings('settings:set-launch-at-login', setLaunchAtLogin);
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
