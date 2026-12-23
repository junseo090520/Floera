import { ACCESSORY_KINDS, createAccessory, drawItem } from '../accessories/accessories.js';
import { GIFT } from '../config.js';
import { clamp, randomBetween } from '../random.js';
import { nearestNeck } from '../snowman.js';
import { drawBox, drawParachute } from './giftPainter.js';

const BOX_COLORS = [
  { box: '#4a86c5', lid: '#5b97d6', ribbon: '#fbe9a8' },
  { box: '#d6505a', lid: '#e3636c', ribbon: '#fff4e6' },
  { box: '#4f9d74', lid: '#60b086', ribbon: '#ffd9d3' },
  { box: '#8a6cc0', lid: '#9b7ed0', ribbon: '#ffe9a6' },
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// 낙하산 선물과, 선물에서 나온 장신구를 관리한다.
// 선물은 클릭하면 열리고, 선물과 장신구 모두 끌어서 옮길 수 있다.
export class Gifts {
  constructor(surfaces, snowballs) {
    this.surfaces = surfaces;
    this.snowballs = snowballs;
    this.gifts = [];
    this.items = [];
    this.confetti = [];
    this.upcoming = [];
    this.held = null;
    this.grab = { x: 0, y: 0, startX: 0, startY: 0, moved: false };
    this.target = null;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  get canReceive() {
    return this.gifts.length + this.items.length < GIFT.maxCount;
  }

  get isEmpty() {
    return this.gifts.length === 0 && this.items.length === 0 && this.confetti.length === 0;
  }

  drop(x, y, vx) {
    this.gifts.push({
      x, y, vx, vy: 20, colors: pick(BOX_COLORS), swing: 0, time: randomBetween(0, 5), hasLanded: false, folding: 0, foldDirection: 1, isOpen: false, openTime: 0,
    });
  }

  // 같은 장신구가 잇달아 나오지 않도록 모든 종류를 한 번씩 섞어서 꺼낸다.
  nextAccessory() {
    if (this.upcoming.length === 0) {
      this.upcoming = ACCESSORY_KINDS.map((kind) => ({ kind, order: Math.random() })).sort((a, b) => a.order - b.order);
    }
    return createAccessory(this.upcoming.pop().kind);
  }

  addItem(accessory, x, y, vx = randomBetween(-60, 60), vy = -GIFT.popSpeed) {
    this.items.push({ accessory, x, y, vx, vy, time: 0 });
  }

  // 바닥에 가만히 놓여 있는 장신구들
  listRestingItems() {
    return this.items.filter((item) => item !== this.held && item.vy === 0);
  }

  takeItem(item) {
    this.items.splice(this.items.indexOf(item), 1);
  }

  groundAt(x) {
    return this.surfaces.groundAt(clamp(x, 0, this.width)) - GIFT.size / 2;
  }

  // 나중에 놓인 것이 위에 보이므로 뒤에서부터 찾는다.
  findAt(x, y) {
    const isNear = (object) => Math.abs(object.x - x) < GIFT.grabRadius && Math.abs(object.y - y) < GIFT.grabRadius;
    return this.items.findLast(isNear) ?? this.gifts.findLast((gift) => gift.hasLanded && !gift.isOpen && isNear(gift)) ?? null;
  }

  press(x, y) {
    this.held = this.findAt(x, y);
    if (!this.held) return false;
    Object.assign(this.grab, { x: this.held.x - x, y: this.held.y - y, startX: x, startY: y, moved: false });
    return true;
  }

  drag(x, y) {
    if (!this.held) return;
    const { grab, held } = this;
    if (Math.hypot(x - grab.startX, y - grab.startY) > GIFT.clickTolerance) grab.moved = true;
    if (!grab.moved) return;
    held.x = clamp(x + grab.x, GIFT.size / 2, this.width - GIFT.size / 2);
    held.y = Math.min(y + grab.y, this.groundAt(held.x));
    held.vx = 0;
    held.vy = 0;
    this.setTarget(held.accessory ? this.snowballs.snowmanAt(held.x, held.y) : null);
  }

  // 장신구를 눈사람 가까이 가져가면 입은 모습을 미리 보여 준다.
  setTarget(snowman) {
    if (this.target) this.target.tryOn = null;
    this.target = snowman;
    if (snowman) snowman.tryOn = { accessory: this.held.accessory, neckTier: nearestNeck(snowman, this.held.y) };
  }

  release() {
    const { held, target } = this;
    if (!held) return;
    if (!held.accessory && !this.grab.moved) this.open(held);
    this.setTarget(null);
    this.held = null;
    if (!target || !this.snowballs.balls.includes(target)) return;
    this.takeItem(held);
    this.snowballs.dress(target, held.accessory, nearestNeck(target, held.y));
    this.burst(held.x, held.y, 10);
  }

  open(gift) {
    gift.isOpen = true;
    this.burst(gift.x, gift.y - GIFT.size / 2, 26);
    this.addItem(this.nextAccessory(), gift.x, gift.y - GIFT.size / 2);
  }

  burst(x, y, count) {
    for (let index = 0; index < count; index++) {
      this.confetti.push({
        x, y, vx: randomBetween(-130, 130), vy: randomBetween(-260, -60), size: randomBetween(2, 4.5), angle: randomBetween(0, 6), color: pick(GIFT.confettiColors), time: 0, life: randomBetween(0.7, 1.3),
      });
    }
  }

  update(dt, { wind }) {
    if (this.target && !this.snowballs.balls.includes(this.target)) this.setTarget(null);
    for (let index = this.gifts.length - 1; index >= 0; index--) {
      const gift = this.gifts[index];
      gift.time += dt;
      if (!gift.hasLanded) this.descend(gift, dt, wind);
      else if (gift !== this.held || !this.grab.moved) this.fall(gift, dt);
      if (gift.hasLanded) gift.folding = Math.min(1, gift.folding + dt / GIFT.foldSeconds);
      if (gift.isOpen) gift.openTime += dt;
      if (gift.openTime > GIFT.emptyBoxSeconds) this.gifts.splice(index, 1);
    }
    for (const item of this.items) {
      item.time += dt;
      if (item !== this.held) this.fall(item, dt);
    }
    this.updateConfetti(dt);
  }

  descend(gift, dt, wind) {
    gift.vy += (GIFT.descentSpeed - gift.vy) * Math.min(1, 2 * dt);
    gift.vx += (wind.speed * GIFT.windFactor - gift.vx) * Math.min(1, 0.8 * dt);
    gift.x = clamp(gift.x + gift.vx * dt, GIFT.size, this.width - GIFT.size);
    gift.y += gift.vy * dt;
    gift.swing = Math.sin(gift.time * 1.7) * GIFT.maxSwing;
    const ground = this.groundAt(gift.x);
    if (gift.y < ground) return;
    gift.y = ground;
    gift.hasLanded = true;
    gift.foldDirection = gift.vx < 0 ? -1 : 1;
    gift.vx = 0;
    gift.vy = 0;
    this.surfaces.snowfall.burst(gift.x, ground + GIFT.size / 2, 8, 50);
  }

  // 눈이 더 쌓이면 함께 올라가고, 발밑의 눈이 없어지면 떨어진다.
  fall(object, dt) {
    object.vy += GIFT.gravity * dt;
    object.x = clamp(object.x + object.vx * dt, GIFT.size / 2, this.width - GIFT.size / 2);
    object.y += object.vy * dt;
    const ground = this.groundAt(object.x);
    if (object.y < ground) return;
    object.y = ground;
    object.vy = object.vy > 120 ? -object.vy * 0.3 : 0;
    object.vx *= Math.exp(-9 * dt);
  }

  updateConfetti(dt) {
    for (let index = this.confetti.length - 1; index >= 0; index--) {
      const piece = this.confetti[index];
      piece.time += dt;
      piece.vy += 420 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.angle += 7 * dt;
      if (piece.time >= piece.life) this.confetti.splice(index, 1);
    }
  }

  draw(context) {
    for (const gift of this.gifts) this.drawGift(context, gift);
    for (const item of this.items) {
      context.save();
      context.globalAlpha = item === this.held && this.target ? 0.25 : 1;
      context.translate(item.x, item.y);
      drawItem(context, item.accessory, GIFT.itemSize);
      context.restore();
    }
    for (const { x, y, size, angle, color, time, life } of this.confetti) {
      context.save();
      context.globalAlpha = 1 - (time / life) ** 2;
      context.translate(x, y);
      context.rotate(angle);
      context.fillStyle = color;
      context.fillRect(-size / 2, -size / 4, size, size / 2);
      context.restore();
    }
  }

  drawGift(context, gift) {
    const opening = Math.min(1, gift.openTime / GIFT.lidSeconds);
    const fadeStart = GIFT.emptyBoxSeconds - GIFT.fadeSeconds;
    context.save();
    context.globalAlpha = 1 - clamp((gift.openTime - fadeStart) / GIFT.fadeSeconds, 0, 1);
    context.translate(gift.x, gift.y);
    if (!gift.hasLanded) {
      // 낙하산 위쪽을 축으로 흔들린다.
      context.translate(0, -GIFT.swingPivot);
      context.rotate(gift.swing);
      context.translate(0, GIFT.swingPivot);
    } else if (!gift.isOpen && gift !== this.held) {
      // 열어 볼 수 있다는 것을 알리려고 가끔 들썩인다.
      const wiggle = gift.time % GIFT.wiggleInterval;
      if (wiggle < 0.5) context.rotate(Math.sin(wiggle * 38) * 0.09);
    }
    if (gift.folding < 1) drawParachute(context, gift);
    drawBox(context, { colors: gift.colors, opening });
    context.restore();
  }
}
