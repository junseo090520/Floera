// 모니터마다 투명 오버레이 창을 하나씩 만들고, 바탕화면 상태를 렌더러에 전달한다.
const { BrowserWindow, ipcMain, powerMonitor, screen } = require('electron');
const path = require('node:path');
const desktop = require('./windowsDesktop');
const windowTracker = require('./windowTracker');

const DESKTOP_CHECK_MS = 500;
const ICON_CHECK_MS = 2000;
// 아이콘을 끌어다 놓은 뒤 Windows가 새 위치에 배치할 때까지 두 번 확인한다.
const ICON_DROP_CHECKS_MS = [80, 500];
const CURSOR_ACTIVE_MS = 16;
const CURSOR_IDLE_MS = 100;
const CURSOR_PAUSED_MS = 300;
const CURSOR_IDLE_AFTER_MS = 500;
const VISIBILITY_GRID = { columns: 12, rows: 8 };

// { window, display, hwnd, ready, renderMode, iconsJson, ledgesJson, interactive }
let overlays = [];
let settings = null;
let running = false;
let isScreenLocked = false;
let desktopTimer = null;
let iconTimer = null;
let cursorTimer = null;
let dropTimers = [];
let wasMouseDown = false;
let rebuildTimer = null;
let lastCursor = { x: 0, y: 0, movedAt: 0, overlay: null };

function send(overlay, channel, payload) {
  if (overlay.ready && !overlay.window.isDestroyed()) overlay.window.webContents.send(channel, payload);
}

function createOverlay(display) {
  // 작업 영역만 덮으므로 창의 아래쪽 끝이 곧 작업표시줄의 윗면이 된다.
  const window = new BrowserWindow({
    ...display.workArea,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    title: 'Floera Overlay',
    webPreferences: {
      preload: path.join(__dirname, '../preload/overlayPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const overlay = {
    window,
    display,
    hwnd: desktop.toHwnd(window),
    ready: false,
    renderMode: 'paused',
    iconsJson: '',
    ledgesJson: '',
    interactive: false,
  };
  window.setIgnoreMouseEvents(true);
  window.webContents.on('did-finish-load', () => {
    if (window.isDestroyed()) return;
    window.setBounds(display.workArea);
    window.showInactive();
    overlay.ready = true;
    overlay.iconsJson = '';
    overlay.ledgesJson = '';
    send(overlay, 'overlay:settings', settings);
    send(overlay, 'overlay:power', powerMonitor.isOnBatteryPower());
    desktop.placeAboveDesktop([window]);
    send(overlay, 'overlay:render-mode', overlay.renderMode);
    checkDesktop();
    checkIcons();
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error('오버레이 렌더러가 종료되어 다시 만듭니다:', details.reason);
    scheduleRebuild();
  });
  window.loadFile(path.join(__dirname, '../html/overlay.html'));
  return overlay;
}

function destroyOverlays() {
  for (const { window } of overlays) if (!window.isDestroyed()) window.destroy();
  overlays = [];
  lastCursor.overlay = null;
}

// 해상도 변경 시 이벤트가 연달아 발생하므로 모아서 한 번만 처리한다.
function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    if (!running) return;
    destroyOverlays();
    overlays = screen.getAllDisplays().map(createOverlay);
  }, DESKTOP_CHECK_MS);
}

function isDesktopVisibleOn(display, hwnds) {
  const { x, y, width, height } = display.workArea;
  const { columns, rows } = VISIBILITY_GRID;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const point = screen.dipToScreenPoint({
        x: Math.round(x + ((column + 0.5) / columns) * width),
        y: Math.round(y + ((row + 0.5) / rows) * height),
      });
      if (desktop.isDesktopAt(point, hwnds)) return true;
    }
  }
  return false;
}

// 창 순서를 유지하고, 바탕화면이 가려졌으면 렌더링을 멈춘다.
function checkDesktop() {
  const active = overlays.filter(({ ready, window }) => ready && !window.isDestroyed());
  if (active.length === 0) return;
  desktop.placeAboveDesktop(active.map(({ window }) => window));
  const hwnds = active.map(({ hwnd }) => hwnd);
  const focused = desktop.isDesktopFocused();
  for (const overlay of active) {
    let mode = 'paused';
    if (!isScreenLocked && isDesktopVisibleOn(overlay.display, hwnds)) {
      mode = focused || lastCursor.overlay === overlay ? 'active' : 'background';
    }
    if (mode === overlay.renderMode) continue;
    overlay.renderMode = mode;
    send(overlay, 'overlay:render-mode', mode);
  }
}

