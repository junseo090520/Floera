import { getSlot } from './accessories/accessories.js';
import { BALL, FIRE, FLOOR, SNOWMAN, WINDOW } from './config.js';
import { clamp, randomBetween } from './random.js';
import {
  getStackResult, isAbove, isSnowman, resizeUpper, settle, shrinkTier, stack, tierRadius, tierY, topTier,
} from './snowman.js';
import { drawSnowman } from './snowmanPainter.js';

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
const massOf = (ball) => ball.upper.reduce((mass, { radius }) => mass + areaOf(radius), areaOf(ball.radius));

// 눈덩이의 생성(눈 모으기), 드래그, 구르기, 충돌과 눈사람 합치기를 처리한다.
export class Snowballs {
  constructor(snowfall, surfaces) {
    this.snowfall = snowfall;
    this.surfaces = surfaces;
    this.balls = [];
    this.held = null;
    // 눈사람이 부서지거나 장신구를 바꿔 입을 때 벗겨진 장신구를 받는 함수
    this.onUndress = () => {};
    this.gathering = false;
    // 불을 들고 있는 동안에는 눈을 잡을 수 없다.
    this.isFireOn = false;
    this.pointer = { x: 0, y: 0 };
    this.grabOffset = { x: 0, y: 0 };
    // 끌고 있는 눈덩이가 바닥에 닿아 있을 때의 바닥 높이. 떠 있으면 null이다.
    this.heldGround = null;
    this.texture = createTexture();
    this.shading = createShading();
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  ballAt(x, y) {
    return this.balls.findLast((ball) => {
      for (let tier = 0; tier <= topTier(ball); tier++) {
        if (Math.hypot(ball.x - x, tierY(ball, tier) - y) <= tierRadius(ball, tier)) return true;
      }
      return this.isOverHat(ball, x, y);
    }) ?? null;
  }

  isOverHat(ball, x, y) {
    if (!ball.wear.head) return false;
    const head = topTier(ball);
    const radius = tierRadius(ball, head);
    return Math.hypot(ball.x - x, tierY(ball, head) - radius * SNOWMAN.hatOffset - y) <= radius * SNOWMAN.hatRadius;
  }

  isSnowPile(x, y) {
    const { floor } = this.surfaces;
    const depth = y - floor.topAt(x);
    return floor.heightAt(x) >= FLOOR.minGrabHeight && depth >= -FLOOR.grabMargin && depth <= FLOOR.grabDepth;
  }

  // 이 지점에 창이나 아이콘 위에 쌓인 눈이 있으면 그 면을 반환한다. 눈 아래의 아이콘 그림은 포함하지 않는다.
  perchSnowAt(x, y) {
    return this.surfaces.perches.find((perch) => (
      perch.contains(x) && perch.heightAt(x) >= BALL.minPerchSnow && y <= perch.baseY && y >= perch.topAt(x) - BALL.perchGrabMargin
    )) ?? null;
  }

  // 바탕화면 대신 이 창이 클릭을 받아야 하는 지점인지 확인한다.
  // 눈덩이, 눈사람, 눈에 가려진 아이콘은 클릭되지 않게 막고, 보이는 아이콘은 클릭이 우선한다.
  capturesPointer(x, y) {
    if (this.ballAt(x, y) !== null || this.surfaces.isBuriedIcon(x, y)) return true;
    if (this.isFireOn) return false;
    if (this.perchSnowAt(x, y)) return true;
    if (this.surfaces.isOverIcon(x, y)) return false;
    return this.isSnowPile(x, y);
  }

  press(x, y) {
    if (this.isFireOn) return;
    this.pointer.x = x;
    this.pointer.y = y;
    this.held = this.ballAt(x, y);
    // 어느 부분을 잡아도 중심이 커서로 튀어 바닥에서 뜨지 않도록 잡은 위치를 유지한다.
    this.grabOffset.x = this.held ? this.held.x - x : 0;
    this.grabOffset.y = this.held ? this.held.y - y : 0;
    this.heldGround = this.held?.grounded && !this.held.perch ? this.groundFor(this.held) : null;
    if (this.held) Object.assign(this.held, { perch: null, fallsSoftly: false });
    const perch = this.held ? null : this.perchSnowAt(x, y);
    this.gathering = this.held === null && (perch !== null || this.isSnowPile(x, y));
    if (this.gathering) {
      this.held = { x, y, vx: 0, vy: 0, radius: 1, upper: [], wear: {}, angle: 0, grounded: false, perch };
      this.balls.push(this.held);
      if (this.balls.length > BALL.maxCount) this.crumble(this.balls.find((ball) => ball !== this.held && !isSnowman(ball)) ?? this.balls[0]);
    }
  }

  drag(x, y) {
    if (!this.held) return;
    const moved = Math.hypot(x - this.pointer.x, y - this.pointer.y);
    this.pointer.x = x;
    this.pointer.y = y;
    const { floor } = this.surfaces;
    // 다 자란 눈덩이는 더 굴려도 눈을 파내지 않는다.
    if (!this.gathering) return;
    this.held.perch = this.surfaces.perches.find((perch) => perch.contains(x) && Math.abs(y - perch.topAt(x)) <= BALL.gatherRadius) ?? null;
    const isNearFloor = y >= floor.topAt(x) - BALL.gatherRadius;
    if (this.held.radius >= BALL.maxRadius || (!this.held.perch && !isNearFloor)) return;
    const depth = Math.min(BALL.gatherRate, moved * 0.25);
    if (!this.held.perch) this.surfaces.disturbedFor = 0;
    this.grow(this.held, (this.held.perch ?? floor).remove(x, BALL.gatherRadius, depth));
  }

  release() {
    // 창이나 아이콘의 위쪽 테두리에 걸쳐 놓으면 그 위에 올라간다.
    if (this.held) {
      this.held.perch ??= this.surfaces.findPerch(this.held.x, this.held.y, this.held.y + this.held.radius);
      if (this.held.perch && Math.abs(this.held.vx) < BALL.gentleSpeed) this.held.vx = 0;
    }
    if (this.held && this.held.radius < BALL.minRadius) this.crumble(this.held);
    this.held = null;
    this.gathering = false;
  }

  grow(ball, area) {
    const radius = radiusOf(areaOf(ball.radius) + area);
    ball.radius = Math.min(BALL.maxRadius, radius);
    // 최대 크기를 넘은 눈은 버리지 않고 다시 흩어지게 한다.
    if (radius > BALL.maxRadius) {
      this.snowfall.burst(ball.x, ball.y, 1, 60, { mass: areaOf(radius) - areaOf(BALL.maxRadius) });
    }
  }

  // 눈사람을 꾸밀 수 있을 만큼 가까운 눈사람을 찾는다.
  snowmanAt(x, y) {
    return this.balls.findLast((ball) => {
      if (!isSnowman(ball)) return false;
      for (let tier = 0; tier <= topTier(ball); tier++) {
        const reach = tierRadius(ball, tier) * SNOWMAN.dressReach;
        if (Math.hypot(ball.x - x, tierY(ball, tier) - y) <= reach) return true;
      }
      return false;
    }) ?? null;
  }

  // 같은 자리에 이미 착용한 장신구가 있으면 벗겨서 내려놓는다. 목에 하는 장신구는 neckTier의 목에 두른다.
  dress(snowman, accessory, neckTier) {
    const slot = getSlot(accessory);
    if (slot === 'neck') {
      const sphere = snowman.upper[neckTier - 1];
      this.dropNeck(snowman, sphere);
      sphere.neck = accessory;
      return;
    }
    this.undress(snowman, slot);
    snowman.wear[slot] = accessory;
  }

  undress(ball, slot) {
    const accessory = ball.wear[slot];
    if (!accessory) return;
    delete ball.wear[slot];
    const head = topTier(ball);
    this.onUndress(accessory, ball.x, tierY(ball, head) - tierRadius(ball, head));
  }

  // 목에 두른 장신구를 떨어뜨린다. sphere는 이미 눈사람에서 빠진 눈덩이여도 된다.
  dropNeck(ball, sphere) {
    if (!sphere.neck) return;
    this.onUndress(sphere.neck, ball.x, ball.y + sphere.offsetY);
    sphere.neck = null;
  }

  undressAll(ball) {
    for (const sphere of ball.upper) this.dropNeck(ball, sphere);
    for (const slot of Object.keys(ball.wear)) this.undress(ball, slot);
  }

  remove(ball) {
    this.undressAll(ball);
    this.balls.splice(this.balls.indexOf(ball), 1);
  }

  crumble(ball) {
    this.remove(ball);
    if (ball === this.held) this.held = null;
    for (const { offsetY, radius } of ball.upper) {
      this.snowfall.burst(ball.x, ball.y + offsetY, Math.round(radius), 110, { vx: ball.vx * 0.25 });
    }
    const count = Math.min(70, Math.round(ball.radius * 2));
    const { floor } = this.surfaces;
    const isNearFloor = ball.y + ball.radius * 2 > floor.topAt(ball.x);
    // 높은 곳에서 부서지면 모두 눈송이가 되어 떨어진다.
    const scattered = { vx: ball.vx * 0.25, vy: -Math.abs(ball.vy) * 0.1, mass: (massOf(ball) * (isNearFloor ? 0.4 : 1)) / count };
    for (let index = 0; index < count; index++) {
      const angle = randomBetween(0, Math.PI * 2);
      const distance = Math.random() * ball.radius;
      this.snowfall.burst(ball.x + Math.cos(angle) * distance, ball.y + Math.sin(angle) * distance, 1, 110, scattered);
    }
    if (isNearFloor) floor.pour(ball.x, massOf(ball) * 0.6, ball.radius * BALL.pourSpread, BALL.pourSeconds);
  }

  update(dt, { settings, cursor, snowing }) {
    this.maxTiers = settings.maxSnowmanTiers;
    this.isFireOn = settings.fireEnabled;
    if (this.isFireOn && this.held) this.release();
    for (let index = this.balls.length - 1; index >= 0; index--) {
      const ball = this.balls[index];
      if (ball === this.held) this.followPointer(ball, dt);
      else this.moveFreely(ball, dt, cursor);
      if (isSnowman(ball)) settle(ball, dt);
      // 녹거나 부서져 눈덩이 하나만 남으면 장신구가 떨어진다.
      else this.undressAll(ball);
      if (this.isPressedToTop(ball)) {
        this.crumble(ball);
        continue;
      }
      if (!snowing && ball !== this.held) {
        const previousRadius = ball.radius;
        ball.radius -= BALL.meltPerSecond * dt;
        resizeUpper(ball, ball.radius / previousRadius);
        if (ball.radius < BALL.minRadius * 0.6) this.remove(ball);
      }
    }
    this.resolveCollisions();
  }

  // 눈이 높이 쌓여 바닥에 서 있는 눈사람의 머리가 화면 위쪽 끝에 닿았는지 확인한다.
  isPressedToTop(ball) {
    if (!isSnowman(ball) || ball === this.held || !ball.grounded || ball.perch) return false;
    const head = topTier(ball);
    return tierY(ball, head) - tierRadius(ball, head) <= 0;
  }

  followPointer(ball, dt) {
    const follow = 1 - Math.exp(-BALL.dragStiffness * dt);
    const previousX = ball.x;
    const previousY = ball.y;
    ball.x += (this.pointer.x + this.grabOffset.x - ball.x) * follow;
    ball.y += (this.pointer.y + this.grabOffset.y - ball.y) * follow;
    this.keepInside(ball);
    const limit = BALL.maxThrowSpeed;
    ball.vx = clamp((ball.x - previousX) / dt, -limit, limit);
    ball.vy = clamp((ball.y - previousY) / dt, -limit, limit);
    // 창이나 아이콘 위에서 굴리는 동안에는 그 위에 얹혀 있게 한다.
    const ground = this.gathering ? this.supportFor(ball) : this.groundFor(ball);
    if (!this.gathering) this.followGround(ball, ground);
    ball.grounded = ball.y >= ground;
    this.heldGround = ball.grounded ? ground : null;
    if (ball.grounded) {
      ball.y = ground;
      ball.vy = 0;
      this.roll(ball, ball.x - previousX);
    }
  }

  // 바닥에서 끄는 동안에는 눈의 높낮이를 따라 구르고, 충분히 들어 올렸을 때만 떨어진다.
  followGround(ball, ground) {
    if (this.heldGround === null) return;
    this.grabOffset.y += ground - this.heldGround;
    const lift = ground - (this.pointer.y + this.grabOffset.y);
    if (lift < Math.min(BALL.maxLift, ball.radius * BALL.liftRatio)) ball.y = ground;
  }

  moveFreely(ball, dt, cursor) {
    if (!isSnowman(ball) && cursor.present && cursor.speed > 0 && Math.hypot(cursor.x - ball.x, cursor.y - ball.y) < ball.radius + 6) {
      ball.vx += (cursor.vx * BALL.cursorPush - ball.vx) * Math.min(1, 6 * dt);
    }
    const previousY = ball.y;
    this.ridePerch(ball);
    const previousX = ball.x;
    ball.vy += BALL.gravity * dt;
    if (ball.fallsSoftly) ball.vy = Math.min(ball.vy, BALL.softFallSpeed);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    this.keepInside(ball);
    if (!ball.perch) ball.perch = this.surfaces.findPerch(ball.x, previousY + ball.radius - 1, ball.y + ball.radius);
    const ground = this.supportFor(ball);
    ball.grounded = ball.y >= ground;
    if (!ball.grounded) {
      ball.angle += ((ball.x - previousX) / ball.radius) * 0.5;
      return;
    }
    ball.y = ground;
    ball.fallsSoftly = false;
    if (ball.vy > BALL.breakSpeed) {
      this.crumble(ball);
      return;
    }
    if (ball.vy > 140) this.snowfall.burst(ball.x, ball.y + ball.radius * 0.8, 6, 70);
    ball.vy = ball.vy > 90 ? -ball.vy * BALL.bounce : 0;
    // 눈사람은 구르지 않고 미끄러지다 곧 멈춘다.
    if (!isSnowman(ball) && !ball.perch) ball.vx -= this.surfaces.floor.slopeAt(ball.x) * BALL.slopeForce * dt;
    const rollFriction = ball.perch ? BALL.perchFriction : BALL.rollFriction;
    ball.vx *= Math.exp(-(isSnowman(ball) ? SNOWMAN.slideFriction : rollFriction) * dt);
    if (Math.abs(ball.vx) < 3) ball.vx = 0;
    this.roll(ball, ball.x - previousX);
  }

  // 올라가 있는 창이 움직이면 함께 움직인다. 창이 없어지거나 가장자리를 벗어나면 떨어진다.
  ridePerch(ball) {
    const { perch } = ball;
    if (!perch) return;
    const isLost = !this.surfaces.perches.includes(perch) || Math.abs(perch.frameX) > WINDOW.slipDistance;
    if (!isLost) ball.x += perch.frameX;
    if (!isLost && perch.contains(ball.x)) return;
    ball.perch = null;
    ball.fallsSoftly = true;
  }

  // 공의 중심이 놓이는 높이. 바닥의 눈이 창이나 아이콘보다 높아지면 바닥으로 돌아온다.
  supportFor(ball) {
    const ground = this.groundFor(ball);
    if (!ball.perch) return ground;
    const onPerch = ball.perch.baseY - ball.perch.heightAt(ball.x) / 2 - ball.radius;
    if (onPerch < ground) return onPerch;
    ball.perch = null;
    return ground;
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
    if (isSnowman(ball)) return;
    ball.angle += distance / ball.radius;
    if (ball.radius >= BALL.maxRadius || Math.abs(distance) < 0.1) return;
    const isPushed = ball === this.held && !this.gathering;
    const rate = isPushed ? BALL.pushGatherRate : BALL.rollGatherRate;
    const depth = Math.min(1, Math.abs(distance) * 0.05) * rate;
    if (!ball.perch) this.surfaces.disturbedFor = 0;
    const surface = ball.perch ?? this.surfaces.floor;
    this.grow(ball, surface.remove(ball.x, ball.radius * 0.6, depth));
  }

  keepInside(ball) {
    const x = clamp(ball.x, ball.radius, this.width - ball.radius);
    if (x !== ball.x) ball.vx *= -BALL.bounce;
    ball.x = x;
  }

  resolveCollisions() {
    // 합쳐지면 목록에서 하나가 빠지므로 뒤에서부터 확인한다.
    for (let first = this.balls.length - 2; first >= 0; first--) {
      for (let second = this.balls.length - 1; second > first; second--) {
        const a = this.balls[first];
        const b = this.balls[second];
        const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
        if (!isAbove(upper, lower)) {
          this.collide(a, b);
        } else if (upper !== this.held && this.isTouching(upper, lower)) {
          const result = getStackResult(upper, lower, this.maxTiers);
          if (result === 'rollOff') {
            this.rollOff(upper, lower);
            continue;
          }
          if (result === 'combine') this.combine(upper, lower);
          else this.crush(upper, lower);
          break;
        }
      }
    }
  }

  isTouching(ball, target) {
    const top = topTier(target);
    return Math.hypot(target.x - ball.x, tierY(target, top) - ball.y) < ball.radius + tierRadius(target, top);
  }

  combine(upper, lower) {
    stack(upper, lower);
    // 올린 눈사람의 장신구를 그대로 이어 입고, 겹치는 자리의 장신구는 떨어진다.
    for (const accessory of Object.values(upper.wear)) this.dress(lower, accessory);
    this.balls.splice(this.balls.indexOf(upper), 1);
    if (lower === this.held) this.release();
    this.snowfall.burst(upper.x, upper.y + upper.radius, 10, 70);
  }

  // 불이 닿은 단을 녹이고, 녹은 면적을 반환한다.
  meltAround(x, y, dt) {
    const amount = FIRE.ballMeltSpeed * dt;
    let melted = 0;
    for (let index = this.balls.length - 1; index >= 0; index--) {
      const ball = this.balls[index];
      for (let tier = topTier(ball); tier >= 0; tier--) {
        const radius = tierRadius(ball, tier);
        if (Math.hypot(ball.x - x, tierY(ball, tier) - y) > radius + FIRE.radius * FIRE.flakeMeltRatio) continue;
        melted += 2 * Math.PI * radius * amount;
        const spheres = [...ball.upper];
        if (!shrinkTier(ball, tier, amount)) {
          this.remove(ball);
          break;
        }
        for (const sphere of spheres) if (!ball.upper.includes(sphere)) this.dropNeck(ball, sphere);
      }
    }
    return melted;
  }

  // 바로 아래 눈덩이가 무게를 이기지 못하고 부서진다. 눈사람은 꼭대기 단만 부서진다.
  crush(upper, lower) {
    upper.vy *= SNOWMAN.crushSlowdown;
    if (!isSnowman(lower)) {
      this.crumble(lower);
      return;
    }
    const top = lower.upper.pop();
    const { offsetY, radius } = top;
    this.dropNeck(lower, top);
    this.snowfall.burst(lower.x, lower.y + offsetY, Math.round(radius * 2), 110, { mass: areaOf(radius) });
  }

  // 위 눈덩이가 아래 눈덩이의 표면을 타고 치우친 쪽으로 굴러떨어진다.
  rollOff(upper, lower) {
    const top = topTier(lower);
    const lowerY = tierY(lower, top);
    const reach = upper.radius + tierRadius(lower, top);
    let direction = Math.sign(upper.x - lower.x) || (Math.random() < 0.5 ? -1 : 1);
    const landingX = lower.x + direction * reach;
    if (landingX < upper.radius || landingX > this.width - upper.radius) direction = -direction;
    if (upper.vx * direction < SNOWMAN.rollOffSpeed) upper.vx = direction * SNOWMAN.rollOffSpeed;

    const distance = Math.hypot(upper.x - lower.x, upper.y - lowerY) || 1;
    const normalX = (upper.x - lower.x) / distance;
    const normalY = (upper.y - lowerY) / distance;
    upper.x = lower.x + normalX * reach;
    upper.y = lowerY + normalY * reach;
    const approach = upper.vx * normalX + upper.vy * normalY;
    if (approach < 0) {
      upper.vx -= normalX * approach;
      upper.vy -= normalY * approach;
    }
  }

  // 눈사람은 모든 단이 각각 다른 눈덩이를 밀어낸다.
  collide(a, b) {
    for (let tierA = 0; tierA <= topTier(a); tierA++) {
      for (let tierB = 0; tierB <= topTier(b); tierB++) {
        this.separate(a, b, tierY(a, tierA), tierRadius(a, tierA), tierY(b, tierB), tierRadius(b, tierB));
      }
    }
  }

  separate(a, b, aY, aRadius, bY, bRadius) {
    const dx = b.x - a.x;
    const dy = bY - aY;
    const distance = Math.hypot(dx, dy) || 1;
    const overlap = aRadius + bRadius - distance;
    if (overlap <= 0 || this.gathering && (a === this.held || b === this.held)) return;
    const normalX = dx / distance;
    const normalY = dy / distance;
    // 잡고 있는 눈덩이는 밀리지 않는다.
    const massA = a === this.held ? Infinity : massOf(a);
    const massB = b === this.held ? Infinity : massOf(b);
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
    for (const ball of this.balls) {
      const drawSphere = (x, y, radius) => this.drawSphere(context, x, y, radius, ball.angle);
      if (isSnowman(ball)) drawSnowman(context, ball, drawSphere);
      else drawSphere(ball.x, ball.y, ball.radius);
    }
  }

  drawSphere(context, x, y, radius, angle) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.drawImage(this.texture, -radius, -radius, radius * 2, radius * 2);
    context.rotate(-angle);
    context.drawImage(this.shading, -radius, -radius, radius * 2, radius * 2);
    context.restore();
  }
}
