import { randomBetween } from './random.js';

// 눈사람 장신구. 모든 그림은 머리(장갑은 바로 아래 단)의 중심이 원점이고, 길이는 반지름(r)에 비례한다.

const PALETTES = [
  { main: '#dd5a5f', shade: '#c2484f', light: '#fbe9dd' },
  { main: '#4a86c5', shade: '#386da6', light: '#e8f1fa' },
  { main: '#4f9d74', shade: '#3e835f', light: '#eaf5ec' },
  { main: '#e3a33c', shade: '#c78828', light: '#fdf3df' },
];
const SANTA_PALETTE = { main: '#d6404a', shade: '#b8323c', light: '#fffaf5' };

function fillEllipse(context, x, y, radiusX, radiusY, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fill();
}

function drawPompom(context, x, y, radius) {
  context.fillStyle = '#fffaf5';
  fillEllipse(context, x, y, radius, radius * 0.95);
  context.fillStyle = '#eed9cd';
  fillEllipse(context, x + radius * 0.27, y + radius * 0.27, radius * 0.58, radius * 0.5);
}

function drawBrim(context, r, color) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(-r * 0.84, -r * 0.76, r * 1.68, r * 0.27, r * 0.13);
  context.fill();
}

function drawBeanie(context, r, colors) {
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
function drawSantaHat(context, r, colors) {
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

function drawEarmuffs(context, r, colors) {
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

function traceScarfWrap(context, r) {
  context.beginPath();
  context.moveTo(-r * 0.78, r * 0.56);
  context.quadraticCurveTo(0, r * 1.02, r * 0.78, r * 0.56);
  context.quadraticCurveTo(r * 0.96, r * 0.72, r * 0.8, r * 0.86);
  context.quadraticCurveTo(0, r * 1.34, -r * 0.8, r * 0.86);
  context.quadraticCurveTo(-r * 0.96, r * 0.72, -r * 0.78, r * 0.56);
  context.closePath();
}

function drawScarf(context, r, colors) {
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

function drawBowTie(context, r, colors) {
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

// 손목이 원점인 장갑 한 짝. side는 왼쪽 -1, 오른쪽 1이다.
function drawMitten(context, r, colors, side) {
  context.fillStyle = colors.main;
  fillEllipse(context, -side * r * 0.15, r * 0.01, r * 0.09, r * 0.13, -side * 0.6);
  fillEllipse(context, 0, -r * 0.03, r * 0.16, r * 0.2);
  context.fillStyle = colors.light;
  context.beginPath();
  context.roundRect(-r * 0.14, r * 0.1, r * 0.28, r * 0.1, r * 0.05);
  context.fill();
}

function drawMittens(context, r, colors) {
  for (const side of [-1, 1]) {
    context.save();
    context.translate(side * r * 1.42, -r * 0.76);
    context.rotate(side * 0.5);
    drawMitten(context, r, colors, side);
    context.restore();
  }
}

function drawMittenPair(context, r, colors) {
  for (const side of [-1, 1]) {
    context.save();
    context.translate(side * r * 0.22, 0);
    context.rotate(side * 0.2);
    drawMitten(context, r, colors, side);
    context.restore();
  }
}

// slot이 같은 장신구는 하나만 착용할 수 있다.
// item은 바닥에 놓였을 때의 그림 중심(centerX, centerY)과 크기 비율이다.
const KINDS = {
  beanie: { slot: 'head', draw: drawBeanie, item: { centerY: -0.95, scale: 1 } },
  santaHat: { slot: 'head', draw: drawSantaHat, palettes: [SANTA_PALETTE], item: { centerX: 0.1, centerY: -1.05, scale: 0.95 } },
  earmuffs: { slot: 'head', draw: drawEarmuffs, item: { centerY: -0.4, scale: 0.72 } },
  scarf: { slot: 'neck', draw: drawScarf, item: { centerY: 1.02, scale: 1 } },
  bowTie: { slot: 'neck', draw: drawBowTie, item: { centerY: 0.94, scale: 1.25 } },
  mittens: { slot: 'hands', draw: drawMittens, drawItem: drawMittenPair, item: { centerY: 0, scale: 2 } },
};

export const ACCESSORY_KINDS = Object.keys(KINDS);

export function createAccessory(kind) {
  const palettes = KINDS[kind].palettes ?? PALETTES;
  return { kind, colors: palettes[Math.floor(randomBetween(0, palettes.length))] };
}

export const getSlot = ({ kind }) => KINDS[kind].slot;

export function drawWorn(context, accessory, radius) {
  if (!accessory) return;
  context.save();
  KINDS[accessory.kind].draw(context, radius, accessory.colors);
  context.restore();
}

// 원점을 중심으로 장신구만 그린다.
export function drawItem(context, accessory, size) {
  const { draw, drawItem: drawAlone = draw, item } = KINDS[accessory.kind];
  const radius = size * item.scale;
  context.save();
  context.translate(-(item.centerX ?? 0) * radius, -item.centerY * radius);
  drawAlone(context, radius, accessory.colors);
  context.restore();
}
