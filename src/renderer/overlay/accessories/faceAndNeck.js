// 얼굴과 목에 하는 장신구. 머리의 중심이 원점이고 길이는 머리 반지름(r)에 비례한다.
import { DARK, fillEllipse, fillRoundRect, GOLD } from './shapes.js';

const EYE_X = 0.36;

function drawFrameArms(context, r) {
  context.beginPath();
  for (const side of [-1, 1]) {
    context.moveTo(side * r * 0.6, 0);
    context.lineTo(side * r * 0.95, -r * 0.08);
  }
  context.moveTo(-r * 0.13, -r * 0.02);
  context.quadraticCurveTo(0, -r * 0.1, r * 0.13, -r * 0.02);
  context.stroke();
}

export function drawGlasses(context, r, colors) {
  context.strokeStyle = colors.shade;
  context.lineWidth = Math.max(1, r * 0.065);
  context.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (const side of [-1, 1]) {
    fillEllipse(context, side * r * EYE_X, r * 0.02, r * 0.25, r * 0.25);
    context.stroke();
  }
  drawFrameArms(context, r);
}

export function drawSunglasses(context, r, colors) {
  context.strokeStyle = colors.main;
  context.lineWidth = Math.max(1, r * 0.06);
  drawFrameArms(context, r);
  for (const side of [-1, 1]) {
    context.fillStyle = DARK;
    context.beginPath();
    context.roundRect(side * r * EYE_X - r * 0.26, -r * 0.18, r * 0.52, r * 0.4, [r * 0.08, r * 0.08, r * 0.2, r * 0.2]);
    context.fill();
    context.stroke();
    context.fillStyle = 'rgba(255, 255, 255, 0.4)';
    fillEllipse(context, side * r * EYE_X - r * 0.1, -r * 0.05, r * 0.05, r * 0.1, 0.6);
  }
}

function traceScarfWrap(context, r) {
  context.beginPath();
  context.moveTo(-r * 0.78, r * 0.56);
  context.quadraticCurveTo(0, r * 1.02, r * 0.78, r * 0.56);
  context.quadraticCurveTo(r * 0.96, r * 0.72, r * 0.8, r * 0.86);
  context.quadraticCurveTo(0, r * 1.34, -r * 0.8, r * 0.86);
  context.quadraticCurveTo(-r * 0.96, r * 0.72, -r * 0.78, r * 0.56);
  context.closePath();
}

export function drawScarf(context, r, colors) {
  context.save();
  context.translate(r * 0.42, r * 0.96);
  context.rotate(-0.16);
  context.fillStyle = colors.shade;
  context.beginPath();
  context.roundRect(-r * 0.15, 0, r * 0.32, r * 0.66, r * 0.07);
  context.fill();
  context.fillStyle = colors.light;
  context.fillRect(-r * 0.15, r * 0.38, r * 0.32, r * 0.1);
  context.restore();
  context.fillStyle = colors.main;
  traceScarfWrap(context, r);
  context.fill();
  context.save();
  context.clip();
  context.strokeStyle = colors.light;
  context.lineWidth = r * 0.09;
  context.beginPath();
  for (const x of [-0.56, -0.2, 0.16, 0.52]) {
    context.moveTo(r * (x + 0.06), r * 0.5);
    context.lineTo(r * (x - 0.06), r * 1.3);
  }
  context.stroke();
  context.restore();
}

export function drawBowTie(context, r, colors) {
  const y = r * 0.94;
  for (const side of [-1, 1]) {
    context.fillStyle = colors.main;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(side * r * 0.2, y - r * 0.34, side * r * 0.62, y - r * 0.4, side * r * 0.6, y - r * 0.02);
    context.bezierCurveTo(side * r * 0.62, y + r * 0.38, side * r * 0.2, y + r * 0.3, 0, y);
    context.fill();
    context.fillStyle = colors.light;
    fillEllipse(context, side * r * 0.42, y - r * 0.08, r * 0.055, r * 0.055);
    fillEllipse(context, side * r * 0.34, y + r * 0.12, r * 0.045, r * 0.045);
  }
  context.fillStyle = colors.shade;
  context.beginPath();
  context.roundRect(-r * 0.12, y - r * 0.15, r * 0.24, r * 0.3, r * 0.08);
  context.fill();
}

export function drawBell(context, r, colors) {
  context.strokeStyle = colors.main;
  context.lineWidth = r * 0.17;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-r * 0.74, r * 0.68);
  context.quadraticCurveTo(0, r * 1.18, r * 0.74, r * 0.68);
  context.stroke();
  context.fillStyle = GOLD.main;
  fillEllipse(context, 0, r * 1.12, r * 0.24, r * 0.24);
  context.fillStyle = GOLD.shade;
  fillRoundRect(context, -r * 0.24, r * 1.1, r * 0.48, r * 0.06, r * 0.03);
  context.fillStyle = DARK;
  fillEllipse(context, 0, r * 1.23, r * 0.05, r * 0.05);
  context.fillStyle = GOLD.light;
  fillEllipse(context, -r * 0.09, r * 1.0, r * 0.05, r * 0.05);
}
