import { PILE } from '../config.js';
import { randomBetween } from '../random.js';
import { traceSurface } from '../snowPainter.js';
import { drawPiece } from './foliagePainter.js';

const TILE_SIZE = 512;
// 고해상도 화면에서도 흐려지지 않게 무늬를 크게 그려 두고 줄여서 쓴다.
const TILE_SCALE = 2;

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

// 쌓인 잎을 그린다. 내려앉은 잎을 그 자리에 한 번씩 찍어 남기므로, 떨어진 잎들이 그대로 더미가 된다.
// 잎 사이로 비는 곳은 뒤에서 무늬로 메우고, 더미가 낮아지면 표면의 잎을 한 장씩 걷어 낸다.
export class PilePainter {
  constructor(kind, sprites) {
    this.kind = kind;
    this.sprites = sprites;
    this.averageRadius = (kind.minRadius + kind.maxRadius) / 2;
    this.canvas = new OffscreenCanvas(1, 1);
    this.context = this.canvas.getContext('2d');
    this.pattern = null;
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.imageSmoothingQuality = 'medium';
    this.spacing = this.averageRadius * PILE.coverSpacing;
    // 자리마다 잎으로 덮여 있는 높이
    this.covered = new Float32Array(Math.ceil(width / this.spacing) + 1);
    // 자리마다 표면에 가까운 잎. 걷어 낼 때 남은 잎을 다시 그리는 데 쓴다.
    this.surfaceLeaves = Array.from(this.covered, () => []);
    this.order = 0;
    // 열마다 무늬를 칠해 둔 높이
    this.filled = null;
    // 드러난 틈에 서서히 나타나는 잎
    this.fillers = [];
    this.isBlank = true;
  }

  clear() {
    if (this.isBlank) return;
    this.context.clearRect(0, 0, this.width, this.height);
    this.covered.fill(0);
    for (const leaves of this.surfaceLeaves) leaves.length = 0;
    this.filled = null;
    this.fillers.length = 0;
    this.isBlank = true;
  }

  // 무늬는 메모리를 쓰므로 잎이 처음 쌓일 때 만든다.
  getPattern() {
    if (!this.pattern) {
      this.pattern = this.context.createPattern(createTile(this.kind, this.sprites), 'repeat');
      this.pattern.setTransform(new DOMMatrix().scale(1 / TILE_SCALE));
    }
    return this.pattern;
  }

  // 내려앉은 잎을 지금 보이는 모습 그대로 더미에 남긴다.
  stamp(pile, piece, scale) {
    this.place(pile, piece.x, (context) => drawPiece(context, piece, scale));
    this.cover(pile, piece.x, piece.radius * scale);
  }

  place(pile, x, paint) {
    paint(this.context);
    this.isBlank = false;
    this.order += 1;
    const slot = Math.min(this.covered.length - 1, Math.max(0, Math.round(x / this.spacing)));
    const leaves = this.surfaceLeaves[slot];
    leaves.push({ height: pile.heightAt(x), order: this.order, paint });
    if (leaves.length > PILE.leavesPerSlot) leaves.shift();
  }

  placeLoose(pile, leaf) {
    this.place(pile, leaf.x, (context) => drawFlatLeaf(context, leaf.sprite, leaf.x, leaf.y, leaf.radius, leaf.angle, leaf.squeeze));
  }

  cover(pile, x, radius) {
    const reach = radius * PILE.coverReach;
    const last = Math.min(this.covered.length - 1, Math.floor((x + reach) / this.spacing));
    for (let slot = Math.max(0, Math.ceil((x - reach) / this.spacing)); slot <= last; slot++) {
      this.covered[slot] = Math.max(this.covered[slot], pile.heightAt(slot * this.spacing));
    }
  }

  // 잎이 줄어든 자리는 지우고, 잎 없이 높아진 자리에는 잎을 채운다.
  update(dt, pile) {
    this.fillBody(pile);
    const erosion = this.averageRadius * PILE.erosionStep;
    const gap = this.averageRadius * PILE.coverGap;
    const eroded = [];
    for (let slot = 0; slot < this.covered.length; slot++) {
      const height = pile.heightAt(slot * this.spacing);
      if (height < this.covered[slot] - erosion) eroded.push(slot);
      else if (height > this.covered[slot] + gap) this.addFiller(pile, slot, height);
    }
    this.erode(pile, eroded);
    for (const filler of this.fillers) {
      filler.age += dt;
      if (filler.age >= PILE.fillerSeconds) this.placeLoose(pile, filler);
    }
    this.fillers = this.fillers.filter(({ age }) => age < PILE.fillerSeconds);
  }

  createLoose(x, y) {
    return {
      x: x + randomBetween(-0.5, 0.5) * this.spacing,
      y: y + randomBetween(0, 0.4) * this.averageRadius,
      radius: randomBetween(this.kind.minRadius, this.kind.maxRadius),
      angle: randomBetween(0, Math.PI * 2),
      squeeze: randomBetween(0.5, 0.95),
      sprite: this.sprites[Math.floor(Math.random() * this.sprites.length)],
      age: 0,
    };
  }

