import { CURSOR, FIRE, FOLIAGE, PILE, WINDOW } from '../config.js';
import { clamp, randomBetween } from '../random.js';
import { createShaded, createSprites, drawPiece } from './foliagePainter.js';
import { LeafPile } from './leafPile.js';
import { PilePainter } from './pilePainter.js';

// 흔들리며 내려와 바닥에 쌓이는 꽃잎이나 나뭇잎. 종류별 차이는 kind(PETAL, LEAF)가 정한다.
export class Foliage {
  constructor(kind, surfaces) {
    this.kind = kind;
    this.surfaces = surfaces;
    this.isActive = false;
    this.sprites = createSprites(kind);
    this.shadedSprites = createShaded(this.sprites, kind.pile.tileShade);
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
    this.pile = new LeafPile({ width, height });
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
      slope: 0,
      flatness: randomBetween(FOLIAGE.minFlatness, FOLIAGE.maxFlatness),
      restTime: 0,
      restLeft: Infinity,
      // 앞으로 쌓일 잎의 면적. null이면 착지할 때 크기에 맞춰 정하고, 다 쌓였으면 0이다.
      area: null,
      isPoured: false,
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

  updatePile(dt, { settings, fire, cursor }) {
    const { pile } = this;
    const maxHeight = (this.height * settings[this.kind.depthSetting]) / 100;
    if (maxHeight !== pile.maxHeight) pile.setMaxHeight(maxHeight);
    pile.fade(dt, this.isActive);
    if (pile.opacity === 0) this.painter.clear();
    if (fire.active && pile.heightAt(fire.x) > 0 && fire.y > pile.topAt(fire.x) - FIRE.radius) {
      pile.remove(fire.x, FIRE.radius, PILE.burnSpeed * dt);
    }
    this.scatter(dt, settings, cursor);
    pile.update(dt);
    this.painter.update(dt, pile);
  }

  // 커서가 빠르게 스치면 더미 위의 잎이 진행 방향으로 날린다.
  scatter(dt, settings, cursor) {
    const { pile } = this;
    const { x, y } = cursor;
    if (!this.isActive || settings.fireEnabled || !cursor.present || cursor.speed < CURSOR.scatterSpeed) return;
    if (pile.heightAt(x) < PILE.minGrabHeight || Math.abs(y - pile.topAt(x)) > CURSOR.scatterRadius) return;
    if (Math.random() > PILE.blownPerSecond * dt) return;
    const area = pile.remove(x, PILE.blownRadius, PILE.blownDepth);
    const startX = clamp(x + randomBetween(-1, 1) * PILE.blownRadius, 0, this.width);
    this.toss({ x: startX, y: pile.topAt(startX), ...this.blowVelocity(cursor), area });
  }

  blowVelocity(cursor) {
    return { vx: cursor.vx * randomBetween(0.1, 0.35), vy: -randomBetween(FOLIAGE.minBlowSpeed, FOLIAGE.maxBlowSpeed) };
  }

  updateFalling(dt, { settings, wind, cursor, surfaces, fire }) {
    const speedScale = settings.fallSpeed / 100;
    const reach = cursor.present && cursor.speed > 0 ? cursor.reach : 0;
    for (let index = this.falling.length - 1; index >= 0; index--) {
      const piece = this.falling[index];
      const previousY = piece.y;
      this.move(piece, dt, wind.speed, speedScale);
      if (reach > 0) cursor.applyTo(piece, dt, reach);
      const surface = this.findLanding(piece, previousY, surfaces, settings.particleSize / 100);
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

  findLanding(piece, previousY, { perches }, scale) {
    if (piece.x < 0 || piece.x > this.width || piece.vy < 0) return null;
    if (piece.landsOnIcons) {
      for (const icon of perches) {
        if (!icon.contains(piece.x)) continue;
        const top = icon.topAt(piece.x) - this.liftOn(icon, piece, scale);
        if (previousY <= top && piece.y >= top) return icon;
      }
    }
    return piece.y >= this.surfaces.groundAt(piece.x) - this.liftOn(this.pile, piece, scale) ? this.pile : null;
  }

  // 맨바닥에서는 아래로 잘리지 않게 띄우고, 잎이 쌓인 곳에서는 표면에 묻힌 듯 놓는다.
  liftOn(surface, { x, radius, flatness }, scale) {
    const halfHeight = radius * scale * flatness * 0.6;
    return surface === this.pile ? Math.max(0, halfHeight - this.pile.heightAt(x)) : halfHeight;
  }

  // 떨어지던 힘이 남아 조금 미끄러지고 돈 뒤 멈춘다.
  rest(piece, surface, scale) {
    if (this.resting.length >= FOLIAGE.maxResting) return;
    if (piece.area === null) {
      piece.area = (piece.radius * scale) ** 2 * this.kind.depositPerRadiusSquared * this.pile.depositScale;
    }
    piece.surface = surface;
    piece.vx *= FOLIAGE.slideRatio;
    piece.spin = randomBetween(-1, 1) * FOLIAGE.settleSpin;
    piece.restTime = 0;
    // 바람에 날렸다가 다시 앉아도 남은 시간은 되돌아가지 않는다.
    const restSeconds = this.isActive
      ? randomBetween(FOLIAGE.minRestSeconds, FOLIAGE.maxRestSeconds)
      : randomBetween(FOLIAGE.offSeasonMinSeconds, FOLIAGE.offSeasonMaxSeconds);
    piece.restLeft = Math.min(piece.restLeft, restSeconds);
    this.resting.push(piece);
  }

  updateResting(dt, { settings, cursor, surfaces, fire }) {
    const scale = settings.particleSize / 100;
    const reach = cursor.present && cursor.speed > CURSOR.scatterSpeed ? cursor.reach : 0;
    for (let index = this.resting.length - 1; index >= 0; index--) {
      const piece = this.resting[index];
      const isBurnt = fire.melts(piece);
      const isBlown = Math.hypot(piece.x - cursor.x, piece.y - cursor.y) < reach;
      // 앉아 있던 아이콘이나 창이 없어지거나 빠르게 움직이면 다시 떨어진다.
      piece.x += piece.surface.frameX;
      const isLoose = piece.surface !== this.pile
        && (!surfaces.perches.includes(piece.surface) || Math.abs(piece.surface.frameX) > WINDOW.slipDistance);
      if (!isBurnt && !isBlown && !isLoose) {
        this.settle(piece, dt, surfaces, scale);
        if (this.canJoinPile(piece, surfaces)) this.painter.stamp(this.pile, piece, scale);
        else if (piece.restLeft > 0) continue;
      }
      this.resting[index] = this.resting[this.resting.length - 1];
      this.resting.pop();
      if (isBlown || isLoose) this.takeOff(piece, isBlown ? cursor : null);
    }
  }

  settle(piece, dt, surfaces, scale) {
    const { surface } = piece;
    const friction = Math.exp(-FOLIAGE.slideFriction * dt);
    piece.restTime += dt;
    piece.restLeft -= dt;
    if (!this.isActive) piece.restLeft = Math.min(piece.restLeft, FOLIAGE.offSeasonMaxSeconds);
    piece.settled += (1 - piece.settled) * (1 - Math.exp(-FOLIAGE.settleRate * 2 * dt));
    piece.vx *= friction;
    piece.spin *= friction;
    piece.angle += piece.spin * dt;
    const right = surface === this.pile ? this.width : surface.x + surface.width;
    piece.x = clamp(piece.x + piece.vx * dt, surface.x, right);
    piece.slope = -Math.atan(surface.slopeAt(piece.x));
    const ground = surface === this.pile ? surfaces.groundAt(piece.x) : surface.topAt(piece.x);
    piece.y = ground - this.liftOn(surface, piece, scale);
    if (surface === this.pile && this.isActive) this.settleArea(piece, dt);
  }

  // 잎이 자리를 잡는 동안 더미도 그만큼 천천히 높아진다.
  settleArea(piece, dt) {
    if (piece.area === 0) return;
    const timeLeft = FOLIAGE.settleSeconds - piece.restTime;
    const area = timeLeft <= 0 ? piece.area : piece.area * Math.min(1, dt / (timeLeft + dt));
    if (piece.isPoured) this.pile.restore(piece.x, area);
    else this.pile.deposit(piece.x, area);
    piece.area -= area;
  }

  // 자리를 잡은 잎은 더미의 일부가 된다. 쌓이지 않는 곳에 놓인 잎은 잠시 뒤 옅어지며 사라진다.
  canJoinPile(piece, { floor }) {
    return piece.surface === this.pile && this.isActive && this.pile.maxHeight > 0
      && this.painter.isRefreshingAt(piece.x) && piece.restTime >= FOLIAGE.settleSeconds && floor.heightAt(piece.x) <= this.pile.heightAt(piece.x) + 1;
  }

  takeOff(piece, cursor) {
    piece.surface = null;
    piece.vx = 0;
    piece.vy = 0;
    if (cursor) Object.assign(piece, this.blowVelocity(cursor));
    this.falling.push(piece);
  }

  // 공중으로 던진 잎. 떨어진 곳에 area만큼 쌓인다.
  toss({ x, y, ...motion }) {
    this.falling.push(Object.assign(this.createPiece(x, y), motion, { isPoured: true }));
  }

  // 표면에 놓인 가까운 잎이 있으면 하나 거두어 반환한다.
  takeResting(x, radius) {
    const index = this.resting.findIndex((piece) => piece.surface === this.pile && Math.abs(piece.x - x) < radius);
    return index < 0 ? null : this.resting.splice(index, 1)[0];
  }

  draw(context, settings) {
    const scale = settings.particleSize / 100;
    // 큰 그림을 작게 줄여 찍을 때 가장자리가 거칠어지지 않게 한다.
    context.imageSmoothingQuality = 'medium';
    // 아이콘 위의 잎은 더미가 높아지면 그 아래에 묻힌다.
    this.drawResting(context, scale, (surface) => surface !== this.pile);
    this.painter.draw(context, this.pile);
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
    return this.pile.peak === 0 && this.painter.isBlank && this.falling.length === 0 && this.resting.length === 0;
  }
}
