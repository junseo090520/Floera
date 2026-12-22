import { CAVITY } from './config.js';
import { randomBetween } from './random.js';
import { SnowSurface } from './snowSurface.js';

const overlaps = (a, b) => a.low < b.high && b.low < a.high;

// 화면 하단의 눈더미. 높이맵에 더해 열마다 눈 속의 빈 공간(cavity)을 가진다.
// low와 high는 바닥에서 잰 빈 공간의 아래쪽과 위쪽 높이이다.
export class SnowBank extends SnowSurface {
  constructor(options) {
    super({ ...options, rounded: false });
    const phase = randomBetween(0, 6.28);
    this.cavities = Array.from(this.heights, () => []);
    this.spans = new Uint16Array(this.heights.length);
    // 자리마다 무너지는 빠르기를 다르게 해 천장이 고르지 않게 부스러진다.
    this.looseness = this.heights.map((_, index) => (
      1 + Math.sin(index / 5 + phase) * 0.28 + Math.sin(index / 2.1 + phase * 2) * 0.17
    ));
    this.hasCavities = false;
    this.debris = [];
    this.puffs = [];
  }

  // 불 주변만 천천히 녹인다. 표면 가까이에서는 파이고, 눈 속에서는 빈 공간이 커진다.
  meltAround(x, y, radius, speed, dt) {
    const fireHeight = this.baseY - y;
    if (fireHeight < -radius) return 0;
    let melted = 0;
    for (let index = this.indexAt(x - radius); index <= this.indexAt(x + radius); index++) {
      const distance = Math.abs(this.x + index * this.columnWidth - x);
      if (distance > radius) continue;
      const reach = Math.sqrt(radius * radius - distance * distance);
      const low = Math.max(0, fireHeight - reach);
      const height = this.heights[index];
      if (height <= low) continue;
      const step = speed * (0.3 + (0.7 * reach) / radius) * dt;
      if (fireHeight >= height - CAVITY.surfaceMargin) {
        const taken = Math.min(step, height - low);
        this.heights[index] -= taken;
        melted += taken;
      } else {
        melted += this.growCavity(index, Math.max(0, fireHeight), low, fireHeight + reach, step);
      }
    }
    return melted * this.columnWidth;
  }

  growCavity(index, center, low, high, step) {
    const cavities = this.cavities[index];
    let melted = 0;
    let found = false;
    for (const cavity of cavities) {
      if (cavity.low > high || cavity.high < low) continue;
      found = true;
      cavity.heat = CAVITY.heatSeconds;
      const newLow = Math.min(cavity.low, Math.max(low, cavity.low - step));
      const newHigh = Math.max(cavity.high, Math.min(high, cavity.high + step));
      melted += cavity.low - newLow + newHigh - cavity.high;
      cavity.low = newLow;
      cavity.high = newHigh;
    }
    if (!found) {
      cavities.push({ low: Math.max(0, center - step), high: center + step, velocity: 0, falling: false, heat: CAVITY.heatSeconds });
      cavities.sort((a, b) => a.low - b.low);
      this.hasCavities = true;
      melted = step * 2;
    }
    return melted;
  }

  update(dt) {
    super.update(dt);
    if (this.hasCavities) {
      this.measureSpans();
      this.smoothCavities(dt);
      this.hasCavities = false;
      for (let index = 0; index < this.cavities.length; index++) {
        if (this.cavities[index].length === 0) continue;
        this.updateColumn(index, dt);
        if (this.cavities[index].length > 0) this.hasCavities = true;
      }
    }
    this.updateDebris(dt);
  }

  get isMoving() {
    return this.hasCavities || this.debris.length > 0;
  }

  // 빈 공간이 옆으로 몇 열이나 이어지는지 센다. 넓을수록 천장이 버티지 못한다.
  measureSpans() {
    let start = 0;
    for (let index = 0; index <= this.cavities.length; index++) {
      if (index < this.cavities.length && this.cavities[index].length > 0) continue;
      this.spans.fill(index - start, start, index);
      start = index + 1;
    }
  }

  findOverlap(index, cavity) {
    return this.cavities[index]?.find((other) => overlaps(cavity, other));
  }

  smoothCavities(dt) {
    const rate = Math.min(0.4, CAVITY.smoothRate * dt);
    for (let index = 1; index < this.cavities.length - 1; index++) {
      for (const cavity of this.cavities[index]) {
        const left = this.findOverlap(index - 1, cavity);
        const right = this.findOverlap(index + 1, cavity);
        if (!left || !right) continue;
        cavity.low += ((left.low + right.low) / 2 - cavity.low) * rate;
        cavity.high += ((left.high + right.high) / 2 - cavity.high) * rate;
      }
    }
  }

