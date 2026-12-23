import { LEAF, PETAL, SACK } from '../overlay/config.js';
import { Cursor } from '../overlay/cursor.js';
import { Fire } from '../overlay/fire.js';
import { Foliage } from '../overlay/foliage/foliage.js';
import { Sacks } from '../overlay/foliage/sacks.js';
import { Rain } from '../overlay/rain.js';
import { Snowballs } from '../overlay/snowballs.js';
import { Snowfall } from '../overlay/snowfall.js';
import { stack } from '../overlay/snowman.js';
import { Surfaces } from '../overlay/surfaces.js';
import { Wind } from '../overlay/wind.js';

const SCENE = {
  // 실제 화면을 이 비율로 줄여 보여 준다.
  scale: 0.55,
  frameMs: 30,
  maxStep: 0.05,
  // 바뀐 적설 높이를 오래 기다리지 않고 볼 수 있게 빠르게 채운다.
  fillRate: 2.2,
  fillRatio: 0.92,
  snowmanX: 0.76,
  snowmanRoom: 0.9,
  maxSnowmanRadius: 27,
  minSnowmanRadius: 6,
  sackRoom: 0.86,
  maxSackFill: 0.7,
  fireX: 0.3,
  fireSwing: 0.1,
  fireDepth: 8,
};

