// 갈색 마대 자루. 바닥 가운데가 (0, 0)이고 위쪽이 음수이다.
import { SACK } from '../config.js';
import { clamp, randomBetween } from '../random.js';

const SPRITE_SCALE = 3;
const PADDING = 8;
const MOUTH = { y: -SACK.mouthHeight, radiusX: 31, radiusY: 8 };
const CUFF = 12;
const COLORS = {
  inside: '#4a2f1a', light: '#b98a57', body: '#9a6c3e', dark: '#6b4524', cuff: '#ab7b4a', thread: 'rgba(70, 42, 18, 0.2)', lightThread: 'rgba(255, 224, 178, 0.13)', stitch: 'rgba(66, 40, 18, 0.6)',
};

let bodySprite = null;

function traceBody(context) {
  const { y, radiusX, radiusY } = MOUTH;
  context.beginPath();
  context.moveTo(-radiusX, y);
  context.bezierCurveTo(-32, -66, -45, -52, -45, -30);
  context.bezierCurveTo(-45, -10, -42, -1, -33, 0);
  context.quadraticCurveTo(0, 3, 33, 0);
  context.bezierCurveTo(42, -1, 45, -10, 45, -30);
  context.bezierCurveTo(45, -52, 32, -66, radiusX, y);
  context.ellipse(0, y, radiusX, radiusY, 0, 0, Math.PI);
  context.closePath();
}

function drawFolds(context) {
  context.strokeStyle = 'rgba(70, 42, 18, 0.32)';
  context.lineWidth = 1.8;
  context.lineCap = 'round';
  context.beginPath();
  for (const [fromX, toX, toY] of [[-20, -31, -42], [-9, -13, -50], [6, 8, -46], [19, 30, -40]]) {
    context.moveTo(fromX, MOUTH.y + CUFF + 6);
    context.quadraticCurveTo(fromX * 1.05, toY - 12, toX, toY);
  }
  context.moveTo(-34, -8);
  context.quadraticCurveTo(-22, -14, -12, -9);
  context.moveTo(35, -10);
  context.quadraticCurveTo(24, -16, 15, -11);
  context.stroke();
}

// 올이 굵은 삼베의 짜임
function drawWeave(context) {
  for (const [color, shift] of [[COLORS.thread, 0], [COLORS.lightThread, 1.2]]) {
    context.strokeStyle = color;
    context.lineWidth = 0.7;
    context.beginPath();
    for (let offset = -SACK.width; offset <= SACK.width; offset += 2.6) {
      context.moveTo(offset + shift, 4);
      context.lineTo(offset + shift, -SACK.height);
      context.moveTo(-SACK.width, -offset + shift);
      context.lineTo(SACK.width, -offset + shift);
    }
    context.stroke();
  }
}

function drawPatch(context) {
  context.save();
  context.translate(17, -26);
  context.rotate(-0.12);
  context.fillStyle = 'rgba(205, 160, 106, 0.75)';
  context.fillRect(-9, -8, 18, 16);
  context.strokeStyle = COLORS.stitch;
  context.lineWidth = 1.2;
  context.setLineDash([2.6, 2.2]);
  context.strokeRect(-9, -8, 18, 16);
  context.restore();
}

// 입구를 한 번 접어 내린 단
function drawCuff(context) {
  const { y, radiusX, radiusY } = MOUTH;
  context.beginPath();
  context.moveTo(-radiusX - 1.5, y);
  context.lineTo(-radiusX - 2.5, y + CUFF - 3);
  context.quadraticCurveTo(0, y + CUFF + radiusY * 1.7, radiusX + 2.5, y + CUFF - 3);
  context.lineTo(radiusX + 1.5, y);
  context.ellipse(0, y, radiusX + 1.5, radiusY, 0, 0, Math.PI);
  context.closePath();
  const gradient = context.createLinearGradient(-radiusX, 0, radiusX, 0);
  gradient.addColorStop(0, COLORS.cuff);
  gradient.addColorStop(0.35, '#c79a66');
  gradient.addColorStop(1, '#87592f');
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = 'rgba(66, 40, 18, 0.45)';
  context.lineWidth = 1;
  context.stroke();
}

// 자루의 앞면은 바뀌지 않으므로 한 번만 그려 둔다.
function createBodySprite() {
  const sprite = new OffscreenCanvas((SACK.width + PADDING * 2) * SPRITE_SCALE, (SACK.height + PADDING * 2) * SPRITE_SCALE);
  const context = sprite.getContext('2d');
  context.scale(SPRITE_SCALE, SPRITE_SCALE);
  context.translate(SACK.width / 2 + PADDING, SACK.height + PADDING);
  context.save();
  traceBody(context);
  context.clip();
  const gradient = context.createRadialGradient(-16, -46, 6, 0, -34, 62);
  gradient.addColorStop(0, COLORS.light);
  gradient.addColorStop(0.5, COLORS.body);
  gradient.addColorStop(1, COLORS.dark);
  context.fillStyle = gradient;
  context.fillRect(-SACK.width, -SACK.height, SACK.width * 2, SACK.height + PADDING);
  drawFolds(context);
  drawPatch(context);
  drawWeave(context);
  context.restore();
  drawCuff(context);
  return sprite;
}

