// 머리에 쓰는 장신구. 머리의 중심이 원점이고 길이는 머리 반지름(r)에 비례한다.
import { DARK, fillEllipse, fillPolygon, fillRoundRect, drawPompom, GOLD } from './shapes.js';

function drawBrim(context, r, color) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(-r * 0.84, -r * 0.76, r * 1.68, r * 0.27, r * 0.13);
  context.fill();
}

export function drawBeanie(context, r, colors) {
  context.rotate(-0.14);
  context.fillStyle = colors.main;
  context.beginPath();
  context.moveTo(-r * 0.74, -r * 0.6);
  context.bezierCurveTo(-r * 0.7, -r * 1.42, r * 0.7, -r * 1.42, r * 0.74, -r * 0.6);
  context.closePath();
  context.fill();
  context.fillStyle = colors.shade;
  context.beginPath();
  context.moveTo(r * 0.3, -r * 0.6);
  context.bezierCurveTo(r * 0.42, -r * 0.95, r * 0.3, -r * 1.16, r * 0.16, -r * 1.2);
  context.bezierCurveTo(r * 0.52, -r * 1.14, r * 0.72, -r * 0.9, r * 0.74, -r * 0.6);
  context.closePath();
  context.fill();
  drawBrim(context, r, colors.light);
  drawPompom(context, 0, -r * 1.27, r * 0.22);
}

// 끝이 옆으로 접혀 늘어지는 산타 모자
export function drawSantaHat(context, r, colors) {
  context.rotate(-0.08);
  context.fillStyle = colors.main;
  context.beginPath();
  context.moveTo(-r * 0.76, -r * 0.6);
  context.bezierCurveTo(-r * 0.62, -r * 1.3, -r * 0.1, -r * 1.72, r * 0.42, -r * 1.56);
  context.bezierCurveTo(r * 0.92, -r * 1.4, r * 1.12, -r * 1.02, r * 1.08, -r * 0.68);
  context.bezierCurveTo(r * 0.98, -r * 0.98, r * 0.82, -r * 1.12, r * 0.6, -r * 1.14);
  context.bezierCurveTo(r * 0.74, -r * 0.96, r * 0.76, -r * 0.78, r * 0.76, -r * 0.6);
  context.closePath();
  context.fill();
  context.strokeStyle = colors.shade;
  context.lineWidth = r * 0.06;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(r * 0.6, -r * 1.14);
  context.quadraticCurveTo(r * 0.36, -r * 1.24, r * 0.12, -r * 1.16);
  context.stroke();
  drawBrim(context, r, colors.light);
  drawPompom(context, r * 1.08, -r * 0.58, r * 0.19);
}

export function drawEarmuffs(context, r, colors) {
  context.strokeStyle = colors.shade;
  context.lineWidth = r * 0.13;
  context.beginPath();
  context.arc(0, 0, r * 1.03, Math.PI * 1.06, Math.PI * 1.94);
  context.stroke();
  for (const side of [-1, 1]) {
    context.fillStyle = colors.main;
    fillEllipse(context, side * r * 1.0, -r * 0.06, r * 0.24, r * 0.33);
    context.fillStyle = colors.light;
    fillEllipse(context, side * r * 1.03, -r * 0.1, r * 0.11, r * 0.17);
  }
}

// 거꾸로 뒤집어쓴 양동이
export function drawBucket(context, r, colors) {
  context.rotate(0.13);
  context.strokeStyle = colors.shade;
  context.lineWidth = r * 0.06;
  context.beginPath();
  context.ellipse(0, -r * 0.68, r * 0.84, r * 0.5, 0, Math.PI * 0.12, Math.PI * 0.88);
  context.stroke();
  context.fillStyle = colors.main;
  fillPolygon(context, [[-r * 0.76, -r * 0.62], [-r * 0.55, -r * 1.48], [r * 0.55, -r * 1.48], [r * 0.76, -r * 0.62]]);
  context.fillStyle = colors.shade;
  fillPolygon(context, [[r * 0.4, -r * 0.62], [r * 0.3, -r * 1.48], [r * 0.55, -r * 1.48], [r * 0.76, -r * 0.62]]);
  context.fillStyle = colors.light;
  fillPolygon(context, [[-r * 0.52, -r * 0.7], [-r * 0.39, -r * 1.36], [-r * 0.27, -r * 1.36], [-r * 0.35, -r * 0.7]]);
  context.fillStyle = colors.shade;
  fillEllipse(context, 0, -r * 1.48, r * 0.55, r * 0.09);
  fillRoundRect(context, -r * 0.84, -r * 0.7, r * 1.68, r * 0.15, r * 0.07);
  context.fillStyle = colors.light;
  for (const side of [-1, 1]) fillEllipse(context, side * r * 0.78, -r * 0.625, r * 0.055, r * 0.055);
}

