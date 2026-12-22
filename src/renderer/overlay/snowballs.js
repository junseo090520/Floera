import { BALL, FLOOR } from './config.js';
import { clamp, randomBetween } from './random.js';

const SPRITE_SIZE = 128;

// 회전할 때 구르는 것이 보이도록 표면에 옅은 얼룩을 넣는다.
function createTexture() {
  const texture = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = texture.getContext('2d');
  const center = SPRITE_SIZE / 2;
  context.beginPath();
  context.arc(center, center, center - 1, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = '#f8fbff';
  context.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  for (let index = 0; index < 46; index++) {
    const angle = randomBetween(0, Math.PI * 2);
    const distance = Math.sqrt(Math.random()) * center;
    context.fillStyle = index % 3 ? 'rgba(184, 204, 228, 0.28)' : 'rgba(255, 255, 255, 0.9)';
    context.beginPath();
    context.ellipse(center + Math.cos(angle) * distance, center + Math.sin(angle) * distance, randomBetween(3, 11), randomBetween(2, 7), angle, 0, Math.PI * 2);
    context.fill();
  }
  return texture;
}

// 빛의 방향이 고정되도록 음영은 회전시키지 않고 따로 겹쳐 그린다.
function createShading() {
  const shading = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = shading.getContext('2d');
  const center = SPRITE_SIZE / 2;
  const gradient = context.createRadialGradient(center * 0.7, center * 0.6, center * 0.1, center, center, center);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  gradient.addColorStop(0.55, 'rgba(200, 217, 238, 0.12)');
  gradient.addColorStop(1, 'rgba(112, 143, 184, 0.62)');
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(center, center, center - 1, 0, Math.PI * 2);
  context.fill();
  return shading;
}

const areaOf = (radius) => Math.PI * radius * radius;
const radiusOf = (area) => Math.sqrt(area / Math.PI);

// 눈덩이의 생성(눈 모으기), 드래그, 구르기, 충돌을 처리한다.
export class Snowballs {
  constructor(snowfall, surfaces) {
    this.snowfall = snowfall;
    this.surfaces = surfaces;
    this.balls = [];
    this.held = null;
    this.gathering = false;
    this.pointer = { x: 0, y: 0 };
    this.texture = createTexture();
    this.shading = createShading();
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  ballAt(x, y) {
    return this.balls.findLast((ball) => Math.hypot(ball.x - x, ball.y - y) <= ball.radius) ?? null;
  }

  isSnowPile(x, y) {
    const { floor } = this.surfaces;
    return floor.heightAt(x) >= FLOOR.minGrabHeight && y >= floor.topAt(x) - FLOOR.grabMargin;
  }

  // 아이콘 위에서는 항상 아이콘 클릭이 우선한다.
  canGrab(x, y) {
    if (this.surfaces.isOverIcon(x, y)) return false;
    return this.ballAt(x, y) !== null || this.isSnowPile(x, y);
  }

  press(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.held = this.ballAt(x, y);
    this.gathering = this.held === null && this.isSnowPile(x, y);
    if (this.gathering) {
      this.held = { x, y, vx: 0, vy: 0, radius: 1, angle: 0 };
      this.balls.push(this.held);
      if (this.balls.length > BALL.maxCount) this.crumble(this.balls[0]);
    }
  }

  drag(x, y) {
    if (!this.held) return;
    const moved = Math.hypot(x - this.pointer.x, y - this.pointer.y);
    this.pointer.x = x;
    this.pointer.y = y;
    const { floor } = this.surfaces;
    if (!this.gathering || y < floor.topAt(x) - BALL.gatherRadius) return;
    const depth = Math.min(BALL.gatherRate, moved * 0.25);
    this.grow(this.held, floor.remove(x, BALL.gatherRadius, depth));
  }

  release() {
    if (this.held && this.held.radius < BALL.minRadius) this.crumble(this.held);
    this.held = null;
    this.gathering = false;
  }

  grow(ball, area) {
    const radius = radiusOf(areaOf(ball.radius) + area);
    ball.radius = Math.min(BALL.maxRadius, radius);
    // 최대 크기를 넘은 눈은 버리지 않고 다시 흩어지게 한다.
    if (radius > BALL.maxRadius) this.snowfall.burst(ball.x, ball.y, 1, 60);
  }

  crumble(ball) {
    this.balls.splice(this.balls.indexOf(ball), 1);
    if (ball === this.held) this.held = null;
    const count = Math.min(70, Math.round(ball.radius * 2));
    for (let index = 0; index < count; index++) {
      const angle = randomBetween(0, Math.PI * 2);
      const distance = Math.random() * ball.radius;
      this.snowfall.burst(ball.x + Math.cos(angle) * distance, ball.y + Math.sin(angle) * distance, 1, 110, ball.vx * 0.25, -Math.abs(ball.vy) * 0.1);
    }
    const { floor } = this.surfaces;
    if (ball.y + ball.radius * 2 > floor.topAt(ball.x)) floor.deposit(ball.x, areaOf(ball.radius) * 0.6, ball.radius * 1.6);
  }

  update(dt, { cursor, raining }) {
    for (let index = this.balls.length - 1; index >= 0; index--) {
      const ball = this.balls[index];
      if (ball === this.held) this.followPointer(ball, dt);
      else this.moveFreely(ball, dt, cursor);
      if (raining && ball !== this.held) {
        ball.radius -= BALL.rainShrinkPerSecond * dt;
        if (ball.radius < BALL.minRadius * 0.6) this.balls.splice(index, 1);
      }
    }
    this.resolveCollisions();
  }

  followPointer(ball, dt) {
    const follow = 1 - Math.exp(-BALL.dragStiffness * dt);
    const previousX = ball.x;
    const previousY = ball.y;
    ball.x += (this.pointer.x - ball.x) * follow;
    ball.y += (this.pointer.y - ball.y) * follow;
    this.keepInside(ball);
    const limit = BALL.maxThrowSpeed;
    ball.vx = clamp((ball.x - previousX) / dt, -limit, limit);
    ball.vy = clamp((ball.y - previousY) / dt, -limit, limit);
    const ground = this.groundFor(ball);
    if (ball.y > ground) {
      ball.y = ground;
      this.roll(ball, ball.x - previousX);
    }
  }

  moveFreely(ball, dt, cursor) {
    if (cursor.present && cursor.speed > 0 && Math.hypot(cursor.x - ball.x, cursor.y - ball.y) < ball.radius + 6) {
      ball.vx += (cursor.vx * BALL.cursorPush - ball.vx) * Math.min(1, 6 * dt);
    }
    const previousX = ball.x;
    ball.vy += BALL.gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    this.keepInside(ball);
    const ground = this.groundFor(ball);
    if (ball.y < ground) {
      ball.angle += ((ball.x - previousX) / ball.radius) * 0.5;
      return;
    }
    ball.y = ground;
    if (ball.vy > BALL.breakSpeed) {
      this.crumble(ball);
      return;
    }
    if (ball.vy > 140) this.snowfall.burst(ball.x, ball.y + ball.radius * 0.8, 6, 70);
    ball.vy = ball.vy > 90 ? -ball.vy * BALL.bounce : 0;
    ball.vx -= this.surfaces.floor.slopeAt(ball.x) * BALL.slopeForce * dt;
    ball.vx *= Math.exp(-BALL.rollFriction * dt);
    if (Math.abs(ball.vx) < 3) ball.vx = 0;
    this.roll(ball, ball.x - previousX);
  }

  // 눈더미에 살짝 파묻힌 높이. 공의 폭 전체에서 평균을 내 작은 굴곡에 흔들리지 않게 한다.
  groundFor(ball) {
    const { floor } = this.surfaces;
    const offset = ball.radius * 0.6;
    const height = (floor.heightAt(ball.x - offset) + floor.heightAt(ball.x) + floor.heightAt(ball.x + offset)) / 3;
    const sink = Math.min(height, ball.radius * BALL.sinkRatio);
    return this.height - height - ball.radius + sink;
  }

  // 구른 거리만큼 회전하고, 지나간 자리의 눈을 붙여 커진다.
  roll(ball, distance) {
    ball.angle += distance / ball.radius;
    if (ball.radius >= BALL.maxRadius || Math.abs(distance) < 0.1) return;
    const depth = Math.min(1, Math.abs(distance) * 0.05) * BALL.rollGatherRate;
    this.grow(ball, this.surfaces.floor.remove(ball.x, ball.radius * 0.6, depth));
  }

  keepInside(ball) {
    const x = clamp(ball.x, ball.radius, this.width - ball.radius);
    if (x !== ball.x) ball.vx *= -BALL.bounce;
    ball.x = x;
  }

  resolveCollisions() {
    for (let first = 0; first < this.balls.length; first++) {
      for (let second = first + 1; second < this.balls.length; second++) {
        this.collide(this.balls[first], this.balls[second]);
      }
    }
  }

  collide(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy) || 1;
    const overlap = a.radius + b.radius - distance;
    if (overlap <= 0 || this.gathering && (a === this.held || b === this.held)) return;
    const normalX = dx / distance;
    const normalY = dy / distance;
    // 잡고 있는 눈덩이는 밀리지 않는다.
    const massA = a === this.held ? Infinity : areaOf(a.radius);
    const massB = b === this.held ? Infinity : areaOf(b.radius);
    const shareA = massA === Infinity ? 0 : massB === Infinity ? 1 : massB / (massA + massB);
    const shareB = 1 - shareA;
    a.x -= normalX * overlap * shareA;
    a.y -= normalY * overlap * shareA;
    b.x += normalX * overlap * shareB;
    b.y += normalY * overlap * shareB;
    this.keepInside(a);
    this.keepInside(b);
    const approach = (b.vx - a.vx) * normalX + (b.vy - a.vy) * normalY;
    if (approach >= 0) return;
    const impulse = -(1 + BALL.bounce) * approach;
    a.vx -= normalX * impulse * shareA;
    a.vy -= normalY * impulse * shareA;
    b.vx += normalX * impulse * shareB;
    b.vy += normalY * impulse * shareB;
  }

  draw(context) {
    for (const { x, y, radius, angle } of this.balls) {
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.drawImage(this.texture, -radius, -radius, radius * 2, radius * 2);
      context.rotate(-angle);
      context.drawImage(this.shading, -radius, -radius, radius * 2, radius * 2);
      context.restore();
    }
  }
}