// 잎이 놓일 자리를 담기는 순서대로 정한다. 아래층부터 채워 올리고, 같은 층에서는 뒤쪽부터 놓는다.
// 거의 다 찼을 때 몇 장은 앞쪽 테두리에 걸친다.
export function arrangeLeaves({ kind }) {
  const radius = (kind.minRadius + kind.maxRadius) / 2;
  const perLayer = Math.round(SACK.heapCoverage / radius ** 1.5 / SACK.heapLayers);
  const slots = [];
  for (let layer = 0; layer < SACK.heapLayers; layer++) {
    const level = (layer / (SACK.heapLayers - 1)) * (SACK.heapHeight + 3) - 3;
    const places = Array.from({ length: perLayer }, () => {
      const distance = Math.sqrt(Math.random());
      const direction = randomBetween(0, Math.PI * 2);
      const depth = Math.sin(direction) * distance;
      return {
        x: Math.cos(direction) * distance * (MOUTH.radiusX - radius * 0.55),
        y: MOUTH.y + depth * (MOUTH.radiusY - 2) - level * (1 - distance ** 2),
        depth,
        // 앞쪽 비탈의 잎은 정면을 보이고, 꼭대기의 잎은 누워 보인다.
        squeeze: clamp(0.7 + depth * 0.22 + randomBetween(-0.12, 0.12), 0.4, 0.95),
      };
    });
    slots.push(...places.sort((a, b) => a.depth - b.depth));
  }
  const overRim = [randomBetween(0.6, 0.9), randomBetween(1.3, 1.6), randomBetween(2.2, 2.5)].map((direction) => ({
    x: Math.cos(direction) * MOUTH.radiusX * 0.92, y: MOUTH.y + Math.sin(direction) * MOUTH.radiusY + radius * 0.1, squeeze: 0.8, isOverRim: true,
  }));
  slots.splice(-perLayer * 2, 0, ...overRim);
  return slots.map((slot) => ({
    ...slot, isFilled: false, sprite: null, angle: randomBetween(0, Math.PI * 2), radius: radius * randomBetween(0.85, 1.2),
  }));
}

function drawLeaves(context, { foliage, leaves }, isOverRim) {
  const topmost = leaves.findLastIndex(({ isFilled }) => isFilled);
  leaves.forEach((leaf, index) => {
    if (!leaf.isFilled || Boolean(leaf.isOverRim) !== isOverRim) return;
    const isBuried = topmost - index > leaves.length * SACK.heapShadeDepth;
    drawLeaf(context, isBuried ? foliage.shadedSprites.get(leaf.sprite) : leaf.sprite, leaf);
  });
}

export function drawLeaf(context, sprite, { x, y, radius, angle, squeeze }) {
  context.save();
  context.translate(x, y);
  context.scale(1, squeeze);
  context.rotate(angle);
  context.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
  context.restore();
}

// drawEntering은 입구로 들어가는 중인 잎을 자루의 안쪽과 앞면 사이에 그린다.
export function drawSack(context, sack, size, drawEntering) {
  bodySprite ??= createBodySprite();
  const { x, y, emptying, gatherLeft, time } = sack;
  // 잎이 들어오는 동안에는 자루가 들썩인다.
  const wobble = Math.sin(time * 16) * 0.025 * Math.min(1, gatherLeft * 2);
  // 처음 나타날 때는 바닥에서부터 살짝 튀어 오르듯 커진다.
  const appeared = Math.min(1, time / SACK.appearSeconds);
  const scale = size * (1 - (1 - appeared) ** 3 + Math.sin(appeared * Math.PI) * 0.08);
  const place = () => {
    context.save();
    context.globalAlpha = 1 - Math.min(1, emptying);
    context.translate(x, y);
    context.scale(scale * (1 + wobble + emptying * 0.2), scale * (1 - wobble) * (1 - emptying * 0.6));
  };
  context.imageSmoothingQuality = 'medium';
  place();
  context.fillStyle = COLORS.inside;
  context.beginPath();
  context.ellipse(0, MOUTH.y, MOUTH.radiusX, MOUTH.radiusY, 0, 0, Math.PI * 2);
  context.fill();
  drawLeaves(context, sack, false);
  context.restore();
  drawEntering();
  place();
  context.drawImage(bodySprite, -SACK.width / 2 - PADDING, -SACK.height - PADDING, SACK.width + PADDING * 2, SACK.height + PADDING * 2);
  drawLeaves(context, sack, true);
  context.restore();
}
