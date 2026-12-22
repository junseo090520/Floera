import { FIRE, SNOWMAN } from './config.js';

// 눈사람은 위에 다른 눈덩이(upper)가 쌓인 눈덩이다. x, y, radius는 맨 아래 몸통을 가리킨다.
// 단 번호(tier)는 몸통이 0이고, upper[0]이 1단이다. offsetY는 몸통 중심에서 떨어진 거리이다.
// 눈덩이가 맞닿은 목마다 장신구를 하나씩 두를 수 있고, 목 바로 위 눈덩이의 neck에 담긴다.
export const isSnowman = (ball) => ball.upper.length > 0;
export const topTier = (ball) => ball.upper.length;
export const tierY = (ball, tier) => (tier === 0 ? ball.y : ball.y + ball.upper[tier - 1].offsetY);
export const tierRadius = (ball, tier) => (tier === 0 ? ball.radius : ball.upper[tier - 1].radius);

const neckY = (ball, tier) => tierY(ball, tier) + tierRadius(ball, tier) * SNOWMAN.neckHeight;

// 높이가 y에 가장 가까운 목을 찾아, 그 목 바로 위의 단 번호를 반환한다.
export function nearestNeck(snowman, y) {
  let nearest = 1;
  for (let tier = 2; tier <= topTier(snowman); tier++) {
    if (Math.abs(neckY(snowman, tier) - y) < Math.abs(neckY(snowman, nearest) - y)) nearest = tier;
  }
  return nearest;
}

// 공중에 있는 눈덩이나 눈사람이 바닥에 놓인 눈덩이나 눈사람의 꼭대기 위에 있는지 확인한다. 옆에서 닿은 경우는 제외한다.
export function isAbove(ball, target) {
  if (ball.grounded || !target.grounded) return false;
  const height = tierY(target, topTier(target)) - ball.y;
  const distance = Math.hypot(target.x - ball.x, height) || 1;
  return height / distance > SNOWMAN.stackSteepness;
}

// 꼭대기 눈덩이보다 작거나 같으면 쌓이고, 클수록 꼭대기 눈덩이가 버티지 못한다.
// 눈사람을 올릴 때는 맨 아래 몸통의 크기로 비교하고, 합친 단수가 최대 단수를 넘으면 쌓이지 않는다.
export function getStackResult(ball, target, maxTiers) {
  const ratio = ball.radius / tierRadius(target, topTier(target));
  if (ratio >= SNOWMAN.crushRatio) return 'crush';
  const tierCount = topTier(target) + 1 + topTier(ball) + 1;
  const isFull = tierCount > maxTiers;
  return ratio > SNOWMAN.maxStackRatio || isFull ? 'rollOff' : 'combine';
}

// 바로 아래 단의 위치와 크기에 맞춰 해당 단의 자리를 계산한다.
const offsetAbove = (target, tier, radius) => (
  tierY(target, tier) - target.y - tierRadius(target, tier) - radius * SNOWMAN.neckRatio
);

// 올린 눈덩이나 눈사람의 모든 단을 아래에서부터 차례로 옮겨 쌓는다.
export function stack(ball, target) {
  for (let tier = 0; tier <= topTier(ball); tier++) {
    const radius = tierRadius(ball, tier);
    const offsetY = offsetAbove(target, topTier(target), radius);
    const shift = tier === 0 ? null : ball.upper[tier - 1];
    // 놓인 위치에서 제자리로 부드럽게 내려앉도록 차이(shift)를 기억해 두고 줄여 나간다.
    target.upper.push({
      radius,
      offsetY,
      neck: shift?.neck ?? null,
      shiftX: ball.x + (shift?.shiftX ?? 0) - target.x,
      shiftY: tierY(ball, tier) + (shift?.shiftY ?? 0) - (target.y + offsetY),
    });
  }
  target.vx = 0;
  target.vy = 0;
  // 눈사람을 올렸으면 얼굴과 팔이 그대로 이어지고, 눈덩이를 올렸으면 새로 나타난다.
  target.detail = isSnowman(ball) ? ball.detail : 0;
}

export function resizeUpper(snowman, ratio) {
  for (const sphere of snowman.upper) {
    sphere.radius *= ratio;
    sphere.offsetY *= ratio;
  }
}

// 한 단만 작아지게 한다. 다 녹은 단은 빠지고 위쪽 단이 내려앉는다. 눈덩이가 남아 있지 않으면 false를 반환한다.
export function shrinkTier(ball, tier, amount) {
  const heights = ball.upper.map((_, index) => tierY(ball, index + 1));
  const radius = tierRadius(ball, tier) - amount;
  if (radius >= FIRE.minTierRadius) {
    if (tier === 0) ball.radius = radius;
    else ball.upper[tier - 1].radius = radius;
  } else if (tier > 0) {
    ball.upper.splice(tier - 1, 1);
    heights.splice(tier - 1, 1);
  } else {
    if (!isSnowman(ball)) return false;
    ball.y = heights.shift();
    ball.radius = ball.upper.shift().radius;
    ball.grounded = false;
  }
  ball.upper.forEach((sphere, index) => {
    sphere.offsetY = offsetAbove(ball, index, sphere.radius);
    sphere.shiftY += heights[index] - (ball.y + sphere.offsetY);
  });
  return true;
}

export function settle(snowman, dt) {
  const remaining = Math.exp(-SNOWMAN.settleRate * dt);
  for (const sphere of snowman.upper) {
    sphere.shiftX *= remaining;
    sphere.shiftY *= remaining;
  }
  snowman.detail = Math.min(1, snowman.detail + dt / SNOWMAN.detailDuration);
}
