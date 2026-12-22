// 손에 끼거나 드는 장신구. 손목이 원점이고 길이는 몸통 반지름(r)에 비례한다.
import { fillEllipse, fillRoundRect } from './shapes.js';

// 장갑 한 짝. side는 왼쪽 -1, 오른쪽 1이다. 나뭇가지 끝을 완전히 감싸는 크기로 그린다.
export function drawMitten(context, r, colors, side) {
  context.fillStyle = colors.shade;
  fillEllipse(context, -side * r * 0.18, -r * 0.03, r * 0.11, r * 0.15, -side * 0.6);
  context.fillStyle = colors.main;
  fillEllipse(context, 0, -r * 0.09, r * 0.19, r * 0.24);
  context.fillStyle = colors.light;
  fillRoundRect(context, -r * 0.17, r * 0.07, r * 0.34, r * 0.13, r * 0.06);
}

export function drawMittenPair(context, r, colors) {
  for (const side of [-1, 1]) {
    context.save();
    context.translate(side * r * 0.25, 0);
    context.rotate(side * 0.2);
    drawMitten(context, r, colors, side);
    context.restore();
  }
}

export function drawBroom(context, r, colors) {
  context.rotate(0.12);
  context.strokeStyle = '#8a6242';
  context.lineWidth = r * 0.09;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(0, r * 1.05);
  context.lineTo(0, -r * 0.62);
  context.stroke();
  context.fillStyle = '#dcae56';
  context.beginPath();
  context.moveTo(-r * 0.1, -r * 0.6);
  context.quadraticCurveTo(-r * 0.3, -r * 0.86, -r * 0.28, -r * 1.24);
  context.lineTo(r * 0.28, -r * 1.24);
  context.quadraticCurveTo(r * 0.3, -r * 0.86, r * 0.1, -r * 0.6);
  context.closePath();
  context.fill();
  context.strokeStyle = '#b98a38';
  context.lineWidth = r * 0.035;
  context.beginPath();
  for (const x of [-0.14, 0, 0.14]) {
    context.moveTo(r * x * 0.5, -r * 0.74);
    context.lineTo(r * x, -r * 1.2);
  }
  context.stroke();
  context.fillStyle = colors.main;
  fillRoundRect(context, -r * 0.15, -r * 0.74, r * 0.3, r * 0.13, r * 0.04);
}

export function drawCandyCane(context, r, colors) {
  context.rotate(0.1);
  const trace = () => {
    context.beginPath();
    context.moveTo(0, r * 0.72);
    context.lineTo(0, -r * 0.56);
    context.arc(r * 0.25, -r * 0.56, r * 0.25, Math.PI, Math.PI * 2.05);
  };
  context.lineCap = 'round';
  context.strokeStyle = '#fffaf5';
  context.lineWidth = r * 0.17;
  trace();
  context.stroke();
  context.lineCap = 'butt';
  context.strokeStyle = colors.main;
  context.setLineDash([r * 0.13, r * 0.15]);
  trace();
  context.stroke();
}

export function drawBalloon(context, r, colors) {
  context.strokeStyle = 'rgba(250, 250, 252, 0.9)';
  context.lineWidth = Math.max(0.8, r * 0.03);
  context.beginPath();
  context.moveTo(0, r * 0.1);
  context.quadraticCurveTo(-r * 0.12, -r * 0.45, r * 0.12, -r * 0.92);
  context.stroke();
  context.translate(r * 0.16, -r * 1.48);
  context.rotate(0.08);
  context.fillStyle = colors.shade;
  context.beginPath();
  context.moveTo(-r * 0.08, r * 0.64);
  context.lineTo(r * 0.08, r * 0.64);
  context.lineTo(0, r * 0.52);
  context.fill();
  context.fillStyle = colors.main;
  fillEllipse(context, 0, 0, r * 0.47, r * 0.56);
  context.fillStyle = 'rgba(255, 255, 255, 0.45)';
  fillEllipse(context, -r * 0.17, -r * 0.22, r * 0.08, r * 0.15, 0.5);
}
