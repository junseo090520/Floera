import { CREW, TRUCK } from '../config.js';
import { createDirectionPicker, randomBetween } from '../random.js';
import { Cargo } from './cargo.js';
import { Crew } from './crew.js';
import { drawTruckBack, drawTruckFront } from './truckPainter.js';

const mix = (from, to, progress) => from + (to - from) * progress;
const smooth = (value) => value * value * (3 - 2 * value);

// 자루나 철 지난 눈사람 장식이 놓인 지 일정 시간이 지나면 오는 쓰레기차. 모인 곳마다 멈추면 사람이 내려 싣는다.
export class GarbageTruck {
  constructor(surfaces, foliages, sacks, gifts) {
    this.surfaces = surfaces;
    this.foliages = foliages;
    this.cargo = new Cargo(sacks, gifts);
    this.trip = null;
    this.waited = 0;
    this.pickDirection = createDirectionPicker();
    this.crew = new Crew(this.cargo, {
      groundAt: (x) => this.groundNear(x, CREW.sinkDepth),
      load: (load, x, y, size) => this.trip.loading.push({ load, time: 0, fromX: x, fromY: y, size }),
    });
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.trip = null;
    this.crew.clear();
  }

  get isEmpty() {
    return this.trip === null;
  }

  update(dt, { settings, snowing }) {
    this.cargo.isWinter = snowing;
    if (this.trip) {
      this.work(this.trip, dt);
      return;
    }
    // 가져갈 것이 하나라도 있는 동안에만 시간이 흐른다.
    this.waited = this.cargo.isEmpty ? 0 : this.waited + dt;
    if (this.waited < settings.truckInterval * 60) return;
    if (this.cargo.listReady().length > 0 && this.hasRoom()) this.arrive();
  }

  // 눈이나 잎이 너무 높이 쌓여 있으면 낮아질 때까지 기다린다.
  hasRoom() {
    for (let x = 0; x <= this.width; x += TRUCK.length / 2) {
      if (this.surfaces.groundAt(x) < TRUCK.minClearance) return false;
    }
    return true;
  }

  arrive() {
    const direction = this.pickDirection();
    const x = direction > 0 ? -TRUCK.length : this.width + TRUCK.length;
    this.waited = 0;
    this.trip = {
      x, direction, speed: TRUCK.maxSpeed, time: 0, wheelAngle: 0, press: 0, turn: null, turns: 0, stopX: null, isStopped: false, needsPress: false, loading: [], ...this.restingPose(x, direction),
    };
  }

  work(trip, dt) {
    trip.time += dt;
    if (trip.turn !== null) this.turnAround(trip, dt);
    else if (trip.isStopped) this.collect(trip, dt);
    else this.drive(trip, dt);
    const pose = this.restingPose(trip.x, trip.direction);
    const follow = 1 - Math.exp(-TRUCK.suspension * dt);
    trip.y += (pose.y - trip.y) * follow;
    trip.tilt += (pose.tilt - trip.tilt) * follow;
    const leaveX = trip.direction > 0 ? this.width + TRUCK.length : -TRUCK.length;
    if ((trip.x - leaveX) * trip.direction >= 0) this.trip = null;
  }

  // 짐이 투입구 바로 뒤에 오는 위치
  stopFor({ x }, direction) {
    return x + direction * (TRUCK.length / 2 + TRUCK.pickupGap);
  }

  // 앞쪽에 남은 자루 가운데 가까운 것부터 한 번에 나를 만큼 묶어, 그 끝에 멈출 자리를 정한다.
  // 묶음에 든 자루는 모두 멈춘 차의 뒤쪽에 놓인다. 남은 자루가 없으면 null을 반환한다.
  planStop({ x, direction }) {
    const ahead = this.cargo.listReady()
      .map((load) => this.stopFor(load, direction))
      .filter((stopX) => (stopX - x) * direction >= -TRUCK.stopTolerance)
      .sort((a, b) => (a - b) * direction);
    return ahead.findLast((stopX) => Math.abs(stopX - ahead[0]) <= TRUCK.collectSpan) ?? null;
  }

