// 오버레이의 시작점: 메인 프로세스의 상태를 받아 장면을 갱신하고 그린다.
import { FRAME, GUARD, LEAF, PETAL, WINDOW } from './config.js';
import { Cursor } from './cursor.js';
import { Fire } from './fire.js';
import { Foliage } from './foliage/foliage.js';
import { Sacks } from './foliage/sacks.js';
import { FrameLoop } from './frameLoop.js';
import { PerformanceGuard } from './performanceGuard.js';
import { Rain } from './rain.js';
import { Gifts } from './santa/gifts.js';
import { Santa } from './santa/santa.js';
import { Snowballs } from './snowballs.js';
import { Snowfall } from './snowfall.js';
import { Surfaces } from './surfaces.js';
import { GarbageTruck } from './truck/garbageTruck.js';
import { Wind } from './wind.js';

const canvas = document.getElementById('scene');
const context = canvas.getContext('2d');

const wind = new Wind();
const cursor = new Cursor();
const rain = new Rain();
const snowfall = new Snowfall();
const surfaces = new Surfaces(snowfall);
const petals = new Foliage(PETAL, surfaces);
const leaves = new Foliage(LEAF, surfaces);
const sacks = new Sacks(surfaces, [petals, leaves]);
const snowballs = new Snowballs(snowfall, surfaces);
const fire = new Fire();
const gifts = new Gifts(surfaces, snowballs);
const truck = new GarbageTruck(surfaces, [petals, leaves], sacks, gifts);
const santa = new Santa(gifts);
snowballs.onUndress = (accessory, x, y) => gifts.addItem(accessory, x, y);

// 사용자가 고른 설정과, 느린 PC에 맞춰 양을 줄인 실제 설정
let chosen = null;
let settings = null;
let renderMode = 'paused';
let onBattery = false;
let interactive = false;

const guard = new PerformanceGuard(() => {
  applyLimits();
  resizeCanvas();
});

function applyLimits() {
  const { amount } = guard.limits;
  settings = { ...chosen };
  for (const key of ['snowIntensity', 'rainIntensity', 'petalIntensity', 'leafIntensity']) settings[key] *= amount;
}

const getMode = () => FRAME.modes[settings?.frameMode ?? 'balanced'];

