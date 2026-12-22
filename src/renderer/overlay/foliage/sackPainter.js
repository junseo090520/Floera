// 갈색 마대 자루. 바닥 가운데가 (0, 0)이고 위쪽이 음수이다.
import { SACK } from '../config.js';
import { randomBetween } from '../random.js';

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

// 입구 위로 소복하게 쌓일 잎의 자리를 정한다. 몇 장은 입구 앞으로 걸쳐 놓는다.
export function arrangeLeaves({ kind }) {
  const radius = (kind.minRadius + kind.maxRadius) / 2;
  const count = Math.round(SACK.heapCoverage / radius ** 1.4);
  const heap = Array.from({ length: count }, (_, index) => {
    const progress = index / count;
    const height = progress * SACK.heapHeight;
    const reach = (MOUTH.radiusX - 5) * Math.sqrt(1 - progress * 0.8);
    return { x: randomBetween(-1, 1) * reach, y: MOUTH.y + 4 - height, progress, isFront: false };
  });
  for (const side of [-0.62, 0.1, 0.7]) {
    heap.push({ x: side * MOUTH.radiusX, y: MOUTH.y + MOUTH.radiusY * 0.9, progress: 0.6, isFront: true });
  }
  return heap.map((place) => ({ ...place, angle: randomBetween(0, Math.PI * 2), radius: radius * randomBetween(0.85, 1.15), squeeze: randomBetween(0.6, 0.95), pick: Math.random() }));
}

function drawLeaves(context, { foliage, leaves, fill }, isFront) {
  for (const leaf of leaves) {
    if (leaf.isFront !== isFront || leaf.progress > fill * 1.4) continue;
    const sprite = foliage.sprites[Math.floor(leaf.pick * foliage.sprites.length)];
    context.save();
    context.translate(leaf.x, leaf.y);
    context.rotate(leaf.angle);
    context.scale(1, leaf.squeeze);
    context.drawImage(sprite, -leaf.radius, -leaf.radius, leaf.radius * 2, leaf.radius * 2);
    context.restore();
  }
}

export function drawSack(context, sack, size) {
  bodySprite ??= createBodySprite();
  const { x, y, emptying, gatherLeft, time } = sack;
  // 잎이 들어오는 동안에는 자루가 들썩인다.
  const wobble = gatherLeft > 0 ? Math.sin(time * 22) * 0.035 : 0;
  context.save();
  context.globalAlpha = 1 - Math.min(1, emptying);
  context.imageSmoothingQuality = 'medium';
  context.translate(x, y);
  context.scale(size * (1 + wobble + emptying * 0.2), size * (1 - wobble) * (1 - emptying * 0.6));
  context.fillStyle = COLORS.inside;
  context.beginPath();
  context.ellipse(0, MOUTH.y, MOUTH.radiusX, MOUTH.radiusY, 0, 0, Math.PI * 2);
  context.fill();
  drawLeaves(context, sack, false);
  context.drawImage(bodySprite, -SACK.width / 2 - PADDING, -SACK.height - PADDING, SACK.width + PADDING * 2, SACK.height + PADDING * 2);
  drawLeaves(context, sack, true);
  context.restore();
}
