import { CAVITY } from './config.js';
import { randomBetween } from './random.js';
import { SnowSurface } from './snowSurface.js';

const smooth = (value) => value * value * (3 - 2 * value);
const overlaps = (a, b) => a.low < b.high && b.low < a.high;

// 화면 하단의 눈더미. 높이맵에 더해 열마다 눈 속의 빈 공간(cavity)을 가진다.
// low와 high는 바닥에서 잰 빈 공간의 아래쪽과 위쪽 높이이다.
export class SnowBank extends SnowSurface {
  constructor(options) {
    super({ ...options, rounded: false });
    const phase = randomBetween(0, 6.28);
    this.cavities = Array.from(this.heights, () => []);
    this.weakness = new Float32Array(this.heights.length);
    // 자리마다 무너지기 시작하는 때를 다르게 해 한꺼번에 똑같이 떨어지지 않게 한다.
    this.looseness = this.heights.map((_, index) => (
      1 + Math.sin(index / 5 + phase) * 0.28 + Math.sin(index / 2.1 + phase * 2) * 0.17
    ));
    this.hasCavities = false;
    this.debris = [];
    this.puffs = [];
    this.pours = [];
  }

  // 한꺼번에 쏟아진 눈을 seconds 동안 나눠, 천천히 시작해 천천히 멈추게 쌓는다.
  pour(x, area, radius, seconds) {
    this.pours.push({ x, area, radius, seconds, time: 0, poured: 0 });
  }

  updatePours(dt) {
    for (const pour of this.pours) {
      pour.time += dt;
      const poured = smooth(Math.min(1, pour.time / pour.seconds));
      this.deposit(pour.x, pour.area * (poured - pour.poured), pour.radius);
      pour.poured = poured;
    }
    this.pours = this.pours.filter(({ poured }) => poured < 1);
  }

  // 불 주변을 원 모양으로 파낸다. 표면에 닿으면 움푹 파이고, 눈 속에서는 둥근 빈 공간이 된다.
  carve(x, y, radius) {
    const fireHeight = this.baseY - y;
    let melted = 0;
    for (let index = this.indexAt(x - radius); index <= this.indexAt(x + radius); index++) {
      const distance = Math.abs(this.x + index * this.columnWidth - x);
      if (distance >= radius) continue;
      const reach = Math.sqrt(radius * radius - distance * distance);
      const low = Math.max(0, fireHeight - reach);
      const high = fireHeight + reach;
      const height = this.heights[index];
      if (height <= low || high <= 0) continue;
      if (high >= height) {
        melted += height - low;
        this.heights[index] = low;
      } else {
        melted += this.hollow(index, low, high);
      }
    }
    return melted * this.columnWidth;
  }

  // 한 열에 빈 공간을 만들고, 겹치는 빈 공간과는 하나로 합친다.
  hollow(index, low, high) {
    const merged = { low, high, velocity: 0, heat: CAVITY.heatSeconds };
    let alreadyEmpty = 0;
    this.cavities[index] = this.cavities[index].filter((cavity) => {
      if (cavity.low > high || cavity.high < low) return true;
      alreadyEmpty += cavity.high - cavity.low;
      merged.low = Math.min(merged.low, cavity.low);
      merged.high = Math.max(merged.high, cavity.high);
      merged.velocity = Math.max(merged.velocity, cavity.velocity);
      return false;
    });
    this.cavities[index].push(merged);
    this.cavities[index].sort((a, b) => a.low - b.low);
    this.hasCavities = true;
    return merged.high - merged.low - alreadyEmpty;
  }

  isHollowAt(x, y) {
    const height = this.baseY - y;
    return this.cavities[this.indexAt(x)].some(({ low, high }) => height >= low && height <= high);
  }

  update(dt) {
    this.updatePours(dt);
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

  // 빈 공간이 옆으로 이어진 구간에서 각 열의 위치를 구한다. 가운데일수록 천장이 잘 처진다. (0~1)
  measureSpans() {
    let start = 0;
    for (let index = 0; index <= this.cavities.length; index++) {
      if (index < this.cavities.length && this.cavities[index].length > 0) continue;
      const length = index - start;
      const isSupported = length * this.columnWidth <= CAVITY.supportedSpan;
      for (let inside = start; inside < index; inside++) {
        this.weakness[inside] = isSupported ? 0 : Math.sin(((inside - start + 0.5) / length) * Math.PI);
      }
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
      const distance = this.shouldCollapse(index, cavity, roof)
        ? this.accelerate(cavity, dt)
        : this.sag(index, cavity, dt);
      if (this.lowerRoof(index, order, distance)) order -= 1;
    }
  }

  // 불이 떠났거나 천장이 얇아지면 위의 눈이 통째로 무너진다.
  shouldCollapse(index, cavity, roof) {
    if (cavity.velocity > 0 || cavity.heat < -CAVITY.collapseDelay * this.looseness[index]) return true;
    return this.weakness[index] > 0 && roof < CAVITY.roofThickness * this.looseness[index];
  }

  accelerate(cavity, dt) {
    cavity.velocity += CAVITY.gravity * dt;
    return cavity.velocity * dt;
  }

  // 불이 녹이는 동안에는 위의 눈이 빈 공간으로 천천히 꺼지면서 부스러기를 떨어뜨린다.
  sag(index, cavity, dt) {
    const openness = Math.min(1, (cavity.high - cavity.low) / CAVITY.fullSagThickness);
    const distance = CAVITY.sagSpeed * this.weakness[index] * openness * dt;
    if (this.debris.length < CAVITY.maxDebris && Math.random() < distance * CAVITY.debrisPerPixel) {
      this.debris.push({
        x: this.x + (index + randomBetween(-0.5, 0.5)) * this.columnWidth,
        height: cavity.high,
        velocity: randomBetween(0, 40),
        radius: randomBetween(CAVITY.minDebrisRadius, CAVITY.maxDebrisRadius),
      });
    }
    return distance;
  }

  // 바닥은 그대로 두고 천장과 그 위의 눈을 내린다. 빈 공간이 다 메워졌으면 true를 반환한다.
  lowerRoof(index, order, requested) {
    const cavities = this.cavities[index];
    const cavity = cavities[order];
    const thickness = Math.max(0, cavity.high - cavity.low);
    const isClosing = requested > 0 && thickness - requested < CAVITY.minThickness && cavity.heat <= 0;
    const distance = isClosing ? thickness : Math.min(thickness, requested);
    cavity.high -= distance;
    this.heights[index] -= distance;
    for (let upper = order + 1; upper < cavities.length; upper++) {
      cavities[upper].low -= distance;
      cavities[upper].high -= distance;
    }
    if (cavity.high - cavity.low > 0.05) return false;
    if (cavity.velocity > CAVITY.puffSpeed && Math.random() < CAVITY.puffChance) {
      this.puffs.push({ x: this.x + index * this.columnWidth, y: this.baseY - this.heights[index] });
    }
    cavities.splice(order, 1);
    return true;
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
