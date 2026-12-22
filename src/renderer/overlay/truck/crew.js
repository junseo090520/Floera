import { CREW, SACK } from '../config.js';
import { drawSack } from '../foliage/sackPainter.js';
import { drawWorker } from './crewPainter.js';

const mix = (from, to, progress) => from + (to - from) * progress;
const smooth = (value) => value * value * (3 - 2 * value);

// 쓰레기차에서 내려 자루를 나르는 사람들. 한 사람은 다음 순서로 움직인다.
// exit(내리기) → walk(자루로) → lift(들기) → carry(투입구로) → toss(던져 넣기) → 다음 자루로 가거나 return(차로) → board(타기)
export class Crew {
  // groundAt(x)은 발이 닿는 높이, load(자루, x, y, 크기)는 자루를 투입구에 넣는 함수이다.
  constructor(sacks, { groundAt, load }) {
    this.sacks = sacks;
    this.groundAt = groundAt;
    this.load = load;
    this.workers = [];
  }

  get isEmpty() {
    return this.workers.length === 0;
  }

  // 밖에 나와 있는 사람인지. 차 안에 그릴 사람을 정하는 데 쓴다.
  isOut(role) {
    return this.workers.some((worker) => worker.role === role && worker.state !== 'waiting');
  }

  clear() {
    this.workers.length = 0;
  }

  // 자루가 하나면 조수만, 여럿이면 운전사도 내린다.
  // place는 차가 멈춘 자리로, 문(doorX, doorY)과 투입구 앞(hopperX), 차의 방향, 맡을 범위(minX, maxX)를 담는다.
  send(place) {
    this.place = place;
    const roles = this.listReachable().length >= CREW.sacksForTwo ? ['helper', 'driver'] : ['helper'];
    this.workers = roles.map((role, index) => ({
      role, index, state: 'waiting', time: -index * CREW.exitDelay, x: place.doorX, y: place.doorY, facing: -place.direction, step: 0, target: null, carried: null,
    }));
  }

  listReachable() {
    const { minX, maxX } = this.place;
    return this.sacks.listReady().filter(({ x }) => x >= minX && x <= maxX);
  }

  // 다른 사람이 맡지 않은 자루 가운데 가장 가까운 것
  chooseTarget(worker) {
    const isFree = (sack) => !this.workers.some((other) => other !== worker && other.target === sack);
    const distanceTo = ({ x }) => Math.abs(x - worker.x);
    return this.listReachable().filter(isFree).sort((a, b) => distanceTo(a) - distanceTo(b))[0] ?? null;
  }

  update(dt) {
    for (const worker of this.workers) {
      worker.time += dt;
      this[worker.state](worker, dt);
    }
    this.workers = this.workers.filter(({ state }) => state !== 'done');
  }

  enter(worker, state) {
    worker.state = state;
    worker.time = 0;
  }

  findWork(worker) {
    worker.target = this.chooseTarget(worker);
    this.enter(worker, worker.target ? 'walk' : 'return');
  }

  // x까지 걸어가고, 도착했으면 true를 반환한다.
  walkTo(worker, x, speed, dt) {
    const distance = x - worker.x;
    const moved = Math.min(Math.abs(distance), speed * dt);
    if (moved > 0.01) worker.facing = Math.sign(distance);
    worker.x += Math.sign(distance) * moved;
    worker.step += moved / CREW.stride;
    const follow = 1 - Math.exp(-CREW.footing * dt);
    worker.y += (this.groundAt(worker.x) - worker.y) * follow;
    return Math.abs(x - worker.x) < 0.5;
  }

  waiting(worker) {
    if (worker.time >= 0) this.enter(worker, 'exit');
  }

  exit(worker) {
    const progress = Math.min(1, worker.time / CREW.exitSeconds);
    worker.y = mix(this.place.doorY, this.groundAt(worker.x), progress ** 2) - Math.sin(progress * Math.PI) * CREW.hopHeight;
    if (progress === 1) this.findWork(worker);
  }