export function drawTopHat(context, r, colors) {
  context.rotate(-0.12);
  context.fillStyle = '#343a48';
  fillPolygon(context, [[-r * 0.52, -r * 0.66], [-r * 0.58, -r * 1.62], [r * 0.58, -r * 1.62], [r * 0.52, -r * 0.66]]);
  context.fillStyle = '#434a5b';
  fillEllipse(context, 0, -r * 1.62, r * 0.58, r * 0.1);
  context.fillStyle = colors.main;
  fillPolygon(context, [[-r * 0.53, -r * 0.72], [-r * 0.545, -r * 0.96], [r * 0.545, -r * 0.96], [r * 0.53, -r * 0.72]]);
  context.fillStyle = DARK;
  fillEllipse(context, 0, -r * 0.66, r * 0.92, r * 0.14);
}

export function drawCrown(context, r, colors) {
  context.rotate(-0.1);
  context.fillStyle = GOLD.main;
  fillPolygon(context, [
    [-r * 0.64, -r * 0.62], [-r * 0.72, -r * 1.24], [-r * 0.38, -r * 0.98], [0, -r * 1.42],
    [r * 0.38, -r * 0.98], [r * 0.72, -r * 1.24], [r * 0.64, -r * 0.62],
  ]);
  context.fillStyle = GOLD.shade;
  fillRoundRect(context, -r * 0.67, -r * 0.76, r * 1.34, r * 0.18, r * 0.06);
  context.fillStyle = GOLD.light;
  for (const [x, y] of [[-0.72, -1.26], [0, -1.45], [0.72, -1.26]]) fillEllipse(context, r * x, r * y, r * 0.09, r * 0.09);
  context.fillStyle = colors.main;
  fillEllipse(context, 0, -r * 0.93, r * 0.11, r * 0.13);
  for (const side of [-1, 1]) fillEllipse(context, side * r * 0.4, -r * 0.67, r * 0.055, r * 0.055);
}

export function drawPartyHat(context, r, colors) {
  context.rotate(0.12);
  const trace = () => {
    context.beginPath();
    context.moveTo(-r * 0.52, -r * 0.72);
    context.lineTo(0, -r * 1.78);
    context.lineTo(r * 0.52, -r * 0.72);
    context.quadraticCurveTo(0, -r * 0.56, -r * 0.52, -r * 0.72);
    context.closePath();
  };
  context.fillStyle = colors.main;
  trace();
  context.fill();
  context.save();
  context.clip();
  context.strokeStyle = colors.light;
  context.lineWidth = r * 0.11;
  context.beginPath();
  for (const y of [-0.62, -0.96, -1.3]) {
    context.moveTo(-r * 0.7, r * (y + 0.12));
    context.lineTo(r * 0.7, r * (y - 0.22));
  }
  context.stroke();
  context.restore();
  drawPompom(context, 0, -r * 1.8, r * 0.17);
}

// 루돌프 뿔 머리띠
export function drawAntlers(context, r, colors) {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#94643f';
  for (const side of [-1, 1]) {
    context.lineWidth = r * 0.13;
    context.beginPath();
    context.moveTo(side * r * 0.42, -r * 0.9);
    context.quadraticCurveTo(side * r * 0.5, -r * 1.3, side * r * 0.86, -r * 1.66);
    context.moveTo(side * r * 0.54, -r * 1.24);
    context.lineTo(side * r * 0.36, -r * 1.56);
    context.moveTo(side * r * 0.66, -r * 1.44);
    context.lineTo(side * r * 0.98, -r * 1.36);
    context.stroke();
  }
  context.strokeStyle = colors.main;
  context.lineWidth = r * 0.13;
  context.beginPath();
  context.arc(0, 0, r * 0.99, Math.PI * 1.13, Math.PI * 1.87);
  context.stroke();
  context.fillStyle = GOLD.main;
  for (const side of [-1, 1]) fillEllipse(context, side * r * 0.42, -r * 0.88, r * 0.1, r * 0.1);
}
