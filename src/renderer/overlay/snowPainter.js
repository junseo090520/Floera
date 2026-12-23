import { FLOOR, PAINT, WINDOW } from './config.js';
import { randomBetween } from './random.js';

const TEXTURE_SIZE = 256;
const FLUFF_SIZE = 32;
const EDGE_MARGIN = 12;

function fillEllipse(context, x, y, radiusX, radiusY, angle) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

// 이어 붙여도 경계가 보이지 않는 옅은 눈 결과 반짝임
function createTexture() {
  const texture = new OffscreenCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  const context = texture.getContext('2d');
  context.filter = 'blur(9px)';
  for (let count = 0; count < 60; count++) {
    const x = Math.random() * TEXTURE_SIZE;
    const y = Math.random() * TEXTURE_SIZE;
    const radius = randomBetween(16, 44);
    context.fillStyle = count % 2 ? 'rgba(132, 166, 206, 0.06)' : 'rgba(255, 255, 255, 0.14)';
    for (const shiftX of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
      for (const shiftY of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
        fillEllipse(context, x + shiftX, y + shiftY, radius, radius * 0.45, 0);
      }
    }
  }
  context.filter = 'none';
  for (let count = 0; count < 1100; count++) {
    context.fillStyle = count % 3 ? 'rgba(255, 255, 255, 0.6)' : 'rgba(120, 152, 194, 0.22)';
    const size = randomBetween(0.5, 1.3);
    context.fillRect(Math.random() * TEXTURE_SIZE, Math.random() * TEXTURE_SIZE, size, size);
  }
  return texture.transferToImageBitmap();
}

function createFluff() {
  const fluff = new OffscreenCanvas(FLUFF_SIZE, FLUFF_SIZE);
  const context = fluff.getContext('2d');
  const center = FLUFF_SIZE / 2;
  const gradient = context.createRadialGradient(center, center, 0, center, center, center);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.5, 'rgba(253, 254, 255, 0.85)');
  gradient.addColorStop(1, 'rgba(240, 246, 253, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, FLUFF_SIZE, FLUFF_SIZE);
  return fluff.transferToImageBitmap();
}

// 표면을 따라가는 선. depth만큼 아래로 내리면 눈 속의 음영 경계가 된다.
export function traceSurface(context, surface, depth = 0, waviness = 0) {
  const { heights, columnWidth, x, baseY } = surface;
  const yAt = (index) => baseY - Math.max(0, heights[index] - depth * (1 + Math.sin(index / 13 + depth) * waviness));
  context.moveTo(x, yAt(0));
  for (let index = 1; index < heights.length; index++) {
    const previousX = x + (index - 1) * columnWidth;
    const previousY = yAt(index - 1);
    context.quadraticCurveTo(previousX, previousY, previousX + columnWidth / 2, (previousY + yAt(index)) / 2);
  }
  context.lineTo(x + (heights.length - 1) * columnWidth, yAt(heights.length - 1));
}

// 쌓인 눈을 그린다. 눈더미는 별도 캔버스에 그려 두고, 변화가 적을 때는 드물게 다시 그린다.
export class SnowPainter {
  constructor() {
    this.fluff = createFluff();
    this.texture = createTexture();
    this.canvas = new OffscreenCanvas(1, 1);
    this.context = this.canvas.getContext('2d');
    this.pattern = this.context.createPattern(this.texture, 'repeat');
    // 마지막으로 그렸을 때의 높이
    this.painted = null;
    this.paintedTop = 0;
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.release();
    const count = Math.ceil(width / PAINT.fluffSpacing) + 1;
    this.fluffs = Array.from({ length: count }, (_, index) => ({
      x: index * PAINT.fluffSpacing + randomBetween(-2, 2),
      sink: randomBetween(0.8, 2.6),
      size: randomBetween(PAINT.minFluff, PAINT.maxFluff),
    }));
  }

  // 큰 캔버스는 다시 그릴 때마다 화면이 끊기므로 눈이 쌓인 높이만큼만 가진다.
  allocate(bank) {
    const needed = Math.max(0, bank.baseY - bank.peak - EDGE_MARGIN);
    if (this.isAllocated && needed >= this.top) return;
    this.isAllocated = true;
    this.top = Math.floor(Math.max(0, needed - PAINT.canvasHeadroom));
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round((this.height - this.top) * this.ratio);
    this.context.setTransform(this.ratio, 0, 0, this.ratio, 0, -this.top * this.ratio);
    this.paintedTop = this.top;
  }

  release() {
    this.isAllocated = false;
    this.canvas.width = 1;
    this.canvas.height = 1;
    this.painted = null;
  }

