import { CURSOR, FIRE, FOLIAGE, PILE } from '../config.js';
import { clamp, randomBetween } from '../random.js';
import { createSprites, drawPiece } from './foliagePainter.js';
import { LeafPile } from './leafPile.js';
import { PilePainter } from './pilePainter.js';

// 흔들리며 내려와 바닥에 쌓이는 꽃잎이나 나뭇잎. 종류별 차이는 kind(PETAL, LEAF)가 정한다.
export class Foliage {
  constructor(kind, surfaces) {
    this.kind = kind;
    this.surfaces = surfaces;
    this.isActive = false;
    this.sprites = createSprites(kind);
    this.falling = [];
    this.resting = [];
    this.painter = new PilePainter(kind, this.sprites);
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    const { leafPiles } = this.surfaces;
    const previous = leafPiles.indexOf(this.pile);
    if (previous >= 0) leafPiles.splice(previous, 1);
    this.pile = new LeafPile({ width, height, surfaces: this.surfaces });
    leafPiles.push(this.pile);
    this.painter.resize(width, height, ratio);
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
      // 쌓일 잎의 면적. null이면 착지할 때 크기에 맞춰 정하고, 이미 쌓였으면 0이다.
      area: null,
    };
  }

  // 바람에 밀려 화면 한쪽이 비지 않도록 바람이 불어오는 쪽까지 넓게 생성한다.
  createAbove(windSpeed) {
    const drift = clamp((windSpeed * this.height) / this.kind.maxFallSpeed, -this.width, this.width);
    const x = randomBetween(Math.min(0, -drift), this.width + Math.max(0, -drift));
    return this.createPiece(x, randomBetween(-90, -30), windSpeed);
  }

  // 줄일 때는 화면에서 갑자기 사라지지 않도록 착지 시점에 제거한다.
  matchCount(settings) {
    this.isActive = settings.weather === this.kind.weather;
    const megapixels = (this.width * this.height) / 1e6;
    const wanted = this.kind.perMegapixel * megapixels * (settings[this.kind.intensitySetting] / 100);
    this.target = this.isActive ? Math.round(Math.min(this.kind.maxCount, wanted)) : 0;
    while (this.falling.length < this.target) {
      this.falling.push(this.createPiece(randomBetween(0, this.width), randomBetween(-this.height, -30)));
    }
  }

  update(dt, scene) {
    if (this.isEmpty) return;
    this.updatePile(dt, scene);
    this.updateFalling(dt, scene);
    this.updateResting(dt, scene);
  }

  updatePile(dt, { settings, fire }) {
    const { pile } = this;
    const maxHeight = (this.height * settings[this.kind.depthSetting]) / 100;
    if (maxHeight !== pile.maxHeight) pile.setMaxHeight(maxHeight);
    if (!this.isActive) pile.clear(dt);
    if (fire.active && pile.heightAt(fire.x) > 0 && fire.y > pile.topAt(fire.x) - FIRE.radius) {
      pile.remove(fire.x, FIRE.radius, PILE.burnSpeed * dt);
    }
    pile.update(dt);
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
      if (surface) this.rest(piece, surface, settings.particleSize / 100);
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

  findLanding(piece, previousY, { icons }) {
    if (piece.x < 0 || piece.x > this.width || piece.vy < 0) return null;
    if (piece.landsOnIcons) {
      for (const icon of icons) {
        if (!icon.contains(piece.x)) continue;
        const top = icon.topAt(piece.x);
        if (previousY <= top && piece.y >= top) return icon;
      }
    }
    return piece.y >= this.surfaces.groundAt(piece.x) ? this.pile : null;
  }

  // 착지한 만큼 더미가 높아지고, 잎은 표면에 머물다가 더미와 하나가 된다.
  rest(piece, surface, scale) {
    // 다른 계절에 쏟은 잎은 표면에 잠시 놓였다가 사라진다.
    if (surface === this.pile && this.isActive) {
      if (piece.area === null) {
        const area = (piece.radius * scale) ** 2 * this.kind.depositPerRadiusSquared * this.pile.depositScale;
        this.pile.deposit(piece.x, area);
      } else if (piece.area > 0) {
        this.pile.restore(piece.x, piece.area);
      }
      piece.area = 0;
    }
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
      const isLoose = piece.surface !== this.pile && !surfaces.icons.includes(piece.surface);
      if (!isGone && !isBlown && !isLoose) {
        piece.y = piece.surface === this.pile ? surfaces.groundAt(piece.x) : piece.surface.topAt(piece.x);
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

  // 공중으로 던진 잎. 떨어진 곳에 area만큼 쌓인다.
  toss(x, y, vx, vy, area) {
    const piece = this.createPiece(x, y, vx);
    piece.vy = vy;
    piece.area = area;
    this.falling.push(piece);
  }

  // 표면에 놓인 가까운 잎을 거두어 반환한다.
  takeResting(x, radius) {
    const isNear = (piece) => piece.surface === this.pile && Math.abs(piece.x - x) < radius;
    const taken = this.resting.filter(isNear);
    this.resting = this.resting.filter((piece) => !isNear(piece));
    return taken;
  }

  draw(context, settings) {
    const scale = settings.particleSize / 100;
    // 큰 그림을 작게 줄여 찍을 때 가장자리가 거칠어지지 않게 한다.
    context.imageSmoothingQuality = 'medium';
    // 아이콘 위의 잎은 더미가 높아지면 그 아래에 묻힌다.
    this.drawResting(context, scale, (surface) => surface !== this.pile);
    if (this.pile.peak >= PILE.minVisiblePeak) this.painter.draw(context, this.pile);
    this.drawResting(context, scale, (surface) => surface === this.pile);
    for (const piece of this.falling) {
      const margin = piece.radius * scale * 1.5;
      if (piece.y < -margin || piece.x < -margin || piece.x > this.width + margin) continue;
      drawPiece(context, piece, scale);
    }
  }

  drawResting(context, scale, isIncluded) {
    for (const piece of this.resting) {
      if (!isIncluded(piece.surface)) continue;
      context.globalAlpha = Math.min(1, piece.restLeft / FOLIAGE.fadeSeconds);
      drawPiece(context, piece, scale);
    }
    context.globalAlpha = 1;
  }

  get isEmpty() {
    return this.pile.peak === 0 && this.falling.length === 0 && this.resting.length === 0;
  }
}