  // 멈출 자리에서 사람이 맡을 범위
  reachOf(stopX, direction) {
    const nearest = stopX - direction * (TRUCK.length / 2 + TRUCK.pickupGap);
    const ends = [nearest + direction * TRUCK.reachMargin, nearest - direction * (TRUCK.collectSpan + TRUCK.reachMargin)];
    return { minX: Math.min(...ends), maxX: Math.max(...ends) };
  }

  hasWorkAt(stopX, direction) {
    const { minX, maxX } = this.reachOf(stopX, direction);
    return this.cargo.listReady().some(({ x }) => x >= minX && x <= maxX);
  }

  drive(trip, dt) {
    // 가는 동안 자루가 치워졌으면 멈출 자리를 다시 정한다.
    if (trip.stopX === null || !this.hasWorkAt(trip.stopX, trip.direction)) trip.stopX = this.planStop(trip);
    // 앞에는 없고 지나온 쪽에 남아 있으면 멈춰서 차를 돌린다.
    if (trip.stopX === null && trip.turns < TRUCK.maxTurns && this.cargo.listReady().length > 0) {
      this.brakeToTurn(trip, dt);
      return;
    }
    const distance = trip.stopX === null ? Infinity : Math.max(0, (trip.stopX - trip.x) * trip.direction);
    if (distance <= TRUCK.stopTolerance) {
      trip.speed = 0;
      trip.isStopped = true;
      this.crew.send({
        doorX: trip.x + trip.direction * TRUCK.door.x,
        doorY: trip.y + TRUCK.door.y,
        hopperX: trip.x + trip.direction * TRUCK.tossX,
        direction: trip.direction,
        ...this.reachOf(trip.stopX, trip.direction),
      });
      return;
    }
    this.advance(trip, distance, dt);
  }

  // 멈출 자리에 가까워질수록 부드럽게 속도를 줄인다.
  advance(trip, distance, dt) {
    const limit = Math.min(TRUCK.maxSpeed, Math.sqrt(2 * TRUCK.braking * distance) + TRUCK.crawlSpeed);
    trip.speed = Math.min(limit, trip.speed + TRUCK.acceleration * dt);
    const moved = Math.min(trip.speed * dt, distance);
    trip.x += moved * trip.direction;
    trip.wheelAngle += moved / TRUCK.wheelRadius;
    this.kickLeaves(trip, dt);
  }

  brakeToTurn(trip, dt) {
    trip.speed = Math.max(0, trip.speed - TRUCK.braking * 2 * dt);
    trip.x += trip.speed * dt * trip.direction;
    trip.wheelAngle += (trip.speed * dt) / TRUCK.wheelRadius;
    if (trip.speed > 0) return;
    trip.turn = 0;
    trip.turns += 1;
  }

  // 제자리에서 돌아 반대쪽을 본다. 폭이 가장 좁아지는 가운데에서 방향이 바뀐다.
  turnAround(trip, dt) {
    const previous = trip.turn;
    trip.turn += dt / TRUCK.turnSeconds;
    if (previous < 0.5 && trip.turn >= 0.5) trip.direction = -trip.direction;
    if (trip.turn >= 1) trip.turn = null;
  }

  // 사람이 모두 돌아와 타고, 덮개가 자루를 눌러 담은 뒤에 출발한다.
  collect(trip, dt) {
    this.crew.update(dt);
    for (const loading of trip.loading) loading.time += dt;
    const waiting = trip.loading.filter(({ time }) => time < TRUCK.loadSeconds);
    if (waiting.length < trip.loading.length) trip.needsPress = true;
    trip.loading = waiting;
    if (trip.press > 0) {
      trip.press = Math.max(0, trip.press - dt / TRUCK.pressSeconds);
    } else if (trip.needsPress && waiting.length === 0) {
      trip.needsPress = false;
      trip.press = 1;
    } else if (this.crew.isEmpty && waiting.length === 0) {
      trip.isStopped = false;
      trip.stopX = null;
    }
  }

