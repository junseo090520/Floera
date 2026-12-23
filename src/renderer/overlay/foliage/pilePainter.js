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
  return tile.transferToImageBitmap();
}

// 쌓인 잎을 그린다. 내려앉은 잎을 그 자리에 한 번씩 찍어 남기므로, 떨어진 잎들이 그대로 더미가 된다.
// 한꺼번에 다시 만들면 그 순간 화면이 끊기므로, 세로로 나눈 조각(PileStrip)마다 때를 달리해 조금씩 만든다.
// 잎 사이로 비는 곳은 뒤에서 무늬로 메우고, 더미가 낮아지면 표면의 잎을 한 장씩 걷어 낸다.
class PileStrip {
  constructor(left, delay) {
    this.left = left;
    this.sinceRefresh = delay;
    // 자리 잡은 잎을 이 조각에 합치는 프레임인지
    this.isRefreshing = false;
    this.canvas = null;
    // 보여 줄 그림. 캔버스를 바로 옮겨 그리면 매번 사본이 생겨 느리므로 고정된 이미지로 만들어 둔다.
    this.shown = null;
    this.isDirty = false;
  }

  release() {
    this.shown?.close();
    this.shown = null;
    this.canvas = null;
    this.context = null;
    this.isDirty = false;
  }

  createContext(height, ratio, top) {
    const canvas = new OffscreenCanvas(PILE.stripPixels, height);
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, -this.left * ratio, -top * ratio);
    context.imageSmoothingQuality = 'medium';
    return { canvas, context };
  }

  // 더미가 높아질 수 있게 되면 그린 것을 옮기며 늘린다.
  grow(height, ratio, top) {
    const previous = this.canvas;
    const { canvas, context } = this.createContext(height, ratio, top);
    if (previous) {
      context.save();
      context.resetTransform();
      context.drawImage(previous, 0, height - previous.height);
      context.restore();
    }
    this.canvas = canvas;
    this.context = context;
    this.isDirty = true;
  }

  compose(ratio, top, drawShade) {
    const { canvas, context } = this.createContext(this.canvas.height, ratio, top);
    context.save();
    context.resetTransform();
    context.drawImage(this.canvas, 0, 0);
    context.restore();
    drawShade(context);
    this.shown?.close();
    this.shown = canvas.transferToImageBitmap();
    this.isDirty = false;
  }
}

export class PilePainter {
  constructor(kind, sprites) {
    this.kind = kind;
    this.sprites = sprites;
    this.averageRadius = (kind.minRadius + kind.maxRadius) / 2;
    this.strips = [];
    this.pattern = null;
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.release();
    this.stripWidth = PILE.stripPixels / ratio;
    const count = Math.ceil(width / this.stripWidth);
    this.strips = Array.from({ length: count }, (_, index) => (
      new PileStrip(index * this.stripWidth, (index / count) * PILE.refreshSeconds)
    ));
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
    this.release();
    this.covered.fill(0);
    for (const leaves of this.surfaceLeaves) leaves.length = 0;
    this.filled = null;
    this.fillers.length = 0;
    this.isBlank = true;
  }

  release() {
    for (const strip of this.strips) strip.release();
    this.top = this.height;
  }

  // 더미가 닿을 수 있는 높이만큼만 캔버스를 잡는다. 더 높아지면 늘린다.
  fitTo(pile) {
    const needed = Math.max(pile.maxHeight, pile.peak) + this.kind.maxRadius * PILE.overhang;
    const top = Math.max(0, Math.floor(pile.baseY - needed));
    if (top >= this.top) return;
    this.top = top;
    for (const strip of this.strips) strip.grow(Math.round((this.height - top) * this.ratio), this.ratio, top);
  }

  stripsBetween(left, right) {
    const last = this.strips.length - 1;
    const from = Math.max(0, Math.floor(left / this.stripWidth));
    return this.strips.slice(from, Math.min(last, Math.floor(right / this.stripWidth)) + 1);
  }

  isRefreshingAt(x) {
    const index = Math.min(this.strips.length - 1, Math.max(0, Math.floor(x / this.stripWidth)));
    return this.strips[index].isRefreshing;
  }

