import { drawWorn, getSlot } from './accessories/accessories.js';
import { SNOWMAN_LOOK as LOOK } from './config.js';
import { tierRadius, tierY, topTier } from './snowman.js';

// 모든 그림은 해당 단의 중심이 원점이고, 길이는 반지름(radius)에 비례한다.

function fillEllipse(context, x, y, radiusX, radiusY, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

// 나뭇가지 팔. side는 왼쪽 -1, 오른쪽 1이다. 장갑을 끼면 손가락이 장갑 밖으로 나오지 않게 그리지 않는다.
function drawArm(context, radius, side, hasMittens) {
  context.strokeStyle = LOOK.armColor;
  context.lineWidth = Math.max(1.2, radius * 0.075);
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(side * radius * 0.84, -radius * 0.22);
  context.quadraticCurveTo(side * radius * 1.16, -radius * 0.3, side * radius * 1.38, -radius * 0.68);
  const fingers = hasMittens ? [] : [[1.24, -0.86], [1.46, -0.92], [1.62, -0.76]];
  for (const [x, y] of fingers) {
    context.moveTo(side * radius * 1.38, -radius * 0.68);
    context.lineTo(side * radius * x, radius * y);
  }
  context.stroke();
}

function drawArms(context, radius, hasMittens) {
  drawArm(context, radius, -1, hasMittens);
  drawArm(context, radius, 1, hasMittens);
}

function drawButtons(context, radius) {
  const size = Math.max(0.9, radius * 0.085);
  for (const y of [-0.36, 0, 0.36]) {
    context.fillStyle = LOOK.coalColor;
    fillEllipse(context, 0, radius * y, size, size);
    context.fillStyle = 'rgba(255, 255, 255, 0.55)';
    fillEllipse(context, -size * 0.3, radius * y - size * 0.35, size * 0.28, size * 0.28);
  }
}

function drawEye(context, radius, side, openness) {
  const x = side * radius * 0.36;
  const y = radius * 0.02;
  if (openness < 0.3) {
    context.strokeStyle = LOOK.coalColor;
    context.lineWidth = Math.max(0.8, radius * 0.06);
    context.lineCap = 'round';
    context.beginPath();
    context.arc(x, y - radius * 0.03, radius * 0.11, 0.25, Math.PI - 0.25);
    context.stroke();
    return;
  }
  context.fillStyle = LOOK.coalColor;
  fillEllipse(context, x, y, Math.max(1, radius * 0.125), Math.max(1.1, radius * 0.165 * openness));
  context.fillStyle = '#fff';
  fillEllipse(context, x - radius * 0.04, y - radius * 0.06, radius * 0.05, radius * 0.055);
  fillEllipse(context, x + radius * 0.045, y + radius * 0.06, radius * 0.024, radius * 0.024);
}

function drawFace(context, radius, openness) {
  context.fillStyle = LOOK.cheekColor;
  for (const side of [-1, 1]) fillEllipse(context, side * radius * 0.6, radius * 0.25, radius * 0.15, radius * 0.095);
  drawEye(context, radius, -1, openness);
  drawEye(context, radius, 1, openness);

  context.strokeStyle = LOOK.coalColor;
  context.lineWidth = Math.max(0.8, radius * 0.05);
  context.lineCap = 'round';
  context.beginPath();
  context.arc(0, radius * 0.31, radius * 0.14, 0.35, Math.PI - 0.35);
  context.stroke();

  context.fillStyle = LOOK.noseColor;
  context.beginPath();
  context.moveTo(-radius * 0.07, radius * 0.1);
  context.quadraticCurveTo(radius * 0.02, radius * 0.03, radius * 0.3, radius * 0.2);
  context.quadraticCurveTo(radius * 0.02, radius * 0.31, -radius * 0.07, radius * 0.24);
  context.quadraticCurveTo(-radius * 0.13, radius * 0.17, -radius * 0.07, radius * 0.1);
  context.fill();
}

// 눈사람마다 다른 때에 잠깐씩 눈을 감는다. (1: 뜸, 0: 감음)
function getEyeOpenness(snowman) {
  const time = (performance.now() / 1000 + snowman.radius * 7.3) % LOOK.blinkInterval;
  return time < LOOK.blinkDuration ? Math.abs(1 - (2 * time) / LOOK.blinkDuration) : 1;
}

// 맨 위 단에는 얼굴을, 바로 아래 단에는 팔을, 머리를 뺀 모든 단에는 단추를 그린다.
// 착용한 장신구(wear, neck)와, 끌고 와서 미리 대 보는 장신구(tryOn)를 함께 그린다.
// drawSphere(x, y, radius)는 눈덩이 한 개를 그리는 함수이다.
export function drawSnowman(context, snowman, drawSphere) {
  const head = topTier(snowman);
  const drawDetail = (tier, draw, alpha = snowman.detail) => {
    const sphere = tier === 0 ? null : snowman.upper[tier - 1];
    context.save();
    context.globalAlpha = alpha;
    context.translate(snowman.x + (sphere?.shiftX ?? 0), tierY(snowman, tier) + (sphere?.shiftY ?? 0));
    draw(context, tierRadius(snowman, tier));
    context.restore();
  };

  const wear = { ...snowman.wear };
  const necks = [null, ...snowman.upper.map(({ neck }) => neck)];
  if (snowman.tryOn) {
    const { accessory, neckTier } = snowman.tryOn;
    if (getSlot(accessory) === 'neck') necks[Math.min(neckTier, head)] = accessory;
    else wear[getSlot(accessory)] = accessory;
  }
  drawDetail(head - 1, (target, radius) => drawArms(target, radius, Boolean(wear.hands)));
  drawSphere(snowman.x, snowman.y, snowman.radius);
  for (const { radius, offsetY, shiftX, shiftY } of snowman.upper) {
    drawSphere(snowman.x + shiftX, snowman.y + offsetY + shiftY, radius);
  }
  // 새로 쌓은 단의 단추만 서서히 나타나고, 그 아래 단의 단추는 그대로 유지한다.
  for (let tier = 0; tier < head - 1; tier++) drawDetail(tier, drawButtons, 1);
  drawDetail(head - 1, drawButtons);
  for (let tier = 1; tier <= head; tier++) drawDetail(tier, (target, radius) => drawWorn(target, necks[tier], radius), 1);
  const openness = getEyeOpenness(snowman);
  drawDetail(head, (target, radius) => {
    drawFace(target, radius, openness);
    drawWorn(target, wear.face, radius);
    drawWorn(target, wear.head, radius);
  });
  drawDetail(head - 1, (target, radius) => {
    drawWorn(target, wear.held, radius);
    drawWorn(target, wear.hands, radius);
  });
}
