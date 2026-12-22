import { SNOWMAN_LOOK as LOOK } from './config.js';
import { tierRadius, tierY, topTier } from './snowman.js';

// 모든 그림은 해당 단의 중심이 원점이고, 길이는 반지름(radius)에 비례한다.

function fillEllipse(context, x, y, radiusX, radiusY, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

// 끝에 벙어리장갑을 낀 나뭇가지 팔. side는 왼쪽 -1, 오른쪽 1이다.
function drawArm(context, radius, side) {
  context.strokeStyle = LOOK.armColor;
  context.lineWidth = Math.max(1.2, radius * 0.075);
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(side * radius * 0.84, -radius * 0.22);
  context.quadraticCurveTo(side * radius * 1.16, -radius * 0.3, side * radius * 1.36, -radius * 0.62);
  context.stroke();
  context.save();
  context.translate(side * radius * 1.42, -radius * 0.76);
  context.rotate(side * 0.5);
  context.fillStyle = LOOK.knitColor;
  fillEllipse(context, -side * radius * 0.15, radius * 0.01, radius * 0.09, radius * 0.13, -side * 0.6);
  fillEllipse(context, 0, -radius * 0.03, radius * 0.16, radius * 0.2);
  context.fillStyle = LOOK.knitLightColor;
  context.beginPath();
  context.roundRect(-radius * 0.14, radius * 0.1, radius * 0.28, radius * 0.1, radius * 0.05);
  context.fill();
  context.restore();
}

function drawArms(context, radius) {
  drawArm(context, radius, -1);
  drawArm(context, radius, 1);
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

// 머리와 몸통 사이를 감싸는 목도리. 한쪽 끝이 앞으로 늘어진다.
function drawScarf(context, radius) {
  const wrap = () => {
    context.beginPath();
    context.moveTo(-radius * 0.78, radius * 0.56);
    context.quadraticCurveTo(0, radius * 1.02, radius * 0.78, radius * 0.56);
    context.quadraticCurveTo(radius * 0.96, radius * 0.72, radius * 0.8, radius * 0.86);
    context.quadraticCurveTo(0, radius * 1.34, -radius * 0.8, radius * 0.86);
    context.quadraticCurveTo(-radius * 0.96, radius * 0.72, -radius * 0.78, radius * 0.56);
    context.closePath();
  };
  context.save();
  context.translate(radius * 0.42, radius * 0.96);
  context.rotate(-0.16);
  context.fillStyle = LOOK.knitShadeColor;
  context.beginPath();
  context.roundRect(-radius * 0.15, 0, radius * 0.32, radius * 0.66, radius * 0.07);
  context.fill();
  context.fillStyle = LOOK.knitLightColor;
  context.fillRect(-radius * 0.15, radius * 0.38, radius * 0.32, radius * 0.1);
  context.restore();
  context.fillStyle = LOOK.knitColor;
  wrap();
  context.fill();
  context.save();
  wrap();
  context.clip();
  context.strokeStyle = LOOK.knitLightColor;
  context.lineWidth = radius * 0.09;
  context.beginPath();
  for (const x of [-0.56, -0.2, 0.16, 0.52]) {
    context.moveTo(radius * (x + 0.06), radius * 0.5);
    context.lineTo(radius * (x - 0.06), radius * 1.3);
  }
  context.stroke();
  context.restore();
}

// 방울 달린 털모자. 살짝 기울여 씌운다.
function drawHat(context, radius) {
  context.save();
  context.rotate(-0.14);
  context.fillStyle = LOOK.knitColor;
  context.beginPath();
  context.moveTo(-radius * 0.74, -radius * 0.6);
  context.bezierCurveTo(-radius * 0.7, -radius * 1.42, radius * 0.7, -radius * 1.42, radius * 0.74, -radius * 0.6);
  context.closePath();
  context.fill();
  context.fillStyle = LOOK.knitShadeColor;
  context.beginPath();
  context.moveTo(radius * 0.3, -radius * 0.6);
  context.bezierCurveTo(radius * 0.42, -radius * 0.95, radius * 0.3, -radius * 1.16, radius * 0.16, -radius * 1.2);
  context.bezierCurveTo(radius * 0.52, -radius * 1.14, radius * 0.72, -radius * 0.9, radius * 0.74, -radius * 0.6);
  context.closePath();
  context.fill();
  context.fillStyle = LOOK.knitLightColor;
  context.beginPath();
  context.roundRect(-radius * 0.84, -radius * 0.76, radius * 1.68, radius * 0.27, radius * 0.13);
  context.fill();
  context.fillStyle = LOOK.pomColor;
  fillEllipse(context, 0, -radius * 1.27, radius * 0.22, radius * 0.21);
  context.fillStyle = LOOK.pomShadeColor;
  fillEllipse(context, radius * 0.06, -radius * 1.21, radius * 0.13, radius * 0.11);
  context.restore();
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

// 맨 위 단에는 얼굴, 모자, 목도리를, 바로 아래 단에는 팔을, 머리를 뺀 모든 단에는 단추를 그린다.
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

  drawDetail(head - 1, drawArms);
  drawSphere(snowman.x, snowman.y, snowman.radius);
  for (const { radius, offsetY, shiftX, shiftY } of snowman.upper) {
    drawSphere(snowman.x + shiftX, snowman.y + offsetY + shiftY, radius);
  }
  // 새로 쌓은 단의 단추만 서서히 나타나고, 그 아래 단의 단추는 그대로 유지한다.
  for (let tier = 0; tier < head - 1; tier++) drawDetail(tier, drawButtons, 1);
  drawDetail(head - 1, drawButtons);
  const openness = getEyeOpenness(snowman);
  drawDetail(head, (target, radius) => {
    drawScarf(target, radius);
    drawFace(target, radius, openness);
    drawHat(target, radius);
  });
}