  fillBelow(context, bank, depth, waviness) {
    context.beginPath();
    traceSurface(context, bank, depth, waviness);
    context.lineTo(bank.x + bank.heights.length * bank.columnWidth, bank.baseY);
    context.lineTo(bank.x, bank.baseY);
    context.closePath();
    context.fill();
  }

  // 천천히 내려 쌓이는 동안에는 드물게, 무너지거나 녹을 때는 바로바로 다시 그리게 된다.
  hasChanged({ heights }) {
    if (!this.painted) return true;
    return heights.some((height, index) => Math.abs(height - this.painted[index]) >= PAINT.repaintStep);
  }

  drawBank(target, bank, isActive) {
    if (bank.peak < PAINT.minVisiblePeak) {
      if (this.isAllocated) this.release();
      return;
    }
    if (isActive || this.hasChanged(bank)) {
      this.allocate(bank);
      this.paintBank(bank);
      this.painted = bank.heights.slice();
    }
    const { ratio, width, height } = this;
    const skipped = Math.max(0, Math.floor((this.paintedTop - this.top) * ratio));
    const top = this.top + skipped / ratio;
    const rows = this.canvas.height - skipped;
    if (rows > 0) target.drawImage(this.canvas, 0, skipped, this.canvas.width, rows, 0, top, width, height - top);
    this.drawDebris(target, bank);
  }

  paintBank(bank) {
    const { context, width, height } = this;
    const top = Math.max(0, bank.baseY - bank.peak - EDGE_MARGIN);
    const clearTop = Math.min(top, this.paintedTop);
    context.clearRect(0, clearTop, width, height - clearTop);
    this.paintedTop = top;

    const body = context.createLinearGradient(0, top, 0, bank.baseY);
    body.addColorStop(0, PAINT.topColor);
    body.addColorStop(1, PAINT.bottomColor);
    context.fillStyle = body;
    this.fillBelow(context, bank, 0, 0);

    // 이미 칠한 눈 위에만 덧칠한다.
    context.globalCompositeOperation = 'source-atop';
    for (const [depth, color] of PAINT.layers) {
      context.fillStyle = color;
      this.fillBelow(context, bank, depth, 0.4);
    }
    this.shadeSlopes(context, bank);
    context.fillStyle = this.pattern;
    context.fillRect(0, top, width, height - top);
    context.beginPath();
    traceSurface(context, bank, 1);
    context.lineWidth = 5;
    context.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    context.stroke();
    if (bank.hasCavities) this.cutCavities(context, bank);
    context.globalCompositeOperation = 'source-over';
    this.drawFluff(context, bank);
  }

  // 빛이 왼쪽 위에서 비춘다고 보고 오른쪽으로 내려가는 경사에 그늘을 넣는다.
  shadeSlopes(context, bank) {
    const { heights, columnWidth, x, baseY } = bank;
    const reach = PAINT.slopeReach;
    context.beginPath();
    for (let index = reach; index < heights.length - reach; index++) {
      const slope = (heights[index + reach] - heights[index - reach]) / (2 * reach * columnWidth);
      if (slope > -PAINT.shadedSlope) continue;
      context.moveTo(x + index * columnWidth, baseY - heights[index] + 5);
      context.lineTo(x + (index + 1) * columnWidth, baseY - heights[index + 1] + 5);
    }
    context.lineCap = 'round';
    context.strokeStyle = PAINT.slopeColor;
    for (const lineWidth of [18, 10, 5]) {
      context.lineWidth = lineWidth;
      context.stroke();
    }
  }

  // 끝은 둥글게 마감한다. 거의 메워진 틈은 선처럼 보이지 않도록 그리지 않는다.
  // 옆 열과 겹치는 빈 공간끼리 이어 매끈한 구멍을 만든다.
  traceCavities(context, bank) {
    const { cavities, columnWidth, x, baseY } = bank;
    for (let index = 0; index < cavities.length; index++) {
      for (const cavity of cavities[index]) {
        if (cavity.high - cavity.low < PAINT.minVisibleCavity) continue;
        const left = x + index * columnWidth;
        const next = cavities[index + 1]?.filter((other) => cavity.low < other.high && other.low < cavity.high) ?? [];
        for (const other of next) {
          context.moveTo(left, baseY - cavity.low);
          context.lineTo(left, baseY - cavity.high);
          context.lineTo(left + columnWidth, baseY - other.high);
          context.lineTo(left + columnWidth, baseY - other.low);
          context.closePath();
        }
        const isLeftEnd = !bank.findOverlap(index - 1, cavity);
        for (const direction of [isLeftEnd ? -1 : 0, next.length === 0 ? 1 : 0]) {
          if (direction === 0) continue;
          context.moveTo(left, baseY - cavity.low);
          const end = left + direction * columnWidth;
          context.bezierCurveTo(end, baseY - cavity.low, end, baseY - cavity.high, left, baseY - cavity.high);
          context.closePath();
        }
      }
    }
  }

