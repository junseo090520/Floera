import { SACK, TRUCK } from '../config.js';
import { drawSack } from '../foliage/sackPainter.js';
import { randomBetween } from '../random.js';
import { drawTruckBack, drawTruckFront } from './truckPainter.js';

const mix = (from, to, progress) => from + (to - from) * progress;
const smooth = (value) => value * value * (3 - 2 * value);

// 자루가 놓인 지 일정 시간이 지나면 와서, 자루 앞마다 멈춰 하나씩 싣고 떠나는 쓰레기차
export class GarbageTruck {
  constructor(surfaces, foliages, sacks) {
    this.surfaces = surfaces;
    this.foliages = foliages;
    this.sacks = sacks;
    this.trip = null;
    this.waited = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.trip = null;
  }

  get isEmpty() {
    return this.trip === null;
  }

  update(dt, { settings }) {
    if (this.trip) {
      this.work(this.trip, dt);
      return;
    }
    // 자루가 하나라도 있는 동안에만 시간이 흐른다.
    this.waited = this.sacks.isEmpty ? 0 : this.waited + dt;
    if (this.waited < settings.truckInterval * 60) return;
    if (this.sacks.listReady().length > 0 && this.hasRoom()) this.arrive();
  }

  // 눈이나 잎이 너무 높이 쌓여 있으면 낮아질 때까지 기다린다.
  hasRoom() {
    for (let x = 0; x <= this.width; x += TRUCK.length / 2) {
      if (this.surfaces.groundAt(x) < TRUCK.minClearance) return false;
    }
    return true;
  }

  arrive() {
    const direction = Math.random() < 0.5 ? -1 : 1;
    const x = direction > 0 ? -TRUCK.length : this.width + TRUCK.length;
    this.waited = 0;
    this.trip = {
      x, direction, speed: TRUCK.maxSpeed, time: 0, wheelAngle: 0, press: 0, loading: null, ...this.restingPose(x, direction),
    };
  }

  work(trip, dt) {
    trip.time += dt;
    if (trip.loading) {
      this.load(trip, dt);
    } else if (trip.press > 0) {
      trip.press = Math.max(0, trip.press - dt / TRUCK.pressSeconds);
    } else {
      this.drive(trip, dt);
    }
    const pose = this.restingPose(trip.x, trip.direction);
    const follow = 1 - Math.exp(-TRUCK.suspension * dt);
    trip.y += (pose.y - trip.y) * follow;
    trip.tilt += (pose.tilt - trip.tilt) * follow;
    const leaveX = trip.direction > 0 ? this.width + TRUCK.length : -TRUCK.length;
    if ((trip.x - leaveX) * trip.direction >= 0) this.trip = null;
  }

  // 자루가 투입구 바로 뒤에 오는 위치
  stopFor(sack, direction) {
    return sack.x + direction * (TRUCK.length / 2 + TRUCK.pickupGap);
  }

  // 앞쪽에 남은 자루 가운데 가장 가까운 것. 가는 도중에 새로 생기거나 옮긴 자루도 반영한다.
  findNext({ x, direction }) {
    let nearest = null;
    let shortest = Infinity;
    for (const sack of this.sacks.listReady()) {
      const distance = (this.stopFor(sack, direction) - x) * direction;
      if (distance < -TRUCK.stopTolerance || distance >= shortest) continue;
      nearest = sack;
      shortest = distance;
    }
    return { sack: nearest, distance: Math.max(0, shortest) };
  }

  drive(trip, dt) {
    const { sack, distance } = this.findNext(trip);
    if (sack && distance <= TRUCK.stopTolerance) {
      trip.speed = 0;
      this.sacks.take(sack);
      trip.loading = { sack, time: 0, fromX: sack.x, fromY: sack.y, size: this.sacks.sizeOf(sack) };
      return;
    }
    // 멈출 자리에 가까워질수록 부드럽게 속도를 줄인다.
    const limit = Math.min(TRUCK.maxSpeed, Math.sqrt(2 * TRUCK.braking * distance) + TRUCK.crawlSpeed);
    trip.speed = Math.min(limit, trip.speed + TRUCK.acceleration * dt);
    const moved = Math.min(trip.speed * dt, distance);
    trip.x += moved * trip.direction;
    trip.wheelAngle += moved / TRUCK.wheelRadius;
    this.kickLeaves(trip, dt);
  }

  // 달리는 동안 뒷바퀴에서 쌓인 잎이 조금씩 튄다.
  kickLeaves({ x, direction, speed }, dt) {
    if (Math.random() > TRUCK.kickedPerSecond * (speed / TRUCK.maxSpeed) * dt) return;
    const wheelX = x + direction * TRUCK.wheels[0];
    if (wheelX < 0 || wheelX > this.width) return;
    const foliage = this.foliages.find(({ isActive, pile }) => isActive && pile.heightAt(wheelX) > 1);
    foliage?.toss({ x: wheelX, y: foliage.pile.topAt(wheelX) - 4, vx: -direction * randomBetween(30, 120), vy: -randomBetween(50, 150), area: 0 });
  }

  load(trip, dt) {
    trip.loading.time += dt;
    if (trip.loading.time < TRUCK.loadSeconds) return;
    trip.loading = null;
    trip.press = 1;
  }

  // 두 바퀴가 닿은 높이에 맞춰 놓인 위치와 기울기. 잎 더미에는 바퀴가 살짝 묻힌다.
  restingPose(x, direction) {
    const [rear, front] = TRUCK.wheels.map((offset) => this.groundNear(x + direction * offset));
    return { y: (rear + front) / 2, tilt: Math.atan2((front - rear) * direction, Math.abs(TRUCK.wheels[1] - TRUCK.wheels[0])) };
  }

  groundNear(x) {
    let ground = 0;
    for (const offset of [-1, 0, 1]) {
      const sampleX = Math.min(this.width, Math.max(0, x + offset * TRUCK.wheelRadius * 1.5));
      const top = this.surfaces.groundAt(sampleX);
      ground += (top + Math.min(TRUCK.sinkDepth, this.surfaces.floor.topAt(sampleX) - top)) / 3;
    }
    return ground;
  }

  draw(context) {
    const { trip } = this;
    context.save();
    this.place(context, trip);
    drawTruckBack(context);
    context.restore();
    if (trip.loading) this.drawLoading(context, trip);
    context.save();
    this.place(context, trip);
    drawTruckFront(context, trip);
    context.restore();
  }

  place(context, { x, y, tilt, direction }) {
    context.translate(x, y);
    context.rotate(tilt);
    context.scale(direction, 1);
  }

  // 자루가 들려 올라가 투입구 위에 놓였다가, 옆판 뒤로 떨어져 들어간다.
  drawLoading(context, { x, y, direction, loading }) {
    const { sack, time, fromX, fromY, size } = loading;
    const progress = time / TRUCK.loadSeconds;
    const lift = smooth(Math.min(1, progress / TRUCK.liftRatio));
    const drop = Math.max(0, (progress - TRUCK.liftRatio) / (1 - TRUCK.liftRatio)) ** 2;
    const hopperX = x + direction * TRUCK.hopper.x;
    const pose = {
      ...sack,
      x: mix(fromX, hopperX, lift),
      y: mix(mix(fromY, y + TRUCK.hopper.lipY, lift), y + TRUCK.hopper.floorY, drop) - Math.sin(lift * Math.PI) * TRUCK.liftArc,
      time: SACK.appearSeconds,
    };
    const scale = mix(mix(size, TRUCK.hopper.lipScale, lift), TRUCK.hopper.floorScale, drop);
    drawSack(context, pose, scale, () => {});
  }
}
