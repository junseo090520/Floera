import { SURFACE } from './config.js';
import { clamp, randomBetween } from './random.js';

// 눈이 쌓이는 면. 화면 하단과 아이콘 윗면이 같은 높이맵 방식을 사용한다.
// baseY는 쌓이기 시작하는 바닥의 y좌표이고, heights는 각 열에 쌓인 눈의 두께이다.
export class SnowSurface {
  constructor({ x, baseY, width, rounded, settings }) {
    this.x = x;
    this.baseY = baseY;
    this.width = width;
    this.rounded = rounded;
    this.settings = settings;
    this.columnWidth = settings.columnWidth;
    this.heights = new Float32Array(Math.max(3, Math.ceil(width / settings.columnWidth) + 1));
    this.phases = [randomBetween(0, 6.28), randomBetween(0, 6.28), randomBetween(0, 6.28)];
    this.setMaxHeight(settings.maxHeight);
    this.peak = 0;
  }

  // 위치마다 쌓일 수 있는 두께를 다르게 해 평평하지 않은 눈더미를 만든다.
  setMaxHeight(maxHeight) {
    const { phases } = this;
    this.maxHeight = maxHeight;
    this.capacity = this.heights.map((_, index) => {
      if (this.rounded) {
        const offset = (index / (this.heights.length - 1)) * 2 - 1;
        return maxHeight * Math.sqrt(1 - offset * offset);
      }
      const x = index * this.columnWidth;
      const wave = Math.sin(x / 210 + phases[0]) * 0.5
        + Math.sin(x / 83 + phases[1]) * 0.3
        + Math.sin(x / 31 + phases[2]) * 0.2;
      return maxHeight - Math.min(maxHeight * 0.28, this.settings.maxUnevenness) * (1 - wave);
    });
  }

  indexAt(x) {
    return clamp(Math.round((x - this.x) / this.columnWidth), 0, this.heights.length - 1);
  }

  contains(x) {
    return x >= this.x && x <= this.x + this.width;
  }

  heightAt(x) {
    return this.heights[this.indexAt(x)];
  }

  topAt(x) {
    return this.baseY - this.heightAt(x);
  }

  slopeAt(x) {
    const index = this.indexAt(x);
    const left = this.heights[Math.max(0, index - 2)];
    const right = this.heights[Math.min(this.heights.length - 1, index + 2)];
    return (right - left) / (4 * this.columnWidth);
  }

  // 면적만큼의 눈을 완만한 봉우리 모양으로 쌓는다. 한계에 가까울수록 덜 쌓인다.
  deposit(x, area, radius = this.settings.depositRadius) {
    const center = this.indexAt(x);
    const reach = Math.max(1, Math.round(radius / this.columnWidth));
    const amount = area / (reach * this.columnWidth);
    for (let offset = -reach; offset <= reach; offset++) {
      const index = center + offset;
      if (index < 0 || index >= this.heights.length) continue;
      const weight = (1 + Math.cos((offset / reach) * Math.PI)) / 2;
      const capacity = this.capacity[index];
      if (this.heights[index] >= capacity) continue;
      const room = 1 - this.heights[index] / capacity;
      this.heights[index] = Math.min(capacity, this.heights[index] + amount * weight * room);
    }
  }

  isFullAt(x) {
    const index = this.indexAt(x);
    return this.heights[index] > this.capacity[index] * 0.85;
  }

  // 주변의 눈을 파내고, 파낸 면적을 반환한다.
  remove(x, radius, depth) {
    const reach = Math.max(1, Math.round(radius / this.columnWidth));
    const center = this.indexAt(x);
    let removed = 0;
    for (let index = Math.max(0, center - reach); index <= Math.min(this.heights.length - 1, center + reach); index++) {
      const weight = 1 - Math.abs(index - center) / (reach + 1);
      const taken = Math.min(this.heights[index], depth * weight);
      this.heights[index] -= taken;
      removed += taken * this.columnWidth;
    }
    return removed;
  }

  // 작은 굴곡은 천천히 다져지고, 경사가 너무 급하면 옆으로 흘러내린다.
  update(dt) {
    const { heights } = this;
    const maxStep = this.settings.maxSlope * this.columnWidth;
    const excessMelt = Math.min(1, SURFACE.excessMeltRate * dt);
    const rate = Math.min(0.5, SURFACE.relaxRate * dt);
    const smoothing = Math.min(0.25, SURFACE.smoothRate * dt);
    this.peak = 0;
    for (let index = 0; index < heights.length; index++) {
      if (index > 0) {
        const difference = heights[index] - heights[index - 1];
        const excess = Math.max(0, Math.abs(difference) - maxStep);
        const moved = difference * smoothing + Math.sign(difference) * excess * rate;
        heights[index] -= moved;
        heights[index - 1] += moved;
      }
      // 아이콘 위의 눈은 가장자리로 갈수록 얇아지는 둥근 모양을 유지한다.
      const overflow = heights[index] - this.capacity[index];
      if (overflow > 0) heights[index] -= this.rounded ? overflow : overflow * excessMelt;
      if (heights[index] > this.peak) this.peak = heights[index];
    }
  }

  // 불의 열이 닿는 만큼만 표면을 녹이고, 녹은 면적을 반환한다.
  meltAround(x, y, radius, speed, buriedRate, dt) {
    if (x < this.x - radius || x > this.x + this.width + radius || y > this.baseY + radius) return 0;
    let melted = 0;
    for (let index = this.indexAt(x - radius); index <= this.indexAt(x + radius); index++) {
      const distance = Math.abs(this.x + index * this.columnWidth - x);
      if (distance > radius || this.heights[index] === 0) continue;
      const reach = Math.sqrt(radius * radius - distance * distance);
      // 열이 닿는 가장 낮은 지점보다 위에 있는 눈의 두께
      const heated = this.heights[index] - Math.max(0, this.baseY - (y + reach));
      const top = this.baseY - this.heights[index];
      if (heated <= 0 || top > y + reach) continue;
      const buried = Math.max(0, y - top);
      const taken = Math.min(heated, (speed * (reach / radius) + buried * buriedRate) * dt);
      this.heights[index] -= taken;
      melted += taken * this.columnWidth;
    }
    return melted;
  }

  melt(amount) {
    for (let index = 0; index < this.heights.length; index++) {
      this.heights[index] = Math.max(0, this.heights[index] - amount);
    }
  }

  draw(context, fill) {
    if (this.peak < 0.4) return;
    const { heights, columnWidth, x, baseY } = this;
    // 눈이 얇은 아이콘에서는 양 끝을 살짝 내려 물체를 감싼 것처럼 보이게 한다.
    const sag = this.rounded ? Math.min(3, this.peak * 0.35) : 0;
    context.beginPath();
    context.moveTo(x, baseY + sag);
    context.lineTo(x, baseY - heights[0]);
    for (let index = 1; index < heights.length; index++) {
      const previousX = x + (index - 1) * columnWidth;
      const previousY = baseY - heights[index - 1];
      context.quadraticCurveTo(previousX, previousY, previousX + columnWidth / 2, (previousY + baseY - heights[index]) / 2);
    }
    const right = x + (heights.length - 1) * columnWidth;
    context.lineTo(right, baseY - heights[heights.length - 1]);
    context.lineTo(right, baseY + sag);
    if (this.rounded) context.quadraticCurveTo((x + right) / 2, baseY - sag * 0.6, x, baseY + sag);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }
}