function checkIcons() {
  const visible = overlays.filter(({ ready, renderMode }) => ready && renderMode !== 'paused');
  if (visible.length === 0) return;
  const desktopIcons = desktop.readIcons();
  // 읽지 못했으면 알고 있던 위치를 그대로 쓰고 다음에 다시 확인한다.
  if (!desktopIcons) return;
  for (const overlay of visible) {
    const area = overlay.display.workArea;
    const toLocal = (rect) => {
      const local = screen.screenToDipRect(null, rect);
      return { ...local, x: local.x - area.x, y: local.y - area.y };
    };
    const icons = desktopIcons
      .map(({ id, image, bounds }) => ({ id, image: toLocal(image), bounds: toLocal(bounds) }))
      .filter(({ bounds: { x, y, width, height } }) => x + width > 0 && y + height > 0 && x < area.width && y < area.height);
    const iconsJson = JSON.stringify(icons);
    if (iconsJson === overlay.iconsJson) continue;
    overlay.iconsJson = iconsJson;
    send(overlay, 'overlay:icons', icons);
  }
}

// 바탕화면에서 마우스 버튼을 놓으면 아이콘을 옮겼을 수 있으므로 바로 확인한다.
function watchIconDrop() {
  const isDown = desktop.isMouseDown();
  if (wasMouseDown && !isDown && lastCursor.overlay) {
    dropTimers.forEach(clearTimeout);
    dropTimers = ICON_DROP_CHECKS_MS.map((delay) => setTimeout(checkIcons, delay));
  }
  wasMouseDown = isDown;
}

// 커서가 바탕화면 위에서 움직일 때만 빠르게 추적하고, 그 외에는 느리게 확인한다.
function trackCursor() {
  const now = Date.now();
  const point = screen.getCursorScreenPoint();
  const moved = point.x !== lastCursor.x || point.y !== lastCursor.y;
  if (moved) {
    Object.assign(lastCursor, { x: point.x, y: point.y, movedAt: now });
  }
  // 멈춘 커서 위로 다른 창이 올라올 수 있으므로 상호작용 중일 때는 계속 확인한다.
  if (moved || lastCursor.overlay?.interactive) {
    const previous = lastCursor.overlay;
    const hwnds = overlays.map(({ hwnd }) => hwnd);
    const current = desktop.isDesktopAt(screen.dipToScreenPoint(point), hwnds)
      ? overlays.find(({ ready, display: { workArea: area } }) => ready
        && point.x >= area.x && point.x < area.x + area.width
        && point.y >= area.y && point.y < area.y + area.height) ?? null
      : null;
    lastCursor.overlay = current;
    if (previous && previous !== current) send(previous, 'overlay:cursor', null);
    if (current && moved) {
      const { x, y } = current.display.workArea;
      send(current, 'overlay:cursor', { x: point.x - x, y: point.y - y });
    }
  }
  watchIconDrop();
  const tracking = lastCursor.overlay && now - lastCursor.movedAt < CURSOR_IDLE_AFTER_MS;
  const idle = overlays.every(({ renderMode }) => renderMode === 'paused') ? CURSOR_PAUSED_MS : CURSOR_IDLE_MS;
  cursorTimer = setTimeout(trackCursor, tracking ? CURSOR_ACTIVE_MS : idle);
}

function startEffects() {
  if (running) return;
  running = true;
  overlays = screen.getAllDisplays().map(createOverlay);
  desktopTimer = setInterval(checkDesktop, DESKTOP_CHECK_MS);
  iconTimer = setInterval(checkIcons, ICON_CHECK_MS);
  trackCursor();
  windowTracker.start(() => overlays, send);
}

function stop() {
  running = false;
  clearInterval(desktopTimer);
  clearInterval(iconTimer);
  clearTimeout(cursorTimer);
  windowTracker.stop();
  clearTimeout(rebuildTimer);
  dropTimers.forEach(clearTimeout);
  destroyOverlays();
}

function applySettings(newSettings) {
  settings = newSettings;
  if (!settings.enabled) {
    stop();
    return;
  }
  startEffects();
  for (const overlay of overlays) send(overlay, 'overlay:settings', settings);
}

function start() {
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, () => running && scheduleRebuild());
  }
  for (const [event, isOnBattery] of [['on-battery', true], ['on-ac', false]]) {
    powerMonitor.on(event, () => overlays.forEach((overlay) => send(overlay, 'overlay:power', isOnBattery)));
  }
  for (const [event, isLocked] of [['lock-screen', true], ['unlock-screen', false]]) {
    powerMonitor.on(event, () => {
      isScreenLocked = isLocked;
      checkDesktop();
    });
  }
  // 커서가 눈더미, 눈덩이, 눈에 덮인 아이콘 위에 있을 때만 클릭을 받고, 그 외에는 바탕화면으로 통과시킨다.
  ipcMain.on('overlay:set-interactive', (event, interactive) => {
    const overlay = overlays.find(({ window }) => !window.isDestroyed() && window.webContents === event.sender);
    if (!overlay) return;
    overlay.interactive = interactive === true;
    overlay.window.setIgnoreMouseEvents(!overlay.interactive);
  });
}

module.exports = { start, stop, applySettings };
