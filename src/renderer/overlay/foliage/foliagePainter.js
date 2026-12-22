// 꽃잎과 단풍잎의 모양. 색마다 한 번만 그려 두고, 매 프레임에는 돌리고 뒤집어 찍기만 한다.
import { FOLIAGE } from '../config.js';

const SPRITE_SIZE = 112;
// 반지름 1의 그림이 스프라이트 가장자리에서 잘리지 않게 두는 여유
const SPRITE_PADDING = 1.12;

// 가운데에서 위로 뻗은 갈래부터 아래로 내려가는 순서. [각도(도), 길이]
const MAPLE_LOBES = [[0, 1], [40, 0.94], [80, 0.78], [122, 0.5]];
const MAPLE_VALLEY = 0.4;
// 갈래의 볼록한 정도(도)
const MAPLE_LOBE_SPREAD = 20;
const MAPLE_CENTER_Y = 0.12;

const SHAPES = { petal: drawPetal, maple: drawMaple };

export function createSprites({ shape, palettes }) {
  return palettes.map((palette) => {
    const sprite = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const context = sprite.getContext('2d');
    const unit = SPRITE_SIZE / 2 / SPRITE_PADDING;
    context.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
    context.scale(unit, unit);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    SHAPES[shape](context, palette);
    return sprite.transferToImageBitmap();
  });
}

// 다른 잎 아래에 깔린 잎을 표현할 어두운 그림
export function createShaded(sprites, shade) {
  return new Map(sprites.map((sprite) => {
    const shaded = new OffscreenCanvas(sprite.width, sprite.height);
    const context = shaded.getContext('2d');
    context.drawImage(sprite, 0, 0);
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = shade;
    context.fillRect(0, 0, shaded.width, shaded.height);
    return [sprite, shaded.transferToImageBitmap()];
  }));
}

// 끝이 살짝 갈라진 벚꽃잎
function drawPetal(context, { light, deep, edge }) {
  context.beginPath();
  context.moveTo(0, 1);
  context.bezierCurveTo(-0.5, 0.72, -0.95, -0.05, -0.68, -0.6);
  context.bezierCurveTo(-0.55, -0.88, -0.32, -1, -0.17, -0.96);
  context.quadraticCurveTo(-0.06, -0.84, 0, -0.68);
  context.quadraticCurveTo(0.06, -0.84, 0.17, -0.96);
  context.bezierCurveTo(0.32, -1, 0.55, -0.88, 0.68, -0.6);
  context.bezierCurveTo(0.95, -0.05, 0.5, 0.72, 0, 1);
  const gradient = context.createLinearGradient(0, -1, 0, 1);
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.55, light);
  gradient.addColorStop(1, deep);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.05;
  context.stroke();
  context.beginPath();
  for (const side of [-1, 0, 1]) {
    context.moveTo(0, 0.8);
    context.quadraticCurveTo(side * 0.32, 0.2, side * 0.34, -0.36);
  }
  context.lineWidth = 0.035;
  context.stroke();
}

const polar = (degrees, length) => {
  const angle = (degrees * Math.PI) / 180;
  return [Math.sin(angle) * length, MAPLE_CENTER_Y - Math.cos(angle) * length];
};

// 일곱 갈래로 갈라진 단풍잎
function drawMaple(context, { light, deep, vein }) {
  const lobes = [...MAPLE_LOBES.slice(1).reverse().map(([angle, length]) => [-angle, length]), ...MAPLE_LOBES];
  context.strokeStyle = deep;
  context.lineWidth = 0.075;
  context.beginPath();
  context.moveTo(0, MAPLE_CENTER_Y);
  context.quadraticCurveTo(0.02, 0.6, 0.14, 1);
  context.stroke();

  context.beginPath();
  context.moveTo(...polar(180, 0.1));
  lobes.forEach(([angle, length], index) => {
    // 갈래는 밑동이 좁고 가운데가 볼록하며 끝이 뾰족하다.
    context.quadraticCurveTo(...polar(angle - MAPLE_LOBE_SPREAD, length * 0.62), ...polar(angle, length));
    const next = lobes[index + 1];
    const valley = next ? polar((angle + next[0]) / 2, MAPLE_VALLEY) : polar(180, 0.1);
    context.quadraticCurveTo(...polar(angle + MAPLE_LOBE_SPREAD, length * 0.62), ...valley);
  });
  context.closePath();
  const gradient = context.createRadialGradient(0, MAPLE_CENTER_Y, 0.05, 0, MAPLE_CENTER_Y, 1.05);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, deep);
  context.fillStyle = gradient;
  context.fill();

  context.beginPath();
  for (const [angle, length] of lobes) {
    context.moveTo(0, MAPLE_CENTER_Y);
    context.lineTo(...polar(angle, length * 0.8));
  }
  context.strokeStyle = vein;
  context.lineWidth = 0.035;
  context.stroke();
}

// 떨어지는 동안에는 팔랑이며 뒤집히고, 내려앉으면(settled) 바닥의 기울기를 따라 눕는다.
export function drawPiece(context, { x, y, radius, angle, flip, settled, slope, flatness, sprite }, scale) {
  const size = radius * scale * SPRITE_PADDING;
  const facing = Math.cos(flip);
  const direction = facing < 0 ? -1 : 1;
  const width = Math.max(FOLIAGE.minFacing, Math.abs(facing));
  context.save();
  // 기울기 × 납작함 × 회전 × 뒤집힘을 미리 곱해 한 번에 적용한다.
  const tilt = slope * settled;
  const flat = 1 - (1 - flatness) * settled;
  const across = direction * (width + (1 - width) * settled);
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  context.transform(
    (cosTilt * cos - sinTilt * flat * sin) * across,
    (sinTilt * cos + cosTilt * flat * sin) * across,
    -cosTilt * sin - sinTilt * flat * cos,
    -sinTilt * sin + cosTilt * flat * cos,
    x,
    y,
  );
  context.drawImage(sprite, -size, -size, size * 2, size * 2);
  context.restore();
}
