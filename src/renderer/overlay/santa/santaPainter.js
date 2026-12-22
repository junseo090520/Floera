// 오른쪽을 향한 썰매와 순록. 썰매의 가운데가 원점이다.

const COLORS = {
  fur: '#a8754c',
  furDark: '#8a5c3a',
  belly: '#e6cba8',
  antler: '#6e4b33',
  hoof: '#4a3527',
  red: '#d6404a',
  redDark: '#b02f39',
  gold: '#e9b949',
  white: '#fffaf5',
  skin: '#f6cdb0',
  dark: '#2a2e38',
  sack: '#9c7a4d',
  sackDark: '#7f6340',
};

// 앞쪽부터 순록의 위치. 맨 앞이 루돌프이다.
const REINDEER = [
  { x: 146, y: -6, phase: 0 },
  { x: 104, y: -2, phase: 1.7 },
  { x: 62, y: 1, phase: 3.1 },
];
const GALLOP_SPEED = 9;

function ellipse(context, color, x, y, radiusX, radiusY, angle = 0) {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

function line(context, color, width, points) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) context.lineTo(x, y);
  context.stroke();
}

function drawLeg(context, x, swing, color) {
  const kneeX = x + Math.sin(swing) * 5;
  const footX = kneeX + Math.sin(swing - 0.7) * 7;
  const footY = 12 + Math.cos(swing) * 3;
  line(context, color, 3, [[x, 4], [kneeX, 9], [footX, footY]]);
  line(context, COLORS.hoof, 3.2, [[footX, footY], [footX + 0.6, footY + 1.4]]);
}

function drawReindeer(context, time, isRudolph) {
  const gallop = time * GALLOP_SPEED;
  drawLeg(context, -8, Math.sin(gallop) * 0.9, COLORS.furDark);
  drawLeg(context, 9, Math.sin(gallop + 2.2) * 0.9, COLORS.furDark);
  ellipse(context, COLORS.white, -15, -4, 3.4, 2.4, -0.6);
  ellipse(context, COLORS.fur, 0, 0, 15, 7.6, -0.05);
  ellipse(context, COLORS.belly, -1, 4, 9, 3);
  drawLeg(context, -10, Math.sin(gallop + 0.8) * 0.9, COLORS.fur);
  drawLeg(context, 7, Math.sin(gallop + 3) * 0.9, COLORS.fur);
  line(context, COLORS.fur, 7, [[10, -2], [16, -12]]);
  line(context, COLORS.red, 2.6, [[9.5, -8], [16.5, -5]]);
  line(context, COLORS.antler, 1.7, [[15, -18], [12, -25], [7, -29]]);
  line(context, COLORS.antler, 1.5, [[12, -25], [14, -31]]);
  line(context, COLORS.antler, 1.7, [[18, -18], [19, -25], [16, -31]]);
  line(context, COLORS.antler, 1.5, [[19, -25], [23, -30]]);
  ellipse(context, COLORS.furDark, 12, -16, 4, 1.8, 0.4);
  ellipse(context, COLORS.fur, 19, -14, 7, 5, 0.25);
  ellipse(context, COLORS.belly, 23.5, -12, 3.6, 3, 0.25);
  ellipse(context, COLORS.dark, 19.5, -15.8, 1.2, 1.5);
  if (isRudolph) {
    ellipse(context, 'rgba(255, 70, 60, 0.18)', 27, -13, 11, 11);
    ellipse(context, 'rgba(255, 80, 70, 0.3)', 27, -13, 6, 6);
    ellipse(context, '#f2392f', 27, -13, 3, 3);
    ellipse(context, 'rgba(255, 255, 255, 0.8)', 26.2, -14, 0.9, 0.9);
  } else {
    ellipse(context, COLORS.dark, 26.6, -12.6, 1.6, 1.3);
  }
}

