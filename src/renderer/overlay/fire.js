import { FIRE } from './config.js';
import { clamp, randomBetween } from './random.js';

const SPRITE_SIZE = 64;

function createGlow(stops) {
  const sprite = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = sprite.getContext('2d');
  const center = SPRITE_SIZE / 2;
  const gradient = context.createRadialGradient(center, center, 0, center, center, center);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite;
}

// 커서에서 피어오르는 불꽃. 가까운 눈송이, 쌓인 눈, 눈덩이를 녹인다.
export class Fire {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.flames = [];
    this.steam = [];
    this.emission = 0;
    this.burnRadius = FIRE.minBurnRadius;
    // 불꽃은 나이가 들수록 노란색에서 붉은색으로 변한다.
    this.flameSprites = [
      createGlow([[0, 'rgba(255, 246, 200, 0.9)'], [0.35, 'rgba(255, 210, 90, 0.6)'], [1, 'rgba(255, 160, 40, 0)']]),
      createGlow([[0, 'rgba(255, 190, 70, 0.75)'], [0.4, 'rgba(255, 140, 38, 0.45)'], [1, 'rgba(244, 96, 24, 0)']]),
      createGlow([[0, 'rgba(246, 112, 36, 0.55)'], [0.45, 'rgba(222, 72, 26, 0.28)'], [1, 'rgba(170, 40, 20, 0)']]),
    ];
    this.glowSprite = createGlow([[0, 'rgba(255, 170, 70, 0.34)'], [0.5, 'rgba(255, 140, 50, 0.12)'], [1, 'rgba(255, 120, 40, 0)']]);
    this.steamSprite = createGlow([[0, 'rgba(255, 255, 255, 0.5)'], [1, 'rgba(235, 242, 250, 0)']]);
  }

  update(dt, { settings, cursor, surfaces, snowballs }) {
    const wasActive = this.active;
    const previousX = this.x;
    const previousY = this.y;
    this.active = settings.fireEnabled && cursor.present;
    if (this.active) {
      this.x = cursor.x;
      this.y = cursor.y - FIRE.heatOffsetY;
      const carved = wasActive
        ? this.carvePath(previousX, previousY, surfaces, dt)
        : surfaces.carveFloor(this.x, this.y, this.burnRadius);
      this.emit(dt, cursor);
      const melted = carved + surfaces.meltIcons(this.x, this.y, dt) + snowballs.meltAround(this.x, this.y, dt);
      if (melted > 0 && Math.random() < FIRE.steamPerSecond * dt) this.addSteam();
    }
    this.age(this.flames, dt);
    this.age(this.steam, dt);
  }

  // 지나온 길을 따라 촘촘히 파내 빠르게 움직여도 둥근 굴이 이어지게 한다.
  carvePath(fromX, fromY, surfaces, dt) {
    const moved = Math.hypot(this.x - fromX, this.y - fromY);
    const steps = Math.min(FIRE.maxCarveSteps, Math.max(1, Math.ceil(moved / (this.burnRadius * 0.3))));
    let melted = 0;
    for (let step = 1; step <= steps; step++) {
      const progress = step / steps;
      melted += surfaces.carveFloor(fromX + (this.x - fromX) * progress, fromY + (this.y - fromY) * progress, this.burnRadius);
    }
    const isInSnow = melted > 0 || surfaces.floor.isHollowAt(this.x, this.y);
    const change = isInSnow ? FIRE.burnGrowth * dt - moved * FIRE.burnShrinkPerPixel : -FIRE.burnCoolDown * dt;
    this.burnRadius = clamp(this.burnRadius + change, FIRE.minBurnRadius, FIRE.radius);
    return melted;
  }

  // 빠르게 움직여도 불꽃이 끊어져 보이지 않도록 커서가 지나온 길을 따라 나눠서 만든다.
  emit(dt, cursor) {
    this.emission += FIRE.flamesPerSecond * dt;
    while (this.emission >= 1) {
      this.emission -= 1;
      if (this.flames.length >= FIRE.maxFlames) continue;
      const trail = Math.random() * dt;
      this.flames.push({
        x: cursor.x - cursor.vx * trail + randomBetween(-1, 1) * FIRE.spread,
        y: cursor.y - cursor.vy * trail + randomBetween(-2, 3),
        vx: cursor.vx * FIRE.inheritedSpeed + randomBetween(-12, 12),
        vy: cursor.vy * FIRE.inheritedSpeed - randomBetween(FIRE.minRise, FIRE.maxRise),
        size: randomBetween(FIRE.minSize, FIRE.maxSize),
        life: randomBetween(FIRE.minLife, FIRE.maxLife),
        time: 0,
      });
    }
  }

  addSteam() {
    this.steam.push({
      x: this.x + randomBetween(-0.6, 0.6) * FIRE.radius,
      y: this.y + randomBetween(0, 0.5) * FIRE.radius,
      vx: randomBetween(-8, 8),
      vy: -randomBetween(25, 55),
      size: randomBetween(14, 26),
      life: randomBetween(0.6, 1.1),
      time: 0,
    });
  }

  age(particles, dt) {
    for (let index = particles.length - 1; index >= 0; index--) {
      const particle = particles[index];
      particle.time += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.time < particle.life) continue;
      particles[index] = particles[particles.length - 1];
      particles.pop();
    }
  }

  // 불에 닿은 눈송이인지 확인한다.
  melts(flake) {
    return this.active && Math.hypot(flake.x - this.x, flake.y - this.y) < FIRE.radius * FIRE.flakeMeltRatio;
  }

  draw(context) {
    for (const { x, y, size, time, life } of this.steam) {
      const progress = time / life;
      const scaled = size * (0.7 + progress);
      context.globalAlpha = Math.sin(progress * Math.PI) * 0.7;
      context.drawImage(this.steamSprite, x - scaled / 2, y - scaled / 2, scaled, scaled);
    }
    if (this.active) {
      context.globalAlpha = 1;
      const size = FIRE.radius * 3;
      context.drawImage(this.glowSprite, this.x - size / 2, this.y - size / 2, size, size);
    }
    // 바깥쪽의 붉은 불꽃부터 그려 밝은 중심이 위에 오게 한다.
    for (let stage = this.flameSprites.length - 1; stage >= 0; stage--) {
      for (const { x, y, size, time, life } of this.flames) {
        const progress = time / life;
        if (Math.floor(progress * this.flameSprites.length) !== stage) continue;
        const scaled = size * (1 - progress * 0.6);
        context.globalAlpha = 1 - progress ** 2;
        context.drawImage(this.flameSprites[stage], x - scaled / 2, y - scaled / 2, scaled, scaled);
      }
    }
    context.globalAlpha = 1;
  }

  get isEmpty() {
    return !this.active && this.flames.length === 0 && this.steam.length === 0;
  }
}
