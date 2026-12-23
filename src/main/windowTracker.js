// 열려 있는 창의 위치를 지켜보며, 눈이 쌓일 위쪽 테두리를 오버레이마다 알려 준다.
const { screen } = require('electron');
const desktop = require('./windowsDesktop');

const IDLE_MS = 250;
const PAUSED_MS = 600;
// 창을 끄는 동안에는 눈이 따라붙도록 자주 확인하고, 멈춘 뒤에도 잠시 이어 간다.
const MOVING_MS = 16;
const MOVING_FOR_MS = 400;
const MIN_WIDTH = 140;
// 화면 맨 위에 붙은 창에는 눈이 쌓일 자리가 없다.
const MIN_TOP = 12;

let timer = null;
let lastMoved = 0;

// 창의 위쪽 테두리를 오버레이 기준 좌표로 바꾼다. 이 모니터에서 보이지 않는 것은 뺀다.
function toLedges(windows, { display: { workArea: area } }) {
  return windows
    .map(({ id, ...rect }) => {
      const { x, y, width } = screen.screenToDipRect(null, rect);
      return { id, x: x - area.x, y: y - area.y, width };
    })
    .filter(({ x, y, width }) => width >= MIN_WIDTH && y >= MIN_TOP && y < area.height && x < area.width && x + width > 0);
}

function check(getOverlays, send) {
  const visible = getOverlays().filter(({ ready, renderMode }) => ready && renderMode !== 'paused');
  if (visible.length > 0) {
    const windows = desktop.readWindows(getOverlays().map(({ hwnd }) => hwnd));
    for (const overlay of visible) {
      const ledges = toLedges(windows, overlay);
      const ledgesJson = JSON.stringify(ledges);
      if (ledgesJson === overlay.ledgesJson) continue;
      overlay.ledgesJson = ledgesJson;
      lastMoved = Date.now();
      send(overlay, 'overlay:windows', ledges);
    }
  }
  const isMoving = Date.now() - lastMoved < MOVING_FOR_MS;
  timer = setTimeout(check, visible.length === 0 ? PAUSED_MS : isMoving ? MOVING_MS : IDLE_MS, getOverlays, send);
}

function stop() {
  clearTimeout(timer);
}

function start(getOverlays, send) {
  stop();
  check(getOverlays, send);
}

module.exports = { start, stop };
