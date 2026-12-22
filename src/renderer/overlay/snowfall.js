import { SNOW } from './config.js';
import { clamp, randomBetween } from './random.js';

const SPRITE_SIZE = 32;

// 매 프레임 그라데이션을 만들지 않도록 눈송이를 한 번만 그려 둔다.
function createSprite() {
  const sprite = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = sprite.getContext('2d');
  const center = SPRITE_SIZE / 2;
  const gradient = context.createRadialGradient(center, center, 0, center, center, center);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.45, 'rgba(250, 252, 255, 0.92)');
  gradient.addColorStop(0.7, 'rgba(205, 221, 242, 0.4)');
  gradient.addColorStop(1, 'rgba(190, 210, 235, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite.transferToImageBitmap();
}

// 하늘에서 내리는 눈송이와, 흩날려 떨어져 나온 눈송이(loose)를 함께 관리한다.
export class Snowfall {
  constructor() {
    this.flakes = [];
    this.loose = [];
    this.pool = [];
    this.sprite = createSprite();
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  createFlake() {
    return this.pool.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, radius: 1, depth: 1, phase: 0, swayRate: 1, landsOnIcons: false, mass: 0 };
  }

  // depth(0~1)가 클수록 가까운 눈송이로, 더 크고 빠르고 선명하다.
  prepareFlake(flake, x, y) {
    flake.x = x;
    flake.y = y;
    flake.vx = 0;
    flake.vy = 0;
    flake.depth = Math.random() ** 1.6;
    flake.radius = SNOW.minRadius + (SNOW.maxRadius - SNOW.minRadius) * flake.depth;
    flake.phase = randomBetween(0, Math.PI * 2);
    flake.swayRate = randomBetween(0.5, 1.6);
    flake.landsOnIcons = Math.random() < SNOW.iconLandingChance;
    return flake;
  }

  // 바람에 밀려 화면 한쪽이 비지 않도록 바람이 불어오는 쪽까지 넓게 생성한다.
  respawn(flake, windSpeed) {
    const drift = clamp((windSpeed * this.height) / SNOW.maxFallSpeed, -this.width, this.width);
    const left = Math.min(0, -drift);
    const right = this.width + Math.max(0, -drift);
    this.prepareFlake(flake, randomBetween(left, right), randomBetween(-60, -5));
    flake.vx = windSpeed;
  }

  // mass는 떨어진 곳에 쌓일 눈의 면적이다. 파낸 눈보다 많이 쌓이지 않도록 만든 쪽에서 정한다.
  addLoose(x, y, vx, vy, mass = 0) {
    if (this.loose.length >= SNOW.maxLooseFlakes) return;
    const flake = this.prepareFlake(this.createFlake(), x, y);
    flake.vx = vx;
    flake.vy = vy;
    flake.landsOnIcons = false;
    flake.mass = mass;
    this.loose.push(flake);
  }

  burst(x, y, count, speed, { vx = 0, vy = 0, mass = 0 } = {}) {
    for (let index = 0; index < count; index++) {
      const angle = randomBetween(0, Math.PI * 2);
      const power = randomBetween(0.2, 1) * speed;
      this.addLoose(x, y, vx + Math.cos(angle) * power, vy + Math.sin(angle) * power - speed * 0.4, mass / count);
    }
  }

  // 눈송이 수를 목표에 맞춘다. 줄일 때는 화면에서 갑자기 사라지지 않도록 착지 시점에 제거한다.
  matchCount(settings, snowing) {
    const megapixels = (this.width * this.height) / 1e6;
    this.target = snowing
      ? Math.round(Math.min(SNOW.maxFlakes, SNOW.flakesPerMegapixel * megapixels * (settings.snowIntensity / 100)))
      : 0;
    while (this.flakes.length < this.target) {
      const flake = this.prepareFlake(this.createFlake(), randomBetween(0, this.width), 0);
      flake.y = randomBetween(-this.height, -5);
      this.flakes.push(flake);
    }
  }

  update(dt, { settings, wind, cursor, surfaces, fire }) {
    const scale = settings.particleSize / 100;
    const speedScale = settings.fallSpeed / 100;
    const reach = cursor.present && cursor.speed > 0 ? cursor.reach : 0;
    for (const list of [this.flakes, this.loose]) {
      const isLoose = list === this.loose;
      for (let index = list.length - 1; index >= 0; index--) {
        const flake = list[index];
        const previousY = flake.y;
        this.moveFlake(flake, dt, wind.speed, speedScale);
        if (reach > 0) cursor.applyTo(flake, dt, reach);
        const mass = isLoose
          ? flake.mass
          : (flake.radius * scale) ** 2 * SNOW.depositPerRadiusSquared * surfaces.depositScale;
        const landed = fire.melts(flake) || surfaces.land(flake, previousY, mass);
        const lost = flake.y > this.height + 10 || flake.x < -this.width * 1.1 || flake.x > this.width * 2.1;
        if (!landed && !lost) continue;
        if (!isLoose && list.length <= this.target) {
          this.respawn(flake, wind.speed);
        } else {
          list[index] = list[list.length - 1];
          list.pop();
          this.pool.push(flake);
        }
      }
    }
  }

  moveFlake(flake, dt, windSpeed, speedScale) {
    flake.phase += flake.swayRate * dt;
    const sway = Math.sin(flake.phase) * SNOW.swaySpeed + Math.sin(flake.phase * 2.3) * SNOW.swaySpeed * 0.4;
    const windFactor = 0.45 + flake.depth * 0.55;
    const terminal = (SNOW.minFallSpeed + (SNOW.maxFallSpeed - SNOW.minFallSpeed) * flake.depth) * speedScale;
    const damping = 1 - Math.exp(-SNOW.airDrag * dt);
    flake.vx += (windSpeed * windFactor + sway - flake.vx) * damping;
    // 위로 튕긴 눈은 중력으로 되돌아오고, 이후에는 종단 속도로 떨어진다.
    if (flake.vy < terminal) flake.vy = Math.min(terminal, flake.vy + SNOW.gravity * dt);
    else flake.vy += (terminal - flake.vy) * damping;
    flake.x += flake.vx * dt;
    flake.y += flake.vy * dt;
  }

  draw(context, settings) {
    const scale = settings.particleSize / 100;
    for (const list of [this.flakes, this.loose]) {
      for (const flake of list) {
        // 스프라이트의 바깥쪽은 투명하게 번지므로 실제 반지름보다 크게 그린다.
        const size = flake.radius * scale * 2.8;
        if (flake.y < -size || flake.x < -size || flake.x > this.width + size) continue;
        context.globalAlpha = 0.5 + flake.depth * 0.5;
        context.drawImage(this.sprite, flake.x - size / 2, flake.y - size / 2, size, size);
      }
    }
    context.globalAlpha = 1;
  }

  get isEmpty() {
    return this.flakes.length === 0 && this.loose.length === 0;
  }
}
