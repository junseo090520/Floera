import { FLOOR, PILE } from '../config.js';
import { randomBetween } from '../random.js';
import { traceSurface } from '../snowPainter.js';

const TILE_SIZE = 512;
// 고해상도 화면에서도 흐려지지 않게 무늬를 크게 그려 두고 줄여서 쓴다.
const TILE_SCALE = 2;
const EDGE_VARIANTS = 7;

function drawFlatLeaf(context, sprite, x, y, radius, angle, squeeze) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(1, squeeze);
  context.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
  context.restore();
}

// 이어 붙여도 경계가 보이지 않는, 잎이 빽빽하게 겹친 무늬
function createTile(kind, sprites) {
  const tile = new OffscreenCanvas(TILE_SIZE * TILE_SCALE, TILE_SIZE * TILE_SCALE);
  const context = tile.getContext('2d');
  context.scale(TILE_SCALE, TILE_SCALE);
  context.fillStyle = kind.pile.base;
  context.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  const averageRadius = (kind.minRadius + kind.maxRadius) / 2;
  const count = Math.round((PILE.tileCoverage * TILE_SIZE ** 2) / averageRadius ** 2);
  for (let index = 0; index < count; index++) {
    // 먼저 그린 잎은 어둡게 눌러 위에 놓인 잎과 구분한다.
    if (index === Math.round(count * 0.4) || index === Math.round(count * 0.7)) {
      context.fillStyle = kind.pile.tileShade;
      context.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    }
    const x = Math.random() * TILE_SIZE;
    const y = Math.random() * TILE_SIZE;
    const radius = randomBetween(kind.minRadius, kind.maxRadius);
    const angle = randomBetween(0, Math.PI * 2);
    const squeeze = randomBetween(0.55, 1);
    const sprite = sprites[index % sprites.length];
    for (const shiftX of [-TILE_SIZE, 0, TILE_SIZE]) {
      for (const shiftY of [-TILE_SIZE, 0, TILE_SIZE]) {
        const isVisible = Math.abs(x + shiftX - TILE_SIZE / 2) < TILE_SIZE / 2 + radius
          && Math.abs(y + shiftY - TILE_SIZE / 2) < TILE_SIZE / 2 + radius;
        if (isVisible) drawFlatLeaf(context, sprite, x + shiftX, y + shiftY, radius, angle, squeeze);
      }
    }
  }
  return tile;
}

// 쌓인 잎을 그린다. 별도 캔버스에 그려 두고, 변화가 적을 때는 드물게 다시 그린다.
export class PilePainter {
  constructor(kind, sprites) {
    this.kind = kind;
    this.sprites = sprites;
    this.canvas = new OffscreenCanvas(1, 1);
    this.context = this.canvas.getContext('2d');
    this.pattern = null;
    this.framesSincePaint = Infinity;
    this.paintedTop = 0;
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.imageSmoothingQuality = 'medium';
    this.framesSincePaint = Infinity;
    const { minRadius, maxRadius } = this.kind;
    const spacing = ((minRadius + maxRadius) / 2) * PILE.edgeSpacing;
    this.edge = Array.from({ length: Math.ceil(width / spacing) + 1 }, (_, index) => ({
      x: index * spacing,
      // 더미가 높아질 때마다 다음 모양의 잎으로 바뀌어, 새 잎이 위에 놓인 것처럼 보인다.
      variants: Array.from({ length: EDGE_VARIANTS }, () => ({
        shiftX: randomBetween(-0.5, 0.5) * spacing,
        radius: randomBetween(minRadius, maxRadius),
        angle: randomBetween(0, Math.PI * 2),
        squeeze: randomBetween(0.45, 0.9),
        sprite: this.sprites[Math.floor(Math.random() * this.sprites.length)],
      })),
    }));
  }

  // 무늬는 메모리를 쓰므로 잎이 처음 쌓일 때 만든다.
  getPattern() {
    if (!this.pattern) {
      this.pattern = this.context.createPattern(createTile(this.kind, this.sprites), 'repeat');
      this.pattern.setTransform(new DOMMatrix().scale(1 / TILE_SCALE));
    }
    return this.pattern;
  }

  draw(target, pile) {
    this.framesSincePaint += 1;
    const isActive = pile.disturbedFor < FLOOR.disturbedSeconds;
    if (isActive || this.framesSincePaint >= PILE.idleRepaintFrames) this.paint(pile);
    const { ratio, width, height } = this;
    const top = Math.floor(this.paintedTop * ratio);
    const rows = this.canvas.height - top;
    if (rows > 0) target.drawImage(this.canvas, 0, top, this.canvas.width, rows, 0, top / ratio, width, height - top / ratio);
  }

  paint(pile) {
    const { context, width, height, kind } = this;
    const { floor } = pile.surfaces;
    const top = Math.max(0, pile.baseY - pile.peak - floor.peak - kind.maxRadius * 2);
    const clearTop = Math.min(top, this.paintedTop);
    context.clearRect(0, clearTop, width, height - clearTop);
    this.paintedTop = top;
    this.framesSincePaint = 0;

    const outline = {
      x: pile.x, baseY: pile.baseY, columnWidth: pile.columnWidth, heights: pile.heights.map((value, index) => value + floor.heights[index]),
    };
    const right = pile.x + pile.heights.length * pile.columnWidth;
    context.fillStyle = this.getPattern();
    context.beginPath();
    traceSurface(context, outline);
    for (let index = floor.heights.length - 1; index >= 0; index--) {
      context.lineTo(pile.x + index * pile.columnWidth, pile.baseY - floor.heights[index]);
    }
    context.closePath();
    context.fill();

    // 이미 칠한 잎 위에만 깊은 곳일수록 그늘을 겹친다.
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = kind.pile.shade;
    for (const depth of PILE.shadeDepths) {
      context.beginPath();
      traceSurface(context, outline, depth, 0.4);
      context.lineTo(right, pile.baseY);
      context.lineTo(pile.x, pile.baseY);
      context.closePath();
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
    this.drawEdge(pile, floor);
  }

  drawEdge(pile, floor) {
    for (const { x, variants } of this.edge) {
      const height = pile.heightAt(x);
      if (height < PILE.minGrabHeight / 2) continue;
      const step = Math.floor(height / PILE.edgeStep);
      const { shiftX, radius, angle, squeeze, sprite } = variants[step % EDGE_VARIANTS];
      const y = floor.topAt(x) - step * PILE.edgeStep - PILE.edgeStep / 2;
      drawFlatLeaf(this.context, sprite, x + shiftX, y, Math.min(radius, height * 1.5), angle, squeeze);
    }
  }
}
