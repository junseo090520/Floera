import { SACK } from '../config.js';
import { clamp, randomBetween } from '../random.js';
import { arrangeLeaves, drawLeaf, drawSack } from './sackPainter.js';

const mix = (from, to, progress) => from + (to - from) * progress;

// 쌓인 잎을 더블클릭하면 주변의 잎을 모아 담는 자루. 끌어서 옮기고, 다시 더블클릭하면 쏟아진다.
export class Sacks {
  constructor(surfaces, foliages) {
    this.surfaces = surfaces;
    this.foliages = foliages;
    this.sacks = [];
    // 자루로 날아 들어가는 잎
    this.flying = [];
    this.held = null;
    this.isFireOn = false;
    this.pointer = { x: 0, y: 0 };
    this.grab = { x: 0, y: 0 };
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  get isEmpty() {
    return this.sacks.length === 0;
  }

  // x, y는 자루 바닥의 가운데이고, fill(0~1)은 담긴 정도이다.
  createSack(foliage, x, y) {
    return {
      foliage, x, y, vx: 0, vy: 0, fill: 0, area: 0, gatherLeft: SACK.gatherSeconds, gatherX: x, sent: 0, emptying: 0, time: 0, leaves: arrangeLeaves(foliage),
    };
  }

  sizeOf({ fill }) {
    return SACK.minScale + (1 - SACK.minScale) * fill;
  }

  // 다 담겨서 바닥에 가만히 놓여 있는 자루들
  listReady() {
    return this.sacks.filter((sack) => (
      sack !== this.held && sack.gatherLeft <= 0 && sack.emptying === 0 && sack.vy === 0
      && !this.flying.some((leaf) => leaf.sack === sack)
    ));
  }

  take(sack) {
    this.sacks.splice(this.sacks.indexOf(sack), 1);
  }

  // 나중에 만든 자루가 위에 보이므로 뒤에서부터 찾는다.
  findAt(x, y) {
    return this.sacks.findLast((sack) => {
      const size = this.sizeOf(sack);
      return sack.emptying === 0 && Math.abs(x - sack.x) <= (SACK.width / 2) * size && y <= sack.y && y >= sack.y - SACK.height * size;
    }) ?? null;
  }

  // 바탕화면 대신 이 창이 클릭을 받아야 하는 지점인지 확인한다.
  // 잎에 덮인 아이콘은 클릭되지 않게 막고, 보이는 아이콘은 항상 클릭이 우선한다.
  capturesPointer(x, y) {
    if (this.findAt(x, y)) return true;
    const isCovered = this.foliages.some(({ pile }) => pile.covers(x, y));
    if (this.surfaces.isOverIcon(x, y)) return isCovered;
    return !this.isFireOn && this.foliages.some(({ isActive, pile }) => isActive && pile.isNearSurface(x, y));
  }

  press(x, y) {
    this.held = this.findAt(x, y);
    if (!this.held) return this.capturesPointer(x, y);
    this.pointer.x = x;
    this.pointer.y = y;
    this.grab.x = this.held.x - x;
    this.grab.y = this.held.y - y;
    return true;
  }

  drag(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  release() {
    this.held = null;
  }

  doubleClick(x, y) {
    const sack = this.findAt(x, y);
    if (sack) {
      this.pour(sack);
      return;
    }
    if (this.isFireOn) return;
    const foliage = this.foliages.find(({ isActive, pile }) => isActive && (pile.isNearSurface(x, y) || pile.covers(x, y)));
    if (foliage) this.gather(foliage, x);
  }

  gather(foliage, x) {
    const margin = SACK.width / 2;
    const sackX = clamp(x, margin, this.width - margin);
    const sack = this.createSack(foliage, sackX, foliage.pile.topAt(sackX));
    if (this.sacks.length >= SACK.maxCount) this.pour(this.sacks.find(({ emptying }) => emptying === 0) ?? this.sacks[0]);
    this.sacks.push(sack);
  }

  // 담긴 잎을 모두 쏟아 더미로 되돌린다.
  pour(sack) {
    if (sack === this.held) this.held = null;
    sack.gatherLeft = 0;
    sack.emptying = Number.EPSILON;
    this.flying = this.flying.filter((leaf) => leaf.sack !== sack);
    const size = this.sizeOf(sack);
    const poured = sack.leaves.filter(({ isFilled }) => isFilled);
    // 담겨 있던 잎이 그 자리에서 그대로 튀어나온다.
    for (const leaf of poured) {
      sack.foliage.toss({
        x: sack.x + leaf.x * size,
        y: sack.y + leaf.y * size,
        vx: randomBetween(-1, 1) * SACK.pourSpread,
        vy: -randomBetween(SACK.minPourSpeed, SACK.maxPourSpeed),
        sprite: leaf.sprite,
        angle: leaf.angle,
        area: sack.area / poured.length,
      });
      leaf.isFilled = false;
    }
    sack.area = 0;
  }

  // 표면의 잎 하나가 자루 속 정해진 자리(slot)로 날아간다.
  fly(sack, slot) {
    const { foliage } = sack;
    const { pile } = foliage;
    const x = clamp(sack.gatherX + randomBetween(-1, 1) * SACK.gatherRadius, 0, this.width);
    const { radius, angle, sprite, x: fromX, y: fromY } = foliage.takeResting(x, SACK.gatherRadius / 4) ?? foliage.createPiece(x, pile.topAt(x));
    slot.sprite = sprite;
    this.flying.push({
      sack, slot, sprite, radius, angle, x: fromX, y: fromY, time: 0, duration: randomBetween(SACK.minFlight, SACK.maxFlight), arc: randomBetween(SACK.minArc, SACK.maxArc), flutter: randomBetween(0, 6), turns: Math.round(randomBetween(-1, 1)) * Math.PI * 2,
    });
  }

  // 날아가지 않고 바로 담긴 상태로 만든다.
  fillTo(sack, fill) {
    sack.fill = fill;
    sack.time = SACK.appearSeconds;
    const { sprites } = sack.foliage;
    sack.leaves.forEach((slot, index) => {
      slot.isFilled = index < sack.leaves.length * fill;
      slot.sprite ??= sprites[Math.floor(Math.random() * sprites.length)];
    });
  }

  update(dt, { settings }) {
    this.isFireOn = settings.fireEnabled;
    for (let index = this.sacks.length - 1; index >= 0; index--) {
      const sack = this.sacks[index];
      sack.time += dt;
      if (sack.gatherLeft > 0) this.collect(sack, dt);
      if (sack === this.held) this.followPointer(sack, dt);
      else this.fall(sack, dt);
      if (sack.emptying > 0) sack.emptying += dt / SACK.emptySeconds;
      if (sack.emptying >= 1) this.sacks.splice(index, 1);
    }
    this.separate(dt);
    for (const leaf of this.flying) {
      leaf.time += dt;
      if (leaf.time >= leaf.duration) leaf.slot.isFilled = true;
    }
    this.flying = this.flying.filter(({ slot }) => !slot.isFilled);
  }

  // 주변의 잎을 실제로 덜어 내면서, 덜어 낸 만큼 자루가 불룩해진다.
  collect(sack, dt) {
    const { pile } = sack.foliage;
    const step = Math.min(dt, sack.gatherLeft);
    const depth = Math.min(1, 1 - sack.area / SACK.fullArea) * SACK.gatherDepth * (step / SACK.gatherSeconds);
    sack.gatherLeft -= step;
    sack.area += pile.remove(sack.gatherX, SACK.gatherRadius, depth);
    sack.fill = Math.min(1, sack.area / SACK.fullArea);
    // 담긴 만큼 자리를 채울 잎을 보낸다.
    const wanted = Math.ceil(sack.leaves.length * sack.fill);
    for (; sack.sent < wanted; sack.sent++) this.fly(sack, sack.leaves[sack.sent]);
  }

  followPointer(sack, dt) {
    const follow = 1 - Math.exp(-SACK.dragStiffness * dt);
    const previousX = sack.x;
    const previousY = sack.y;
    sack.x += (this.pointer.x + this.grab.x - sack.x) * follow;
    sack.y += (this.pointer.y + this.grab.y - sack.y) * follow;
    this.keepInside(sack);
    sack.y = Math.min(sack.y, this.groundFor(sack));
    sack.vx = clamp((sack.x - previousX) / dt, -SACK.maxThrowSpeed, SACK.maxThrowSpeed);
    sack.vy = clamp((sack.y - previousY) / dt, -SACK.maxThrowSpeed, SACK.maxThrowSpeed);
  }

  fall(sack, dt) {
    sack.vy += SACK.gravity * dt;
    sack.x += sack.vx * dt;
    sack.y += sack.vy * dt;
    this.keepInside(sack);
    const ground = this.groundFor(sack);
    if (sack.y < ground) return;
    sack.y = ground;
    sack.vy = 0;
    sack.vx *= Math.exp(-SACK.friction * dt);
  }

  keepInside(sack) {
    const margin = (SACK.width / 2) * this.sizeOf(sack);
    sack.x = clamp(sack.x, margin, this.width - margin);
  }

  // 잎 더미에 살짝 파묻힌 높이. 폭 전체에서 평균을 내 작은 굴곡에 흔들리지 않게 한다.
  groundFor(sack) {
    const size = this.sizeOf(sack);
    let ground = 0;
    let depth = 0;
    for (const side of [-1, 0, 1]) {
      const x = sack.x + side * SACK.width * 0.3 * size;
      const snow = this.surfaces.floor.topAt(x);
      const top = this.surfaces.groundAt(x);
      ground += top / 3;
      depth += (snow - top) / 3;
    }
    return ground + Math.min(depth, SACK.sinkDepth * size);
  }

  // 나란히 놓인 자루끼리는 겹치지 않게 천천히 밀어낸다.
  separate(dt) {
    for (let first = 0; first < this.sacks.length; first++) {
      for (let second = first + 1; second < this.sacks.length; second++) {
        const a = this.sacks[first];
        const b = this.sacks[second];
        if (a === this.held || b === this.held || Math.abs(a.y - b.y) > SACK.height / 2) continue;
        const gap = (SACK.width / 2) * (this.sizeOf(a) + this.sizeOf(b)) * 0.9 - Math.abs(b.x - a.x);
        if (gap <= 0) continue;
        const push = (b.x < a.x ? -1 : 1) * gap * Math.min(0.5, SACK.separateRate * dt);
        a.x -= push;
        b.x += push;
        this.keepInside(a);
        this.keepInside(b);
      }
    }
  }

  draw(context) {
    for (const sack of this.sacks) {
      drawSack(context, sack, this.sizeOf(sack), () => this.drawFlyingLeaves(context, (leaf) => leaf.sack === sack && this.isEntering(leaf)));
    }
  }

  // 아직 입구에 닿지 않은 잎은 더미보다 앞에 보여야 하므로 따로 그린다.
  drawFlying(context) {
    this.drawFlyingLeaves(context, (leaf) => !this.isEntering(leaf));
  }

  isEntering({ slot, time, duration }) {
    return !slot.isOverRim && time / duration > SACK.enterAt;
  }

  // 입구 위로 솟았다가 제자리로 떨어지는 곡선을 따라가며, 놓일 모습으로 서서히 바뀐다.
  drawFlyingLeaves(context, isIncluded) {
    for (const leaf of this.flying) {
      if (!isIncluded(leaf)) continue;
      const { sack, slot, sprite, x, y, radius, angle, time, duration, arc, flutter, turns } = leaf;
      const size = this.sizeOf(sack);
      const progress = (time / duration) ** 1.25;
      const endX = sack.x + slot.x * size;
      const endY = sack.y + slot.y * size;
      const peakX = mix(x, endX, 0.8);
      const peakY = Math.min(y, endY) - arc;
      const tumble = 0.3 + 0.7 * Math.abs(Math.cos(flutter + time * 6));
      drawLeaf(context, sprite, {
        x: mix(mix(x, peakX, progress), mix(peakX, endX, progress), progress),
        y: mix(mix(y, peakY, progress), mix(peakY, endY, progress), progress),
        radius: mix(radius, slot.radius * size, progress),
        angle: mix(angle, slot.angle + turns, progress),
        squeeze: mix(tumble, slot.squeeze, progress ** 2),
      });
    }
  }
}