function drawSanta(context, time) {
  const wave = Math.sin(time * 3) * 0.12;
  ellipse(context, COLORS.red, 4, -14, 11, 12);
  ellipse(context, COLORS.white, 9, -13, 2.4, 9, -0.2);
  line(context, COLORS.dark, 2.4, [[-5, -9], [13, -8]]);
  line(context, COLORS.red, 5.4, [[6, -19], [15, -15]]);
  ellipse(context, COLORS.white, 15.4, -14.8, 2.2, 3);
  ellipse(context, COLORS.dark, 18, -14.4, 2.6, 2.4);

  context.save();
  context.translate(5, -30);
  context.rotate(wave);
  ellipse(context, COLORS.skin, 0, 0, 7, 7);
  ellipse(context, COLORS.white, 2, 5, 7, 6);
  ellipse(context, COLORS.white, 5, 1.8, 3.6, 1.8, 0.2);
  ellipse(context, '#ee9c86', 6.8, -0.4, 1.8, 1.6);
  ellipse(context, COLORS.dark, 3.6, -1.8, 1, 1.3);
  context.fillStyle = COLORS.red;
  context.beginPath();
  context.moveTo(-7, -4);
  context.bezierCurveTo(-6, -13, 0, -15, 3, -12);
  context.bezierCurveTo(6, -9, 7, -7, 7, -4);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(-1, -13);
  context.quadraticCurveTo(-10, -14, -14, -6);
  context.lineTo(-6, -7);
  context.closePath();
  context.fill();
  line(context, COLORS.white, 3.6, [[-6.6, -4], [7, -4]]);
  ellipse(context, COLORS.white, -14, -5, 2.8, 2.8);
  context.restore();
}

function drawSack(context) {
  ellipse(context, '#4a86c5', -26, -31, 5, 5);
  context.fillStyle = COLORS.gold;
  context.fillRect(-20, -38, 9, 10);
  context.fillStyle = COLORS.redDark;
  context.fillRect(-16.6, -38, 2.2, 10);
  ellipse(context, COLORS.sack, -19, -17, 14, 15);
  ellipse(context, COLORS.sackDark, -24, -14, 6, 10, 0.2);
  line(context, COLORS.gold, 2, [[-28, -28], [-11, -28]]);
}

function drawSleighBody(context) {
  line(context, COLORS.gold, 2.4, [[-22, 6], [-24, 13]]);
  line(context, COLORS.gold, 2.4, [[14, 6], [16, 13]]);
  context.strokeStyle = COLORS.gold;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-38, 13);
  context.lineTo(24, 13);
  context.quadraticCurveTo(38, 13, 38, 2);
  context.quadraticCurveTo(37, -4, 32, -2);
  context.stroke();

  const trace = () => {
    context.beginPath();
    context.moveTo(-40, -20);
    context.quadraticCurveTo(-42, 7, -22, 7);
    context.lineTo(14, 7);
    context.quadraticCurveTo(32, 7, 31, -12);
    context.quadraticCurveTo(24, -4, 12, -6);
    context.lineTo(-20, -7);
    context.quadraticCurveTo(-32, -8, -40, -20);
    context.closePath();
  };
  context.fillStyle = COLORS.red;
  trace();
  context.fill();
  context.strokeStyle = COLORS.redDark;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-33, 1);
  context.quadraticCurveTo(-6, 5, 24, 0);
  context.stroke();
  context.strokeStyle = COLORS.gold;
  context.lineWidth = 2;
  trace();
  context.stroke();
}

export function drawSleigh(context, time) {
  context.strokeStyle = COLORS.gold;
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(18, -14);
  context.quadraticCurveTo(80, 2, REINDEER[0].x + 12, REINDEER[0].y - 6);
  context.stroke();
  for (let index = REINDEER.length - 1; index >= 0; index--) {
    const { x, y, phase } = REINDEER[index];
    context.save();
    context.translate(x, y + Math.sin(time * GALLOP_SPEED + phase) * 1.6);
    drawReindeer(context, time + phase, index === 0);
    context.restore();
  }
  drawSack(context);
  drawSanta(context, time);
  drawSleighBody(context);
}