// 바탕화면과 같은 렌더링 코드로 현재 설정을 작게 보여 준다.
export class ScenePreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.wind = new Wind();
    this.cursor = new Cursor();
    this.rain = new Rain();
    this.snowfall = new Snowfall();
    this.surfaces = new Surfaces(this.snowfall);
    this.petals = new Foliage(PETAL, this.surfaces);
    this.leaves = new Foliage(LEAF, this.surfaces);
    this.sacks = new Sacks(this.surfaces, [this.petals, this.leaves]);
    this.snowballs = new Snowballs(this.snowfall, this.surfaces);
    this.fire = new Fire();
    this.settings = null;
    this.time = 0;
    this.lastFrame = 0;
    this.frameRequest = 0;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    window.addEventListener('resize', () => {
      this.resize();
      // 멈춰 있을 때는 다음 그림이 없으므로 채워진 장면을 바로 그린다.
      if (this.frameRequest || !this.settings) return;
      this.skipAhead();
      this.draw();
    });
    // 설정 창을 보고 있지 않을 때는 미리보기를 멈춘다.
    window.addEventListener('blur', () => this.stop());
    window.addEventListener('focus', () => this.resume());
  }

  resize() {
    const ratio = window.devicePixelRatio * SCENE.scale;
    this.width = this.canvas.clientWidth / SCENE.scale;
    this.height = this.canvas.clientHeight / SCENE.scale;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const layer of [this.snowfall, this.rain, this.petals, this.leaves, this.sacks, this.snowballs]) {
      layer.resize(this.width, this.height, ratio);
    }
    this.surfaces.resize(this.width, this.height, ratio);
  }

  setSettings(settings) {
    const isFirst = this.settings === null;
    this.settings = settings;
    // 처음 열었을 때와 움직임을 줄인 환경에서는 채워진 장면을 바로 보여 준다.
    if (isFirst || this.reducedMotion || !document.hasFocus()) this.skipAhead();
    this.resume();
    this.draw();
  }

  resume() {
    if (this.settings?.enabled && !this.reducedMotion && document.hasFocus()) this.start();
    else this.stop();
  }

  skipAhead() {
    for (let step = 0; step < 200; step++) this.update(SCENE.maxStep);
  }

  start() {
    if (this.frameRequest) return;
    this.lastFrame = performance.now();
    const renderFrame = (now) => {
      this.frameRequest = requestAnimationFrame(renderFrame);
      const elapsed = now - this.lastFrame;
      if (elapsed < SCENE.frameMs) return;
      this.lastFrame = now;
      this.update(Math.min(elapsed / 1000, SCENE.maxStep));
      this.draw();
    };
    this.frameRequest = requestAnimationFrame(renderFrame);
  }

  stop() {
    cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
  }

  update(dt) {
    const { settings, wind, cursor, surfaces, snowballs, fire } = this;
    const snowing = settings.weather === 'snow';
    const scene = { settings, wind, cursor, surfaces, snowballs, fire, snowing };
    this.time += dt;
    wind.update(dt, settings.windStrength);
    this.placeSnowman(snowing);
    this.moveFire();
    this.snowfall.matchCount(settings, snowing);
    this.rain.matchCount(settings, settings.weather === 'rain', wind.speed);
    this.petals.matchCount(settings);
    this.leaves.matchCount(settings);
    fire.update(dt, scene);
    this.snowfall.update(dt, scene);
    this.rain.update(dt, scene);
    surfaces.update(dt, scene);
    this.fillSurface(surfaces.floor, dt, snowing);
    surfaces.disturbedFor = 0;
    this.petals.update(dt, scene);
    this.leaves.update(dt, scene);
    for (const { pile, isActive } of [this.petals, this.leaves]) {
      if (isActive) this.fillSurface(pile, dt, true);
    }
    this.placeSack();
  }

  fillSurface(surface, dt, isActive) {
    const rate = Math.min(1, SCENE.fillRate * dt);
    for (let index = 0; index < surface.heights.length; index++) {
      const target = isActive ? surface.capacity[index] * SCENE.fillRatio : 0;
      surface.heights[index] += (target - surface.heights[index]) * rate;
    }
  }

  // 최대 단수만큼 쌓은 눈사람을 남은 공간에 맞는 크기로 세운다.
  placeSnowman(snowing) {
    if (!snowing) {
      this.snowballs.balls = [];
      return;
    }
    const { maxSnowmanTiers: tiers } = this.settings;
    const x = this.width * SCENE.snowmanX;
    const ground = this.surfaces.floor.topAt(x);
    const fitted = (ground * SCENE.snowmanRoom) / (tiers * 1.35);
    const radius = Math.max(SCENE.minSnowmanRadius, Math.min(SCENE.maxSnowmanRadius, fitted));
    const radiusAt = (tier) => radius * (1 - (0.4 * tier) / (tiers - 1));
    const snowman = { x, y: ground - radius * 0.85, radius, upper: [], wear: {}, angle: 0, detail: 1 };
    for (let tier = 1; tier < tiers; tier++) stack({ x, y: 0, radius: radiusAt(tier), upper: [], wear: {} }, snowman);
    for (const sphere of snowman.upper) Object.assign(sphere, { shiftX: 0, shiftY: 0 });
    snowman.detail = 1;
    this.snowballs.balls = [snowman];
  }

  // 눈사람 자리에 잎을 담은 자루를 남은 공간에 맞는 크기로 놓는다.
  placeSack() {
    const { sacks } = this;
    const foliage = [this.petals, this.leaves].find(({ isActive }) => isActive);
    if (!foliage) {
      sacks.sacks = [];
      return;
    }
    if (sacks.sacks[0]?.foliage !== foliage) sacks.sacks = [sacks.createSack(foliage, this.width * SCENE.snowmanX, 0)];
    const [sack] = sacks.sacks;
    const room = (foliage.pile.topAt(sack.x) * SCENE.sackRoom) / (SACK.height + SACK.heapHeight);
    sack.gatherLeft = 0;
    sacks.fillTo(sack, Math.min(SCENE.maxSackFill, Math.max(0, (room - SACK.minScale) / (1 - SACK.minScale))));
    sack.y = sacks.groundFor(sack);
  }

  moveFire() {
    const { cursor, surfaces: { floor } } = this;
    const { maxHeight } = [this.petals, this.leaves].find(({ isActive }) => isActive)?.pile ?? floor;
    cursor.present = this.settings.fireEnabled;
    cursor.x = this.width * (SCENE.fireX + Math.sin(this.time * 0.6) * SCENE.fireSwing);
    const surface = this.height - maxHeight * SCENE.fillRatio;
    cursor.y = Math.min(this.height - 20, Math.max(40, surface + SCENE.fireDepth));
  }

  draw() {
    const { context, settings } = this;
    context.clearRect(0, 0, this.width, this.height);
    this.snowfall.draw(context, settings);
    this.surfaces.draw(context);
    this.snowballs.draw(context);
    this.sacks.draw(context);
    this.petals.draw(context, settings);
    this.leaves.draw(context, settings);
    this.rain.draw(context, settings, this.wind.speed);
    this.fire.draw(context);
  }
}