  addFiller(pile, slot, height) {
    this.covered[slot] = height;
    this.fillers.push(this.createLoose(slot * this.spacing, pile.baseY - height));
  }

  // 낮아진 자리들을 가까운 것끼리 묶어 다시 그린다.
  erode(pile, slots) {
    const margin = Math.ceil((this.averageRadius * PILE.redrawMargin) / this.spacing);
    let start = 0;
    for (let index = 1; index <= slots.length; index++) {
      if (index < slots.length && slots[index] - slots[index - 1] <= margin * 2) continue;
      this.redraw(pile, slots.slice(start, index), margin);
      start = index;
    }
  }

  // 받쳐 주던 더미가 낮아진 잎은 빼고, 남은 잎만 원래 순서대로 다시 그린다.
  redraw(pile, slots, margin) {
    const { context, spacing, surfaceLeaves } = this;
    const erosion = this.averageRadius * PILE.erosionStep;
    for (const slot of slots) {
      const height = pile.heightAt(slot * spacing);
      this.covered[slot] = height;
      surfaceLeaves[slot] = surfaceLeaves[slot].filter((leaf) => leaf.height <= height + erosion);
    }
    const first = slots[0] - margin;
    const last = slots.at(-1) + margin;
    context.save();
    this.clipSurface(pile, first * spacing, last * spacing);
    context.clearRect(0, 0, this.width, this.height);
    context.fillStyle = this.getPattern();
    context.beginPath();
    traceSurface(context, pile);
    context.lineTo(this.width, pile.baseY);
    context.lineTo(0, pile.baseY);
    context.fill();
    const nearby = surfaceLeaves.slice(Math.max(0, first - margin), last + margin + 1).flat();
    for (const { paint } of nearby.sort((a, b) => a.order - b.order)) paint(context);
    context.restore();
    // 잎을 걷어 내 성겨진 자리에는 새로 드러난 잎을 놓는다.
    for (const slot of slots) {
      if (surfaceLeaves[slot].length < PILE.minLeavesPerSlot && this.covered[slot] > 1) {
        this.placeLoose(pile, this.createLoose(slot * spacing, pile.baseY - this.covered[slot]));
      }
    }
  }

  // 표면보다 조금 깊은 곳까지만 다시 그리도록 범위를 정한다.
  clipSurface(pile, left, right) {
    const { context } = this;
    const depth = this.averageRadius * PILE.redrawDepth;
    context.beginPath();
    context.moveTo(left, 0);
    for (let x = left; x < right; x += pile.columnWidth) context.lineTo(x, pile.topAt(x) + depth);
    context.lineTo(right, pile.topAt(right) + depth);
    context.lineTo(right, 0);
    context.clip();
  }

  // 새로 높아진 만큼만, 이미 놓인 잎의 뒤쪽에 무늬를 채운다.
  fillBody(pile) {
    const { context } = this;
    const { heights, columnWidth, baseY } = pile;
    this.filled ??= new Float32Array(heights.length);
    const inset = this.averageRadius * PILE.bodyInset;
    let hasGrown = false;
    const outline = heights.map((height, index) => {
      const body = Math.max(0, height - inset);
      if (body > this.filled[index] + 1) hasGrown = true;
      return Math.max(body, this.filled[index]);
    });
    if (hasGrown) {
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = this.getPattern();
      context.beginPath();
      traceSurface(context, { x: 0, baseY, columnWidth, heights: outline });
      for (let index = heights.length - 1; index >= 0; index--) {
        context.lineTo(index * columnWidth, baseY - Math.max(0, this.filled[index] - 2));
      }
      context.fill();
      context.globalCompositeOperation = 'source-over';
      this.filled = outline;
      this.isBlank = false;
    }
    for (let index = 0; index < heights.length; index++) this.filled[index] = Math.min(this.filled[index], heights[index]);
  }

  draw(target, pile) {
    if (this.isBlank && this.fillers.length === 0) return;
    const { ratio, width, height } = this;
    const top = Math.max(0, Math.floor((pile.baseY - pile.peak - this.kind.maxRadius * PILE.overhang) * ratio));
    target.globalAlpha = pile.opacity;
    target.drawImage(this.canvas, 0, top, this.canvas.width, this.canvas.height - top, 0, top / ratio, width, height - top / ratio);
    for (const filler of this.fillers) {
      target.globalAlpha = pile.opacity * Math.min(1, filler.age / PILE.fillerSeconds);
      drawFlatLeaf(target, filler.sprite, filler.x, filler.y, filler.radius, filler.angle, filler.squeeze);
    }
    target.globalAlpha = pile.opacity;
    this.drawShade(target, pile);
    target.globalAlpha = 1;
  }

  // 깊은 곳일수록 그늘을 겹친다.
  drawShade(context, pile) {
    context.fillStyle = this.kind.pile.shade;
    for (const depth of PILE.shadeDepths) {
      if (pile.peak <= depth * 0.6) break;
      context.beginPath();
      traceSurface(context, pile, depth, 0.4);
      context.lineTo(this.width, pile.baseY);
      context.lineTo(0, pile.baseY);
      context.fill();
    }
  }
}