  cutCavities(context, bank) {
    context.beginPath();
    this.traceCavities(context, bank);
    context.lineJoin = 'round';
    context.strokeStyle = PAINT.cavityShade;
    for (const lineWidth of [26, 15, 7]) {
      context.lineWidth = lineWidth;
      context.stroke();
    }
    context.globalCompositeOperation = 'destination-out';
    context.fillStyle = '#000';
    context.fill();
  }

  drawFluff(context, surface) {
    for (const { x, sink, size } of this.fluffs) {
      const height = surface.heightAt(x);
      if (height < 1.5) continue;
      const fitted = Math.min(size, height * 2);
      context.drawImage(this.fluff, x - fitted / 2, surface.baseY - height + sink - fitted / 2, fitted, fitted);
    }
  }

  drawDebris(context, bank) {
    for (const { x, height, radius } of bank.debris) {
      const size = radius * 2.6;
      context.drawImage(this.fluff, x - size / 2, bank.baseY - height - size / 2, size, size);
    }
  }

  // 창 위의 눈은 폭이 넓어 매번 그리면 느리므로, 모양이 달라졌을 때만 그림을 새로 만들어 옮겨 찍는다.
  drawLedge(target, ledge) {
    if (ledge.peak < PAINT.minVisiblePeak) return;
    if (!ledge.painted || ledge.heights.some((height, index) => Math.abs(height - ledge.painted[index]) >= WINDOW.repaintStep)) this.paintLedge(ledge);
    const { picture, x, baseY, maxHeight } = ledge;
    target.drawImage(picture, x - LEDGE_PADDING, baseY - maxHeight - LEDGE_PADDING, picture.width / this.ratio, picture.height / this.ratio);
  }

  paintLedge(ledge) {
    const { ratio } = this;
    const { width, maxHeight } = ledge;
    const canvas = new OffscreenCanvas(Math.ceil((width + LEDGE_PADDING * 2) * ratio), Math.ceil((maxHeight + LEDGE_PADDING * 2) * ratio));
    const context = canvas.getContext('2d');
    context.scale(ratio, ratio);
    // 창이 움직여도 다시 그리지 않도록 자기 위치를 원점으로 그린다.
    const { heights, columnWidth, peak } = ledge;
    this.drawCap(context, { x: LEDGE_PADDING, baseY: maxHeight + LEDGE_PADDING, heights, columnWidth, peak, maxHeight });
    ledge.picture?.close();
    ledge.picture = canvas.transferToImageBitmap();
    ledge.painted = heights.slice();
  }

  // 아이콘 위의 눈. 물체를 감싼 것처럼 양 끝을 살짝 내린다.
  drawCap(context, cap) {
    if (cap.peak < 0.4) return;
    const { x, baseY, heights, columnWidth } = cap;
    const right = x + (heights.length - 1) * columnWidth;
    const sag = Math.min(3, cap.peak * 0.35);
    if (!cap.fill) {
      cap.fill = context.createLinearGradient(0, baseY - cap.maxHeight, 0, baseY + 3);
      cap.fill.addColorStop(0.35, PAINT.topColor);
      cap.fill.addColorStop(1, PAINT.bottomColor);
    }
    context.beginPath();
    traceSurface(context, cap);
    context.quadraticCurveTo(right + 1.5, baseY + sag * 0.4, right, baseY + sag);
    context.quadraticCurveTo((x + right) / 2, baseY - sag * 0.6, x, baseY + sag);
    context.quadraticCurveTo(x - 1.5, baseY + sag * 0.4, x, baseY - heights[0]);
    context.closePath();
    context.fillStyle = cap.fill;
    context.fill();
    for (let index = 2; index < heights.length - 2; index += PAINT.capFluffStep) {
      const size = Math.min(PAINT.minFluff + (index % 5) * 0.6, heights[index] * 1.6);
      if (size < 2) continue;
      context.drawImage(this.fluff, x + index * columnWidth - size / 2, baseY - heights[index] - size * 0.35, size, size);
    }
  }
}

const LEDGE_PADDING = 8;

export const isPileActive = (bank, disturbedFor) => bank.isMoving || disturbedFor < FLOOR.disturbedSeconds;
