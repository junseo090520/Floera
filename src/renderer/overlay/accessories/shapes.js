// 장신구 그림에서 함께 쓰는 색과 도형

export const PALETTES = [
  { main: '#dd5a5f', shade: '#c2484f', light: '#fbe9dd' },
  { main: '#4a86c5', shade: '#386da6', light: '#e8f1fa' },
  { main: '#4f9d74', shade: '#3e835f', light: '#eaf5ec' },
  { main: '#e3a33c', shade: '#c78828', light: '#fdf3df' },
  { main: '#8f74c4', shade: '#755ba9', light: '#f0eafa' },
];
export const GOLD = { main: '#f0bd45', shade: '#d09a2b', light: '#ffe9a6' };
export const DARK = '#2a2e38';

export function fillEllipse(context, x, y, radiusX, radiusY, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

export function fillPolygon(context, points) {
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.closePath();
  context.fill();
}

export function fillRoundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

export function drawPompom(context, x, y, radius) {
  context.fillStyle = '#fffaf5';
  fillEllipse(context, x, y, radius, radius * 0.95);
  context.fillStyle = '#eed9cd';
  fillEllipse(context, x + radius * 0.27, y + radius * 0.27, radius * 0.58, radius * 0.5);
}