  updateColumn(index, dt) {
    const cavities = this.cavities[index];
    const isUnsupported = this.spans[index] * this.columnWidth > CAVITY.supportedSpan;
    for (let order = 0; order < cavities.length; order++) {
      const cavity = cavities[order];
      cavity.heat -= dt;
      const above = cavities[order + 1];
      if (above && above.low <= cavity.high) {
        cavity.high = Math.max(cavity.high, above.high);
        cavities.splice(order + 1, 1);
      }
      // 천장이 다 없어지면 표면이 빈 공간의 바닥까지 뚫린다.
      if (cavity.high >= this.heights[index] - 1) {
        this.heights[index] = Math.min(this.heights[index], cavity.low);
        cavities.length = order;
        return;
      }
      const roof = (cavities[order + 1]?.low ?? this.heights[index]) - cavity.high;
      if (cavity.falling || this.shouldCollapse(index, cavity, roof, isUnsupported)) {
        if (this.dropRoof(index, order, dt)) order -= 1;
      } else if (isUnsupported) {
        this.crumble(index, cavity, roof, dt);
      }
    }
  }

  shouldCollapse(index, cavity, roof, isUnsupported) {
    const thickness = cavity.high - cavity.low;
    if (thickness < CAVITY.minThickness) return cavity.heat <= 0;
    const isCold = cavity.heat < -CAVITY.settleDelay * this.looseness[index];
    if (isCold && (!isUnsupported || thickness < CAVITY.settleThickness)) return true;
    if (!isUnsupported) return false;
    const limit = CAVITY.roofThickness * this.looseness[index];
    if (roof < limit) return true;
    // 옆이 무너지면 얇은 천장은 함께 끌려 내려간다.
    const isPulled = this.findOverlap(index - 1, cavity)?.falling || this.findOverlap(index + 1, cavity)?.falling;
    return Boolean(isPulled) && roof < limit * CAVITY.pullRatio;
  }

  // 천장 전체가 중력으로 내려앉는다. 빈 공간이 다 메워졌으면 true를 반환한다.
  dropRoof(index, order, dt) {
    const cavities = this.cavities[index];
    const cavity = cavities[order];
    cavity.falling = true;
    cavity.velocity += CAVITY.gravity * dt;
    const thickness = Math.max(0, cavity.high - cavity.low);
    const distance = Math.min(thickness, cavity.velocity * dt);
    cavity.high -= distance;
    this.heights[index] -= distance;
    for (let upper = order + 1; upper < cavities.length; upper++) {
      cavities[upper].low -= distance;
      cavities[upper].high -= distance;
    }
    if (thickness - distance > 0.05) return false;
    if (cavity.velocity > CAVITY.puffSpeed && Math.random() < CAVITY.puffChance) {
      this.puffs.push({ x: this.x + index * this.columnWidth, y: this.baseY - this.heights[index] });
    }
    cavities.splice(order, 1);
    return true;
  }

  // 천장에서 떨어진 눈이 바닥에 쌓이면서 빈 공간이 점점 위로 올라간다.
  crumble(index, cavity, roof, dt) {
    const openness = Math.min(1, (cavity.high - cavity.low) / CAVITY.fullCrumbleThickness);
    const amount = Math.min(roof, CAVITY.crumbleSpeed * this.looseness[index] * openness * dt);
    cavity.low += amount;
    cavity.high += amount;
    if (this.debris.length < CAVITY.maxDebris && Math.random() < amount * CAVITY.debrisPerPixel) {
      this.debris.push({
        x: this.x + (index + randomBetween(-0.5, 0.5)) * this.columnWidth,
        height: cavity.high,
        velocity: 0,
        radius: randomBetween(CAVITY.minDebrisRadius, CAVITY.maxDebrisRadius),
      });
    }
  }

  updateDebris(dt) {
    for (let order = this.debris.length - 1; order >= 0; order--) {
      const chunk = this.debris[order];
      chunk.velocity += CAVITY.debrisGravity * dt;
      chunk.height -= chunk.velocity * dt;
      const inside = this.cavities[this.indexAt(chunk.x)].some(({ low, high }) => chunk.height > low && chunk.height <= high + 2);
      if (inside) continue;
      this.debris[order] = this.debris[this.debris.length - 1];
      this.debris.pop();
    }
  }
}
