import { SANTA } from '../config.js';
import { randomBetween } from '../random.js';
import { drawSleigh } from './santaPainter.js';

// 가끔 썰매를 타고 하늘을 지나가며 선물을 하나 떨어뜨린다.
export class Santa {
  constructor(gifts) {
    this.gifts = gifts;
    this.flight = null;
    this.sparkles = [];
    this.waiting = randomBetween(SANTA.minFirstWait, SANTA.maxFirstWait);
    this.interval = null;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  // 간격을 바꾸면 이미 기다리던 시간에도 바로 반영한다.
  setInterval(minutes) {
    if (minutes === this.interval) return;
    if (this.interval !== null) this.waiting *= minutes / this.interval;
    this.interval = minutes;
  }

  update(dt, { settings, surfaces, snowing }) {
    this.setInterval(settings.santaInterval);
    this.updateSparkles(dt);
    if (this.flight) {
      this.fly(dt);
      return;
    }
    if (!snowing) return;
    this.waiting -= dt;
    if (this.waiting > 0) return;
    // 눈이 너무 높이 쌓였거나 선물이 많이 남아 있으면 다음 기회로 미룬다.
    const hasRoom = this.height - surfaces.floor.peak > SANTA.minClearance;
    if (hasRoom && this.gifts.canReceive) this.depart(surfaces);
    else this.waiting = SANTA.retryWait;
  }

  depart(surfaces) {
    const direction = Math.random() < 0.5 ? -1 : 1;
    const sky = this.height - surfaces.floor.peak;
    this.flight = {
      direction,
      x: direction > 0 ? -SANTA.length : this.width + SANTA.length,
      baseY: Math.max(SANTA.minAltitude, sky * randomBetween(0.14, 0.24)),
      y: 0,
      tilt: 0,
      time: randomBetween(0, 10),
      dropX: this.width * randomBetween(0.22, 0.78),
      hasDropped: false,
    };
    this.waiting = this.interval * 60 * randomBetween(1 - SANTA.waitVariation, 1 + SANTA.waitVariation);
  }

  fly(dt) {
    const { flight } = this;
    flight.time += dt;
    flight.x += flight.direction * SANTA.speed * dt;
    flight.y = flight.baseY + Math.sin(flight.time * 1.3) * SANTA.bob;
    flight.tilt = Math.cos(flight.time * 1.3) * SANTA.maxTilt;
    if (Math.random() < SANTA.sparklesPerSecond * dt) this.addSparkle(flight);
    if (!flight.hasDropped && (flight.x - flight.dropX) * flight.direction >= 0) {
      flight.hasDropped = true;
      this.gifts.drop(flight.x, flight.y + 10, flight.direction * SANTA.speed * 0.4);
    }
    const isGone = flight.direction > 0 ? flight.x > this.width + SANTA.length : flight.x < -SANTA.length;
    if (isGone) this.flight = null;
  }

  addSparkle({ x, y, direction }) {
    this.sparkles.push({
      x: x - direction * randomBetween(30, 46),
      y: y + randomBetween(-8, 16),
      vy: randomBetween(8, 26),
      size: randomBetween(1.2, 2.8),
      time: 0,
      life: randomBetween(0.6, 1.4),
    });
  }

  updateSparkles(dt) {
    for (let index = this.sparkles.length - 1; index >= 0; index--) {
      const sparkle = this.sparkles[index];
      sparkle.time += dt;
      sparkle.y += sparkle.vy * dt;
      if (sparkle.time >= sparkle.life) this.sparkles.splice(index, 1);
    }
  }

  draw(context) {
    context.fillStyle = SANTA.sparkleColor;
    for (const { x, y, size, time, life } of this.sparkles) {
      context.globalAlpha = 1 - time / life;
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (!this.flight) return;
    const { x, y, direction, tilt, time } = this.flight;
    context.save();
    context.translate(x, y);
    context.scale(direction * SANTA.scale, SANTA.scale);
    context.rotate(tilt);
    drawSleigh(context, time);
    context.restore();
  }
}
