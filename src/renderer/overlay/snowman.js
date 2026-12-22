import { SNOWMAN } from './config.js';

// 눈사람은 머리(headRadius)가 있는 눈덩이다. x, y, radius는 몸통을 가리킨다.
export const isSnowman = (ball) => ball.headRadius > 0;

export const headY = (ball) => ball.y - ball.radius - ball.headRadius * SNOWMAN.neckRatio;

// 공중에 있는 눈덩이가 바닥에 놓인 눈덩이 위에 있는지 확인한다. 옆에서 닿은 경우는 제외한다.
export function isAbove(upper, lower) {
  if (isSnowman(upper) || isSnowman(lower) || upper.grounded || !lower.grounded) return false;
  const distance = Math.hypot(lower.x - upper.x, lower.y - upper.y) || 1;
  return (lower.y - upper.y) / distance > SNOWMAN.stackSteepness;
}

// 위 눈덩이가 클수록 아래 눈덩이가 버티지 못한다.
export function getStackResult(upper, lower) {
  const ratio = upper.radius / lower.radius;
  if (ratio >= SNOWMAN.crushRatio) return 'crush';
  return ratio > SNOWMAN.maxStackRatio ? 'rollOff' : 'combine';
}

// 크기가 비슷하면 위쪽이 조금 더 클 수 있으므로 큰 쪽을 몸통으로 삼는다. 머리가 너무 크면 남는 눈을 몸통에 더한다.
export function stack(upper, lower, maxRadius) {
  const large = Math.max(upper.radius, lower.radius);
  const small = Math.min(upper.radius, lower.radius);
  const head = Math.min(small, large * SNOWMAN.maxHeadRatio);
  const bottom = lower.y + lower.radius;
  lower.radius = Math.min(maxRadius, Math.sqrt(large * large + small * small - head * head));
  lower.headRadius = head;
  lower.y = bottom - lower.radius;
  lower.vx = 0;
  lower.vy = 0;
  // 머리가 놓인 위치에서 제자리로 부드럽게 내려앉는다.
  lower.headShiftX = upper.x - lower.x;
  lower.headShiftY = upper.y - headY(lower);
  lower.detail = 0;
}

export function settleHead(snowman, dt) {
  const remaining = Math.exp(-SNOWMAN.settleRate * dt);
  snowman.headShiftX *= remaining;
  snowman.headShiftY *= remaining;
  snowman.detail = Math.min(1, snowman.detail + dt / SNOWMAN.detailDuration);
}

function drawDots(context, points, radius) {
  context.beginPath();
  for (const [x, y] of points) {
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, Math.PI * 2);
  }
  context.fill();
}

// 좌우 대칭인 나뭇가지 팔. side는 왼쪽 -1, 오른쪽 1이다.
function drawArm(context, radius, side) {
  context.beginPath();
  context.moveTo(side * radius * 0.82, -radius * 0.3);
  context.lineTo(side * radius * 1.65, -radius * 0.85);
  context.moveTo(side * radius * 1.38, -radius * 0.67);
  context.lineTo(side * radius * 1.45, -radius * 1.02);
  context.moveTo(side * radius * 1.38, -radius * 0.67);
  context.lineTo(side * radius * 1.72, -radius * 0.6);
  context.stroke();
}

// drawSphere(x, y, radius)는 눈덩이 한 개를 그리는 함수이다.
export function drawSnowman(context, snowman, drawSphere) {
  const { x, y, radius, headRadius, detail } = snowman;
  const headX = x + snowman.headShiftX;
  const headCenterY = headY(snowman) + snowman.headShiftY;

  context.save();
  context.globalAlpha = detail;
  context.translate(x, y);
  context.lineCap = 'round';
  context.lineWidth = Math.max(1.2, radius * 0.07);
  context.strokeStyle = SNOWMAN.armColor;
  drawArm(context, radius, -1);
  drawArm(context, radius, 1);
  context.restore();

  drawSphere(x, y, radius);
  drawSphere(headX, headCenterY, headRadius);

  context.save();
  context.globalAlpha = detail;
  context.fillStyle = SNOWMAN.coalColor;
  context.translate(x, y);
  drawDots(context, [[0, -radius * 0.45], [0, -radius * 0.08], [0, radius * 0.29]], Math.max(0.9, radius * 0.07));
  context.translate(headX - x, headCenterY - y);
  drawDots(context, [[-headRadius * 0.34, -headRadius * 0.22], [headRadius * 0.34, -headRadius * 0.22]], Math.max(0.9, headRadius * 0.1));
  const smile = [-0.44, -0.23, 0, 0.23, 0.44].map((offset) => [headRadius * offset, headRadius * (0.56 - offset * offset * 0.9)]);
  drawDots(context, smile, Math.max(0.6, headRadius * 0.055));
  context.fillStyle = SNOWMAN.noseColor;
  context.beginPath();
  context.moveTo(0, -headRadius * 0.08);
  context.lineTo(headRadius * 0.62, headRadius * 0.12);
  context.lineTo(0, headRadius * 0.17);
  context.closePath();
  context.fill();
  context.restore();
}
