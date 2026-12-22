// 트레이 메뉴: 창 없이도 언제든 효과를 끄거나 앱을 종료할 수 있게 한다.
const { Menu, Tray, nativeImage } = require('electron');
const path = require('node:path');

const TRAY_ICON_SIZE = 32;

let tray = null;
let handlers = null;

function create(menuHandlers) {
  handlers = menuHandlers;
  const icon = nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png'));
  tray = new Tray(icon.resize({ width: TRAY_ICON_SIZE, height: TRAY_ICON_SIZE, quality: 'best' }));
  tray.setToolTip('Floera');
  tray.on('click', handlers.onOpenSettings);
}

function refresh({ enabled, weather }) {
  const weatherItem = (label, type) => ({
    label,
    type: 'radio',
    checked: weather === type,
    click: () => handlers.onUpdateSettings({ weather: type }),
  });
  tray.setContextMenu(Menu.buildFromTemplate([
    {
      label: '효과 사용',
      type: 'checkbox',
      checked: enabled,
      click: () => handlers.onUpdateSettings({ enabled: !enabled }),
    },
    { type: 'separator' },
    weatherItem('눈', 'snow'),
    weatherItem('비', 'rain'),
    weatherItem('벚꽃', 'petals'),
    weatherItem('단풍', 'leaves'),
    { type: 'separator' },
    { label: '설정', click: handlers.onOpenSettings },
    { label: '종료', click: handlers.onQuit },
  ]));
}

module.exports = { create, refresh };