  // 무늬는 메모리를 쓰므로 잎이 처음 쌓일 때 만든다.
  getPattern() {
    if (!this.pattern) {
      this.pattern = new OffscreenCanvas(1, 1).getContext('2d').createPattern(createTile(this.kind, this.sprites), 'repeat');
      this.pattern.setTransform(new DOMMatrix().scale(1 / TILE_SCALE));
    }
    return this.pattern;
  }

  // 내려앉은 잎을 지금 보이는 모습 그대로 더미에 남긴다.
  stamp(pile, piece, scale) {
    this.place(pile, piece.x, piece.radius * scale, (context) => drawPiece(context, piece, scale));
    this.cover(pile, piece.x, piece.radius * scale);
  }

  place(pile, x, radius, paint) {
    const reach = radius * PILE.paintReach;
    for (const strip of this.stripsBetween(x - reach, x + reach)) {
      paint(strip.context);
      strip.isDirty = true;
    }
    this.isBlank = false;
    this.order += 1;
    const slot = Math.min(this.covered.length - 1, Math.max(0, Math.round(x / this.spacing)));
    const leaves = this.surfaceLeaves[slot];
    leaves.push({ height: pile.heightAt(x), order: this.order, paint });
    if (leaves.length > PILE.leavesPerSlot) leaves.shift();
  }

  placeLoose(pile, leaf) {
    this.place(pile, leaf.x, leaf.radius, (context) => drawFlatLeaf(context, leaf.sprite, leaf.x, leaf.y, leaf.radius, leaf.angle, leaf.squeeze));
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
    this.fitTo(pile);
    for (const strip of this.strips) {
      strip.sinceRefresh += dt;
      strip.isRefreshing = strip.sinceRefresh >= PILE.refreshSeconds;
      if (!strip.isRefreshing) continue;
      strip.sinceRefresh = 0;
      this.fillBody(pile, strip);
    }
    const erosion = this.averageRadius * PILE.erosionStep;
    const gap = this.averageRadius * PILE.coverGap;
    const eroded = [];
    for (let slot = 0; slot < this.covered.length; slot++) {
      const height = pile.heightAt(slot * this.spacing);
      const isEmptied = height < PILE.emptyHeight && this.surfaceLeaves[slot].length > 0;
      if (isEmptied || height < this.covered[slot] - erosion) eroded.push(slot);
      else if (height > this.covered[slot] + gap) this.addFiller(pile, slot, height);
    }
    this.erode(pile, eroded);
    // 받쳐 줄 더미가 낮아졌으면 허공에 남지 않게 버린다.
    this.fillers = this.fillers.filter(({ x, height }) => pile.heightAt(x) >= height - erosion);
    for (const filler of this.fillers) filler.age += dt;
    const isDone = ({ age, x }) => age >= PILE.fillerSeconds && this.isRefreshingAt(x);
    for (const filler of this.fillers) if (isDone(filler)) this.placeLoose(pile, filler);
    this.fillers = this.fillers.filter((filler) => !isDone(filler));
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
    this.fillers.push({ ...this.createLoose(slot * this.spacing, pile.baseY - height), height });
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
    const { spacing, surfaceLeaves } = this;
    const erosion = this.averageRadius * PILE.erosionStep;
    for (const slot of slots) {
      const height = pile.heightAt(slot * spacing);
      this.covered[slot] = height;
      surfaceLeaves[slot] = height < PILE.emptyHeight ? [] : surfaceLeaves[slot].filter((leaf) => leaf.height <= height + erosion);
    }
    const first = slots[0] - margin;
    const last = slots.at(-1) + margin;
    const nearby = surfaceLeaves.slice(Math.max(0, first - margin), last + margin + 1).flat().sort((a, b) => a.order - b.order);
    for (const strip of this.stripsBetween(first * spacing, last * spacing)) {
      const { context } = strip;
      strip.isDirty = true;
      context.save();
      this.clipSurface(context, pile, first * spacing, last * spacing);
      context.clearRect(0, 0, this.width, this.height);
      context.fillStyle = this.getPattern();
      context.beginPath();
      traceSurface(context, pile);
      context.lineTo(this.width, pile.baseY);
      context.lineTo(0, pile.baseY);
      context.fill();
      for (const { paint } of nearby) paint(context);
      context.restore();
    }
    // 잎을 걷어 내 성겨진 자리에는 새로 드러난 잎을 놓는다.
    for (const slot of slots) {
      if (surfaceLeaves[slot].length < PILE.minLeavesPerSlot && this.covered[slot] > 1) {
        this.placeLoose(pile, this.createLoose(slot * spacing, pile.baseY - this.covered[slot]));
      }
    }
  }