  walk(worker, dt) {
    // 가는 도중에 자루를 누가 잡거나 쏟으면 다른 자루를 찾는다.
    if (!this.listReachable().includes(worker.target)) {
      this.findWork(worker);
      return;
    }
    const side = Math.sign(worker.target.x - worker.x) || 1;
    const reach = (SACK.width / 2) * this.sacks.sizeOf(worker.target) * CREW.gripDistance;
    if (!this.walkTo(worker, worker.target.x - side * reach, CREW.walkSpeed, dt)) return;
    worker.facing = side;
    const { target } = worker;
    this.sacks.take(target);
    worker.carried = { sack: target, fromX: target.x, fromY: target.y, size: this.sacks.sizeOf(target) };
    this.enter(worker, 'lift');
  }

  lift(worker) {
    if (worker.time < CREW.liftSeconds) return;
    worker.target = null;
    this.enter(worker, 'carry');
  }

  carry(worker, dt) {
    const { hopperX, direction } = this.place;
    if (!this.walkTo(worker, hopperX - direction * worker.index * CREW.spacing, CREW.carrySpeed, dt)) return;
    worker.facing = direction;
    // 앞사람이 넣는 동안에는 기다린다.
    if (this.workers.some(({ state }) => state === 'toss')) return;
    this.enter(worker, 'toss');
  }

  toss(worker) {
    if (worker.carried && worker.time >= CREW.tossSeconds * CREW.releaseAt) {
      const { sack } = worker.carried;
      const { x, y } = this.carriedPose(worker);
      this.load(sack, x, y, CREW.carryScale);
      worker.carried = null;
    }
    if (worker.time >= CREW.tossSeconds) this.findWork(worker);
  }

  return(worker, dt) {
    if (this.walkTo(worker, this.place.doorX, CREW.walkSpeed, dt)) this.enter(worker, 'board');
  }

  board(worker) {
    const progress = Math.min(1, worker.time / CREW.exitSeconds);
    worker.facing = this.place.direction;
    worker.y = mix(this.groundAt(worker.x), this.place.doorY, smooth(progress)) - Math.sin(progress * Math.PI) * CREW.hopHeight;
    if (progress === 1) worker.state = 'done';
  }

  // 들어 올리는 동안 땅에서 품으로 옮겨 오고, 넣을 때는 앞으로 치켜든다.
  carriedPose({ state, time, x, y, facing, step, carried }) {
    const raised = state === 'toss' ? smooth(Math.min(1, time / (CREW.tossSeconds * CREW.releaseAt))) : 0;
    const heldX = x + facing * (CREW.hold.x + raised * CREW.raise.x);
    const heldY = y + CREW.hold.y - raised * CREW.raise.y - Math.abs(Math.sin(step)) * 1.5;
    if (state !== 'lift') return { x: heldX, y: heldY, scale: CREW.carryScale };
    const progress = smooth(Math.max(0, (time / CREW.liftSeconds - CREW.gripAt) / (1 - CREW.gripAt)));
    return { x: mix(carried.fromX, heldX, progress), y: mix(carried.fromY, heldY, progress), scale: mix(carried.size, CREW.carryScale, progress) };
  }

  draw(context) {
    for (const worker of this.workers) {
      if (worker.state === 'waiting') continue;
      const { state, time, carried } = worker;
      const boarding = state === 'board' ? 1 - time / CREW.exitSeconds : 1;
      const leaving = state === 'exit' ? time / CREW.exitSeconds : 1;
      const pose = {
        ...worker,
        isWalking: state === 'walk' || state === 'carry' || state === 'return',
        bow: state === 'lift' ? Math.sin(Math.min(1, time / CREW.liftSeconds) * Math.PI) : 0,
        raised: state === 'toss' ? Math.sin(Math.min(1, time / CREW.tossSeconds) * Math.PI) : 0,
        isHolding: carried !== null,
        // 큰 자루를 집어 드는 동안에는 사람이 자루에 가려지지 않게 한다.
        isInFront: state === 'lift' && time < CREW.liftSeconds * CREW.embraceAt,
        opacity: Math.min(1, Math.min(boarding, leaving) * 5),
      };
      drawWorker(context, pose, () => this.drawCarried(context, worker));
    }
  }

  drawCarried(context, worker) {
    if (!worker.carried) return;
    const { x, y, scale } = this.carriedPose(worker);
    drawSack(context, { ...worker.carried.sack, x, y, time: SACK.appearSeconds }, scale, () => {});
  }
}
