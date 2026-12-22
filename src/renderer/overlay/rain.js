import { RAIN } from './config.js';
import { randomBetween } from './random.js';

const DROP_COLOR = 'rgb(190, 212, 236)';
const STREAK = { width: 8, height: 64 };

// 선을 매번 그리면 느리므로 빗줄기와 물방울을 미리 그려 두고 늘여서 찍는다.
function createSprite(width, height) {
  const sprite = new OffscreenCanvas(width, height);
  const context = sprite.getContext('2d');
  context.fillStyle = DROP_COLOR;
  context.beginPath();
  context.roundRect(0, 0, width, height, width / 2);
  context.fill();
  return sprite.transferToImageBitmap();
}

export class Rain {
  constructor() {
    this.drops = [];
    this.splashes = [];
    this.streak = createSprite(STREAK.width, STREAK.height);
    this.dot = createSprite(STREAK.width, STREAK.width);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  prepareDrop(drop, windSpeed) {
    const drift = (windSpeed * this.height) / RAIN.minSpeed;
    drop.x = randomBetween(Math.min(0, -drift), this.width + Math.max(0, -drift));
    drop.y = randomBetween(-this.height * 0.5, -RAIN.maxLength);
    drop.level = Math.floor(Math.random() * RAIN.depthLevels);
    const depth = (drop.level + Math.random()) / RAIN.depthLevels;
    drop.speed = RAIN.minSpeed + (RAIN.maxSpeed - RAIN.minSpeed) * depth;
    drop.length = RAIN.minLength + (RAIN.maxLength - RAIN.minLength) * depth;
    drop.windFactor = randomBetween(0.85, 1.15);
    return drop;
  }

  matchCount(settings, raining, windSpeed) {
    const megapixels = (this.width * this.height) / 1e6;
    this.target = raining
      ? Math.round(Math.min(RAIN.maxDrops, RAIN.dropsPerMegapixel * megapixels * (settings.rainIntensity / 100)))
      : 0;
    while (this.drops.length < this.target) {
      const drop = this.prepareDrop({}, windSpeed);
      drop.y = randomBetween(-this.height, -RAIN.maxLength);
      this.drops.push(drop);
    }
  }

  update(dt, { settings, wind, surfaces }) {
    const speedScale = settings.fallSpeed / 100;
    for (let index = this.drops.length - 1; index >= 0; index--) {
      const drop = this.drops[index];
      drop.x += wind.speed * drop.windFactor * dt;
      drop.y += drop.speed * speedScale * dt;
      const ground = surfaces.floor.topAt(drop.x);
      if (drop.y < ground) continue;
      if (drop.x >= 0 && drop.x <= this.width) {
        this.splash(drop.x, ground - 1, wind.speed);
        surfaces.floor.remove(drop.x, 6, RAIN.meltPerDrop);
      }
      if (this.drops.length <= this.target) {
        this.prepareDrop(drop, wind.speed);
      } else {
        this.drops[index] = this.drops[this.drops.length - 1];
        this.drops.pop();
      }
    }
    for (let index = this.splashes.length - 1; index >= 0; index--) {
      const splash = this.splashes[index];
      splash.age += dt;
      splash.vy += RAIN.splashGravity * dt;
      splash.x += splash.vx * dt;
      splash.y += splash.vy * dt;
      if (splash.age > RAIN.splashLifetime || splash.y > this.height) {
        this.splashes[index] = this.splashes[this.splashes.length - 1];
        this.splashes.pop();
      }
    }
  }

  splash(x, y, windSpeed) {
    const count = Math.min(1 + Math.floor(Math.random() * 3), RAIN.maxSplashes - this.splashes.length);
    for (let index = 0; index < count; index++) {
      this.splashes.push({ x, y, vx: randomBetween(-60, 60) + windSpeed * 0.2, vy: randomBetween(-130, -50), age: 0 });
    }
  }

  draw(context, settings, windSpeed) {
    const scale = settings.particleSize / 100;
    const speedScale = settings.fallSpeed / 100;
    const middleSpeed = (RAIN.minSpeed + RAIN.maxSpeed) / 2;
    for (let level = 0; level < RAIN.depthLevels; level++) {
      const width = (0.7 + level * 0.35) * scale;
      // 바람에 기운 정도만큼 좌표를 비스듬히 기울여 놓고 세로로 찍는다.
      const slant = windSpeed / (middleSpeed * speedScale);
      context.save();
      context.transform(1, 0, slant, 1, 0, 0);
      context.globalAlpha = 0.3 + level * 0.14;
      for (const drop of this.drops) {
        if (drop.level !== level || drop.y < 0) continue;
        const length = drop.length * scale;
        context.drawImage(this.streak, drop.x - slant * drop.y - width / 2, drop.y - length, width, length);
      }
      context.restore();
    }
    context.globalAlpha = 0.65;
    for (const splash of this.splashes) {
      const radius = Math.max(0, 1.1 * scale * (1 - splash.age / RAIN.splashLifetime));
      context.drawImage(this.dot, splash.x - radius, splash.y - radius, radius * 2, radius * 2);
    }
    context.globalAlpha = 1;
  }

  get isEmpty() {
    return this.drops.length === 0 && this.splashes.length === 0;
  }
}