  // 표면보다 조금 깊은 곳까지만 다시 그리도록 범위를 정한다.
  clipSurface(context, pile, left, right) {
    const depth = this.averageRadius * PILE.redrawDepth;
    context.beginPath();
    context.moveTo(left, 0);
    for (let x = left; x < right; x += pile.columnWidth) context.lineTo(x, pile.topAt(x) + depth);
    context.lineTo(right, pile.topAt(right) + depth);
    context.lineTo(right, 0);
    context.clip();
  }

  // 새로 높아진 만큼만, 이미 놓인 잎의 뒤쪽에 무늬를 채운다.
  fillBody(pile, strip) {
    const { heights, columnWidth, baseY } = pile;
    this.filled ??= new Float32Array(heights.length);
    const { filled } = this;
    // 그사이 낮아진 곳은 지워졌으므로, 예전 높이에 띠가 남지 않게 지금 높이에서 다시 시작한다.
    for (let index = 0; index < heights.length; index++) filled[index] = Math.min(filled[index], heights[index]);
    const inset = this.averageRadius * PILE.bodyInset;
    // 이웃한 조각과 틈이 생기지 않게 한 열씩 겹친다.
    const first = Math.max(0, Math.floor(strip.left / columnWidth) - 1);
    const last = Math.min(heights.length - 1, Math.ceil((strip.left + this.stripWidth) / columnWidth) + 1);
    const outline = heights.slice(first, last + 1);
    const base = filled.slice(first, last + 1);
    let hasGrown = false;
    for (let index = 0; index < outline.length; index++) {
      const body = Math.max(0, outline[index] - inset);
      if (body > base[index] + 1) hasGrown = true;
      outline[index] = Math.max(body, base[index]);
    }
    if (hasGrown) {
      const { context } = strip;
      const x = first * columnWidth;
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = this.getPattern();
      context.beginPath();
      traceSurface(context, { x, baseY, columnWidth, heights: outline });
      for (let index = outline.length - 1; index >= 0; index--) {
        context.lineTo(x + index * columnWidth, baseY - Math.max(0, base[index] - 2));
      }
      context.fill();
      context.globalCompositeOperation = 'source-over';
      strip.isDirty = true;
      this.isBlank = false;
    }
    // 겹친 열은 이웃한 조각이 자기 차례에 채운다.
    const right = strip.left + this.stripWidth;
    for (let index = 0; index < outline.length; index++) {
      const x = (first + index) * columnWidth;
      if (x < strip.left || x >= right) continue;
      if (hasGrown) filled[first + index] = outline[index];
    }
  }

  draw(target, pile) {
    if (this.isBlank && this.fillers.length === 0) return;
    const { ratio, height, stripWidth } = this;
    // 비어 있는 위쪽은 옮기지 않는다.
    const skipped = Math.max(0, Math.floor((pile.baseY - pile.peak - this.kind.maxRadius * PILE.overhang - this.top) * ratio));
    const top = this.top + skipped / ratio;
    target.globalAlpha = pile.opacity;
    for (const strip of this.strips) {
      if (strip.isDirty) strip.compose(ratio, this.top, (context) => this.drawShade(context, pile));
      const rows = strip.shown ? strip.shown.height - skipped : 0;
      if (rows > 0) target.drawImage(strip.shown, 0, skipped, PILE.stripPixels, rows, strip.left, top, stripWidth, height - top);
    }
    for (const filler of this.fillers) {
      target.globalAlpha = pile.opacity * Math.min(1, filler.age / PILE.fillerSeconds);
      drawFlatLeaf(target, filler.sprite, filler.x, filler.y, filler.radius, filler.angle, filler.squeeze);
    }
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