  // 달리는 동안 뒷바퀴에서 쌓인 잎이 조금씩 튄다.
  kickLeaves({ x, direction, speed }, dt) {
    if (Math.random() > TRUCK.kickedPerSecond * (speed / TRUCK.maxSpeed) * dt) return;
    const wheelX = x + direction * TRUCK.wheels[0];
    if (wheelX < 0 || wheelX > this.width) return;
    const foliage = this.foliages.find(({ isActive, pile }) => isActive && pile.heightAt(wheelX) > 1);
    foliage?.toss({ x: wheelX, y: foliage.pile.topAt(wheelX) - 4, vx: -direction * randomBetween(30, 120), vy: -randomBetween(50, 150), area: 0 });
  }

  // 두 바퀴가 닿은 높이에 맞춰 놓인 위치와 기울기. 잎 더미에는 바퀴가 살짝 묻힌다.
  restingPose(x, direction) {
    const [rear, front] = TRUCK.wheels.map((offset) => this.groundNear(x + direction * offset, TRUCK.sinkDepth));
    return { y: (rear + front) / 2, tilt: Math.atan2((front - rear) * direction, Math.abs(TRUCK.wheels[1] - TRUCK.wheels[0])) };
  }

  groundNear(x, sinkDepth) {
    let ground = 0;
    for (const offset of [-1, 0, 1]) {
      const sampleX = Math.min(this.width, Math.max(0, x + offset * TRUCK.wheelRadius * 1.5));
      const top = this.surfaces.groundAt(sampleX);
      ground += (top + Math.min(sinkDepth, this.surfaces.floor.topAt(sampleX) - top)) / 3;
    }
    return ground;
  }

  draw(context) {
    const { trip } = this;
    context.save();
    this.place(context, trip);
    drawTruckBack(context);
    context.restore();
    for (const loading of trip.loading) this.drawLoading(context, trip, loading);
    context.save();
    this.place(context, trip);
    const aboard = ['helper', 'driver'].filter((role) => !this.crew.isOut(role));
    drawTruckFront(context, { ...trip, aboard });
    context.restore();
  }

  // 자루보다 앞에 보이도록 차와 따로 그린다.
  drawCrew(context) {
    this.crew.draw(context);
  }

  place(context, { x, y, tilt, direction, turn }) {
    const width = turn === null ? 1 : Math.max(TRUCK.minTurnWidth, Math.abs(Math.cos(smooth(Math.min(1, turn)) * Math.PI)));
    context.translate(x, y);
    context.rotate(tilt);
    context.scale(direction * width, 1);
  }

  // 던진 짐이 투입구 위로 날아가, 옆판 뒤로 떨어져 들어간다.
  drawLoading(context, { x, y, direction }, { load, time, fromX, fromY, size }) {
    const progress = time / TRUCK.loadSeconds;
    const lift = smooth(Math.min(1, progress / TRUCK.liftRatio));
    const drop = Math.max(0, (progress - TRUCK.liftRatio) / (1 - TRUCK.liftRatio)) ** 2;
    const hopperX = x + direction * TRUCK.hopper.x;
    const { lipScale, floorScale } = TRUCK.hopper;
    this.cargo.draw(context, load, {
      x: mix(fromX, hopperX, lift),
      y: mix(mix(fromY, y + TRUCK.hopper.lipY, lift), y + TRUCK.hopper.floorY, drop) - Math.sin(lift * Math.PI) * TRUCK.liftArc,
      scale: mix(mix(size, this.cargo.fit(load, lipScale), lift), this.cargo.fit(load, floorScale), drop),
    });
  }
}
