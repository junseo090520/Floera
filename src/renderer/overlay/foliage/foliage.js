import { CURSOR, FOLIAGE } from '../config.js';
import { clamp, randomBetween } from '../random.js';
import { createSprites, drawPiece } from './foliagePainter.js';

// 흔들리며 내려와 잠시 머물다 사라지는 꽃잎이나 나뭇잎. 종류별 차이는 kind(PETAL, LEAF)가 정한다.
export class Foliage {
  constructor(kind) {
    this.kind = kind;
    this.sprites = createSprites(kind);
    this.falling = [];
    this.resting = [];
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  createPiece(x, y, vx = 0) {
    const { kind } = this;
    // depth(0~1)가 클수록 가까워서 더 크고 빠르다.
    const depth = Math.random();
    return {
      x,
      y,
      vx,
      vy: 0,
      radius: kind.minRadius + (kind.maxRadius - kind.minRadius) * depth,
      fallSpeed: kind.minFallSpeed + (kind.maxFallSpeed - kind.minFallSpeed) * depth,
      windFactor: randomBetween(0.6, 1.1),
      sprite: this.sprites[Math.floor(Math.random() * this.sprites.length)],
      phase: randomBetween(0, Math.PI * 2),
      swayRate: randomBetween(kind.minSwayRate, kind.maxSwayRate),
      angle: randomBetween(0, Math.PI * 2),
      spin: randomBetween(-kind.maxSpin, kind.maxSpin),
      flip: randomBetween(0, Math.PI * 2),
      flipRate: randomBetween(kind.minFlipRate, kind.maxFlipRate),
      landsOnIcons: Math.random() < FOLIAGE.iconLandingChance,
      surface: null,
      settled: 0,
      lift: 0,
      restLeft: 0,
    };
  }

  // 바람에 밀려 화면 한쪽이 비지 않도록 바람이 불어오는 쪽까지 넓게 생성한다.
  createAbove(windSpeed) {
    const drift = clamp((windSpeed * this.height) / this.kind.maxFallSpeed, -this.width, this.width);
    const x = randomBetween(Math.min(0, -drift), this.width + Math.max(0, -drift));
    return this.createPiece(x, randomBetween(-90, -30), windSpeed);
  }

  // 줄일 때는 화면에서 갑자기 사라지지 않도록 착지 시점에 제거한다.
  matchCount(intensity, active) {
    const megapixels = (this.width * this.height) / 1e6;
    const wanted = this.kind.perMegapixel * megapixels * (intensity / 100);
    this.target = active ? Math.round(Math.min(this.kind.maxCount, wanted)) : 0;
    while (this.falling.length < this.target) {
      this.falling.push(this.createPiece(randomBetween(0, this.width), randomBetween(-this.height, -30)));
    }
  }

  update(dt, scene) {
    if (this.isEmpty) return;
    this.updateFalling(dt, scene);
    this.updateResting(dt, scene);
  }

  updateFalling(dt, { settings, wind, cursor, surfaces, fire }) {
    const speedScale = settings.fallSpeed / 100;
    const reach = cursor.present && cursor.speed > 0 ? cursor.reach : 0;
    for (let index = this.falling.length - 1; index >= 0; index--) {
      const piece = this.falling[index];
      const previousY = piece.y;
      this.move(piece, dt, wind.speed, speedScale);
      if (reach > 0) cursor.applyTo(piece, dt, reach);
      const surface = this.findLanding(piece, previousY, surfaces);
      const lost = piece.y > this.height + 60 || piece.x < -this.width * 1.1 || piece.x > this.width * 2.1;
      if (!surface && !lost && !fire.melts(piece)) continue;
      if (surface) this.rest(piece, surface);
      if (this.falling.length <= this.target) {
        this.falling[index] = this.createAbove(wind.speed);
      } else {
        this.falling[index] = this.falling[this.falling.length - 1];
        this.falling.pop();
      }
    }
  }

  move(piece, dt, windSpeed, speedScale) {
    const { kind } = this;
    piece.phase += piece.swayRate * dt;
    piece.angle += (piece.spin + Math.cos(piece.phase) * kind.rock) * dt;
    piece.flip += piece.flipRate * dt;
    piece.settled = Math.max(0, piece.settled - FOLIAGE.settleRate * dt);
    // 좌우로 미끄러지다가 방향을 바꾸는 순간에는 잠깐 떠 있는 듯 느려진다.
    const swing = Math.sin(piece.phase);
    const terminal = piece.fallSpeed * speedScale * (1 - FOLIAGE.hover + FOLIAGE.hover * 2 * Math.abs(swing));
    const damping = 1 - Math.exp(-FOLIAGE.airDrag * dt);
    piece.vx += (windSpeed * piece.windFactor + swing * kind.swaySpeed - piece.vx) * damping;
    piece.vy += (terminal - piece.vy) * damping;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
  }

  findLanding(piece, previousY, { floor, icons }) {
    if (piece.x < 0 || piece.x > this.width || piece.vy < 0) return null;
    if (piece.landsOnIcons) {
      for (const icon of icons) {
        if (!icon.contains(piece.x)) continue;
        const top = icon.topAt(piece.x);
        if (previousY <= top && piece.y >= top) return icon;
      }
    }
    return piece.y >= floor.topAt(piece.x) ? floor : null;
  }

  rest(piece, surface) {
    if (this.resting.length >= FOLIAGE.maxResting) return;
    piece.surface = surface;
    piece.lift = randomBetween(0, FOLIAGE.maxLift);
    piece.restLeft = randomBetween(FOLIAGE.minRestSeconds, FOLIAGE.maxRestSeconds);
    this.resting.push(piece);
  }

  updateResting(dt, { cursor, surfaces, fire }) {
    const reach = cursor.present && cursor.speed > CURSOR.scatterSpeed ? cursor.reach : 0;
    for (let index = this.resting.length - 1; index >= 0; index--) {
      const piece = this.resting[index];
      piece.restLeft -= dt;
      piece.settled = Math.min(1, piece.settled + FOLIAGE.settleRate * dt);
      const isGone = piece.restLeft <= 0 || fire.melts(piece);
      const isBlown = Math.hypot(piece.x - cursor.x, piece.y - cursor.y) < reach;
      // 앉아 있던 아이콘이 옮겨지면 다시 떨어진다.
      const isLoose = piece.surface !== surfaces.floor && !surfaces.icons.includes(piece.surface);
      if (!isGone && !isBlown && !isLoose) {
        piece.y = piece.surface.topAt(piece.x);
        continue;
      }
      this.resting[index] = this.resting[this.resting.length - 1];
      this.resting.pop();
      if (!isGone) this.takeOff(piece, isBlown ? cursor : null);
    }
  }

  takeOff(piece, cursor) {
    piece.surface = null;
    piece.vx = 0;
    piece.vy = 0;
    if (cursor) {
      piece.vx = cursor.vx * randomBetween(0.1, 0.35);
      piece.vy = -randomBetween(FOLIAGE.minBlowSpeed, FOLIAGE.maxBlowSpeed);
    }
    this.falling.push(piece);
  }

  draw(context, settings) {
    const scale = settings.particleSize / 100;
    // 큰 그림을 작게 줄여 찍을 때 가장자리가 거칠어지지 않게 한다.
    context.imageSmoothingQuality = 'medium';
    for (const piece of this.resting) {
      context.globalAlpha = Math.min(1, piece.restLeft / FOLIAGE.fadeSeconds);
      drawPiece(context, piece, scale);
    }
    context.globalAlpha = 1;
    for (const piece of this.falling) {
      const margin = piece.radius * scale * 1.5;
      if (piece.y < -margin || piece.x < -margin || piece.x > this.width + margin) continue;
      drawPiece(context, piece, scale);
    }
  }

  get isEmpty() {
    return this.falling.length === 0 && this.resting.length === 0;
  }
}
