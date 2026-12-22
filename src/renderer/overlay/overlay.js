// 오버레이의 시작점: 메인 프로세스의 상태를 받아 장면을 갱신하고 그린다.
import { FRAME, LEAF, PETAL } from './config.js';
import { Cursor } from './cursor.js';
import { Fire } from './fire.js';
import { Foliage } from './foliage/foliage.js';
import { Rain } from './rain.js';
import { Gifts } from './santa/gifts.js';
import { Santa } from './santa/santa.js';
import { Snowballs } from './snowballs.js';
import { Snowfall } from './snowfall.js';
import { Surfaces } from './surfaces.js';
import { Wind } from './wind.js';

const canvas = document.getElementById('scene');
const context = canvas.getContext('2d');

const wind = new Wind();
const cursor = new Cursor();
const rain = new Rain();
const petals = new Foliage(PETAL);
const leaves = new Foliage(LEAF);
const snowfall = new Snowfall();
const surfaces = new Surfaces(snowfall);
const snowballs = new Snowballs(snowfall, surfaces);
const fire = new Fire();
const gifts = new Gifts(surfaces, snowballs);
const santa = new Santa(gifts);
snowballs.onUndress = (accessory, x, y) => gifts.addItem(accessory, x, y);

let settings = null;
let renderMode = 'paused';
let frameRequest = 0;
let lastFrame = 0;
let interactive = false;

function resize() {
  const { innerWidth: width, innerHeight: height, devicePixelRatio: ratio } = window;
  if (width === 0 || height === 0) return;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  for (const layer of [snowfall, rain, petals, leaves, snowballs, gifts, santa]) layer.resize(width, height);
  surfaces.resize(width, height, ratio);
}

function update(dt, now) {
  const snowing = settings.weather === 'snow';
  const scene = { settings, wind, cursor, surfaces, snowballs, fire, snowing };
  wind.update(dt, settings.windStrength);
  cursor.update(now);
  snowfall.matchCount(settings, snowing);
  rain.matchCount(settings, settings.weather === 'rain', wind.speed);
  petals.matchCount(settings.petalIntensity, settings.weather === 'petals');
  leaves.matchCount(settings.leafIntensity, settings.weather === 'leaves');
  fire.update(dt, scene);
  snowfall.update(dt, scene);
  rain.update(dt, scene);
  surfaces.update(dt, scene);
  snowballs.update(dt, scene);
  santa.update(dt, scene);
  gifts.update(dt, scene);
  petals.update(dt, scene);
  leaves.update(dt, scene);
}

function draw() {
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  santa.draw(context);
  if (!snowfall.isEmpty) snowfall.draw(context, settings);
  if (!surfaces.isEmpty) surfaces.draw(context);
  snowballs.draw(context);
  if (!petals.isEmpty) petals.draw(context, settings);
  if (!leaves.isEmpty) leaves.draw(context, settings);
  if (!gifts.isEmpty) gifts.draw(context);
  if (!rain.isEmpty) rain.draw(context, settings, wind.speed);
  if (!fire.isEmpty) fire.draw(context);
}

function renderFrame(now) {
  frameRequest = requestAnimationFrame(renderFrame);
  const fps = renderMode === 'active' ? FRAME.activeFps : FRAME.backgroundFps;
  const elapsed = now - lastFrame;
  if (elapsed < 1000 / fps - FRAME.toleranceMs) return;
  lastFrame = now;
  if (elapsed > 0) update(Math.min(elapsed / 1000, FRAME.maxStep), now);
  draw();
  updateInteractive();
}

function updateLoop() {
  const shouldRun = settings !== null && renderMode !== 'paused';
  if (shouldRun && !frameRequest) {
    lastFrame = performance.now();
    frameRequest = requestAnimationFrame(renderFrame);
  } else if (!shouldRun && frameRequest) {
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }
}

// 선물, 잡을 수 있는 눈, 눈에 덮인 아이콘 위에 커서가 있을 때만 창이 클릭을 받도록 요청한다.
function updateInteractive() {
  const isOverGift = cursor.present && gifts.findAt(cursor.x, cursor.y) !== null;
  const next = gifts.held !== null || snowballs.held !== null || isOverGift
    || (cursor.present && snowballs.capturesPointer(cursor.x, cursor.y));
  canvas.style.cursor = isOverGift ? 'pointer' : 'default';
  if (next === interactive) return;
  interactive = next;
  window.floera.setInteractive(interactive);
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  if (!gifts.press(event.clientX, event.clientY)) snowballs.press(event.clientX, event.clientY);
});
canvas.addEventListener('pointermove', (event) => {
  gifts.drag(event.clientX, event.clientY);
  snowballs.drag(event.clientX, event.clientY);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, () => {
    gifts.release();
    snowballs.release();
  });
}
window.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('resize', resize);

window.floera.onSettings((newSettings) => {
  settings = newSettings;
  updateLoop();
});
window.floera.onRenderMode((mode) => {
  renderMode = mode;
  updateLoop();
});
window.floera.onIcons((icons) => surfaces.setIcons(icons));
window.floera.onCursor((position) => cursor.move(position, performance.now()));

resize();