// 장면을 그리는 해상도만 바꾼다. 쌓인 눈이나 눈사람은 그대로 남는다.
function resizeCanvas() {
  const { innerWidth, innerHeight, devicePixelRatio } = window;
  const { resolution, restResolution } = getMode();
  const { level, limits } = guard;
  const scale = Math.min(onBattery ? restResolution : resolution, limits.resolution);
  const lowest = level > 0 ? GUARD.minRatio : 1;
  const ratio = Math.min(devicePixelRatio, Math.max(lowest, devicePixelRatio * scale));
  if (canvas.width === Math.round(innerWidth * ratio) && canvas.height === Math.round(innerHeight * ratio)) return;
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function resize() {
  const { innerWidth: width, innerHeight: height, devicePixelRatio: ratio } = window;
  if (width === 0 || height === 0) return;
  resizeCanvas();
  for (const layer of [snowfall, rain, petals, leaves, sacks, truck, snowballs, gifts, santa]) layer.resize(width, height, ratio);
  surfaces.resize(width, height, ratio);
}

function update(dt, now) {
  const snowing = settings.weather === 'snow';
  const scene = { settings, wind, cursor, surfaces, snowballs, fire, snowing };
  wind.update(dt, settings.windStrength);
  cursor.update(now);
  snowfall.matchCount(settings, snowing);
  rain.matchCount(settings, settings.weather === 'rain', wind.speed);
  petals.matchCount(settings);
  leaves.matchCount(settings);
  fire.update(dt, scene);
  snowfall.update(dt, scene);
  rain.update(dt, scene);
  surfaces.update(dt, scene);
  snowballs.update(dt, scene);
  santa.update(dt, scene);
  gifts.update(dt, scene);
  petals.update(dt, scene);
  leaves.update(dt, scene);
  sacks.update(dt, scene);
  truck.update(dt, scene);
}

function draw() {
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  santa.draw(context);
  if (!snowfall.isEmpty) snowfall.draw(context, settings);
  if (!surfaces.isEmpty) surfaces.draw(context);
  snowballs.draw(context);
  // 쓰레기차와 자루의 아랫부분이 잎에 살짝 파묻혀 보이도록 더미보다 먼저 그린다.
  if (!truck.isEmpty) truck.draw(context);
  if (!sacks.isEmpty) sacks.draw(context);
  if (!truck.isEmpty) truck.drawCrew(context);
  if (!petals.isEmpty) petals.draw(context, settings);
  if (!leaves.isEmpty) leaves.draw(context, settings);
  if (!sacks.isEmpty) sacks.drawFlying(context);
  if (!gifts.isEmpty) gifts.draw(context);
  if (!rain.isEmpty) rain.draw(context, settings, wind.speed);
  if (!fire.isEmpty) fire.draw(context);
}

function renderFrame(now, dt) {
  if (dt > 0) update(dt, now);
  draw();
  updateInteractive();
}

// 무언가를 끌거나 창을 옮길 때는 손을 바로 따라오도록 더 자주 그린다.
function getFps() {
  const { fps, restFps } = getMode();
  const wanted = onBattery || renderMode === 'background' ? restFps : fps;
  const isFollowing = surfaces.windowsMovedFor < WINDOW.followSeconds;
  const isHolding = gifts.held || sacks.held || snowballs.held || isFollowing;
  return Math.min(guard.limits.maxFps, isHolding ? Math.max(wanted, FRAME.holdingFps) : wanted);
}

const loop = new FrameLoop(renderFrame, getFps, guard);

function updateLoop() {
  if (settings !== null && renderMode !== 'paused') loop.start();
  else loop.stop();
}

// 선물, 자루, 잡을 수 있는 눈과 잎, 눈이나 잎에 덮인 아이콘 위에 커서가 있을 때만 창이 클릭을 받도록 요청한다.
function updateInteractive() {
  const isOverGift = cursor.present && gifts.findAt(cursor.x, cursor.y) !== null;
  const next = gifts.held !== null || sacks.held !== null || snowballs.held !== null || isOverGift
    || (cursor.present && (sacks.capturesPointer(cursor.x, cursor.y) || snowballs.capturesPointer(cursor.x, cursor.y)));
  const pointer = isOverGift ? 'pointer' : 'default';
  if (canvas.style.cursor !== pointer) canvas.style.cursor = pointer;
  if (next === interactive) return;
  interactive = next;
  window.floera.setInteractive(interactive);
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  const { clientX: x, clientY: y } = event;
  if (!gifts.press(x, y) && !sacks.press(x, y)) snowballs.press(x, y);
});
canvas.addEventListener('dblclick', ({ clientX: x, clientY: y }) => {
  if (!gifts.findAt(x, y)) sacks.doubleClick(x, y);
});
canvas.addEventListener('pointermove', (event) => {
  gifts.drag(event.clientX, event.clientY);
  sacks.drag(event.clientX, event.clientY);
  snowballs.drag(event.clientX, event.clientY);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, () => {
    gifts.release();
    sacks.release();
    snowballs.release();
  });
}
window.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('resize', resize);

window.floera.onSettings((newSettings) => {
  chosen = newSettings;
  applyLimits();
  guard.restart();
  resizeCanvas();
  updateLoop();
});
window.floera.onRenderMode((mode) => {
  renderMode = mode;
  updateLoop();
});
window.floera.onPower((isOnBattery) => {
  if (isOnBattery === onBattery) return;
  onBattery = isOnBattery;
  resizeCanvas();
  loop.measureRefresh();
});
window.floera.onIcons((icons) => surfaces.setIcons(icons));
window.floera.onWindows((windows) => surfaces.setWindows(windows));
window.floera.onCursor((position) => cursor.move(position, performance.now()));

resize();
