// 자루를 나르는 사람. 발밑이 (0, 0)이고 위쪽이 음수이며, 오른쪽을 보고 선 모습을 기준으로 그린다.
import { CREW } from '../config.js';

const SKIN = '#f0c49a';
const PANTS = '#3d4f63';
const BOOTS = '#2b2f36';
const STRIPE = '#f6f1d8';
const HIP_Y = -30;
const SHOULDER_Y = -52;
const HEAD_Y = -67;

export const ROLE_COLORS = {
  driver: { vest: '#e58a35', sleeve: '#c9742a', cap: '#35754d' },
  helper: { vest: '#c5d13b', sleeve: '#4a7fb0', cap: '#3f6fa3' },
};

function drawLimb(context, color, width, points) {
  const [[startX, startY], [middleX, middleY], [endX, endY]] = points;
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(middleX, middleY);
  context.lineTo(endX, endY);
  context.stroke();
}

function drawLeg(context, phase, isWalking, bow, side) {
  const swing = isWalking ? Math.sin(phase) : side * 0.35;
  const lifted = isWalking ? Math.max(0, Math.cos(phase)) * 6 : 0;
  const hipY = HIP_Y + bow * 7;
  const footX = swing * 12;
  const footY = -4 - lifted;
  const kneeX = footX / 2 + 3 + lifted * 0.5 + bow * 6;
  drawLimb(context, PANTS, 7.5, [[0, hipY], [kneeX, (hipY + footY) / 2], [footX, footY]]);
  context.fillStyle = BOOTS;
  context.beginPath();
  context.roundRect(footX - 5, footY - 2, 13, 6.5, [3, 4, 2, 2]);
  context.fill();
}

// 자루를 들었으면 앞으로 감싸 안고, 빈손이면 걸음에 맞춰 흔든다.
function drawArm(context, colors, { step, isWalking, isHolding, bow, raised }, side) {
  const shoulder = [side * 2, SHOULDER_Y + 3];
  let elbow;
  let hand;
  if (isHolding || bow > 0 || raised > 0) {
    elbow = [9, SHOULDER_Y + 14 - raised * 14];
    hand = [19 + raised * 6, SHOULDER_Y + 20 + bow * 8 - raised * 24 + side * 3];
  } else {
    const swing = isWalking ? Math.sin(step + (side > 0 ? Math.PI : 0)) * 9 : 1;
    elbow = [swing * 0.5 - 2, SHOULDER_Y + 13];
    hand = [swing + 2, SHOULDER_Y + 24];
  }
  drawLimb(context, colors.sleeve, 6, [shoulder, elbow, hand]);
  context.fillStyle = SKIN;
  context.beginPath();
  context.arc(hand[0], hand[1], 3.6, 0, Math.PI * 2);
  context.fill();
}

function drawTorso(context, colors) {
  context.fillStyle = colors.vest;
  context.beginPath();
  context.roundRect(-9, SHOULDER_Y - 3, 18, 28, [7, 7, 4, 4]);
  context.fill();
  context.fillStyle = STRIPE;
  context.fillRect(-9, SHOULDER_Y + 12, 18, 3.4);
  context.fillRect(-1.5, SHOULDER_Y - 2, 3, 14);
}

// 차창 안의 사람도 같은 얼굴로 그린다. (x, y)는 머리의 중심이다.
export function drawHead(context, colors, x, y, radius) {
  context.fillStyle = SKIN;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors.cap;
  context.beginPath();
  context.arc(x, y - radius * 0.25, radius * 1.05, Math.PI, 0);
  context.fill();
  context.beginPath();
  context.roundRect(x, y - radius * 0.42, radius * 1.75, radius * 0.34, radius * 0.17);
  context.fill();
  context.fillStyle = BOOTS;
  context.beginPath();
  context.arc(x + radius * 0.52, y + radius * 0.16, radius * 0.14, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(235, 120, 110, 0.4)';
  context.beginPath();
  context.arc(x + radius * 0.3, y + radius * 0.5, radius * 0.18, 0, Math.PI * 2);
  context.fill();
}

// drawCarried는 들고 있는 자루를 두 팔 사이에 그리는 함수이다.
export function drawWorker(context, worker, drawCarried) {
  const colors = ROLE_COLORS[worker.role];
  const { x, y, facing, step, isWalking, isHolding, isInFront, bow, raised, opacity } = worker;
  // 허리를 숙이고, 무거운 자루를 들면 몸을 살짝 뒤로 젖힌다.
  const lean = bow * CREW.bowAngle - (isHolding && bow === 0 ? CREW.leanAngle : 0) - raised * 0.05;
  const bob = isWalking ? Math.abs(Math.sin(step)) * 1.5 : 0;
  const inBody = (draw) => {
    context.save();
    context.globalAlpha = opacity;
    context.translate(x, y);
    context.scale(facing, 1);
    draw();
    context.restore();
  };
  const inUpperBody = (draw) => inBody(() => {
    context.translate(0, HIP_Y - bob + bow * 7);
    context.rotate(lean);
    context.translate(0, -HIP_Y);
    draw();
  });

  if (isInFront) drawCarried();
  inUpperBody(() => drawArm(context, colors, worker, -1));
  inBody(() => {
    drawLeg(context, step + Math.PI, isWalking, bow, -1);
    drawLeg(context, step, isWalking, bow, 1);
  });
  inUpperBody(() => {
    drawTorso(context, colors);
    drawHead(context, colors, 1, HEAD_Y, 9.5);
  });
  if (!isInFront) drawCarried();
  inUpperBody(() => drawArm(context, colors, worker, 1));
}
