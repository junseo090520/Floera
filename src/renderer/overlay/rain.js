import { RAIN } from './config.js';
import { randomBetween } from './random.js';

const DROP_COLOR = '190, 212, 236';

export class Rain {
  constructor() {
    this.drops = [];
    this.splashes = [];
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
    context.lineCap = 'round';
    // 같은 굵기와 투명도의 빗방울은 한 번에 그려 호출 횟수를 줄인다.
    for (let level = 0; level < RAIN.depthLevels; level++) {
      context.beginPath();
      for (const drop of this.drops) {
        if (drop.level !== level || drop.y < 0) continue;
        const length = drop.length * scale;
        const slant = (windSpeed * drop.windFactor) / (drop.speed * speedScale);
        context.moveTo(drop.x, drop.y);
        context.lineTo(drop.x - slant * length, drop.y - length);
      }
      context.lineWidth = (0.7 + level * 0.35) * scale;
      context.strokeStyle = `rgba(${DROP_COLOR}, ${0.3 + level * 0.14})`;
      context.stroke();
    }
    context.fillStyle = `rgba(${DROP_COLOR}, 0.65)`;
    context.beginPath();
    for (const splash of this.splashes) {
      const radius = 1.1 * scale * (1 - splash.age / RAIN.splashLifetime);
      context.moveTo(splash.x + radius, splash.y);
      context.arc(splash.x, splash.y, Math.max(0, radius), 0, Math.PI * 2);
    }
    context.fill();
  }

  get isEmpty() {
    return this.drops.length === 0 && this.splashes.length === 0;
  }
}
