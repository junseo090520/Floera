// 오른쪽을 보고 선 쓰레기차. 두 바퀴 사이의 바닥이 (0, 0)이고 위쪽이 음수이다.
import { TRUCK } from '../config.js';

const COLORS = {
  box: '#4f9d6b', boxLight: '#67b583', boxDark: '#35754d', rib: 'rgba(24, 66, 42, 0.28)', cab: '#f4efe2', cabDark: '#d5ccb6', window: '#a9d3e4', windowShine: 'rgba(255, 255, 255, 0.55)', chassis: '#3a4048', tire: '#2b2f36', hub: '#c9ced4', inside: '#1f2a25', beacon: '#ffb02e', emblem: '#f4efe2',
};
const HOPPER_TOP = -116;
const HOPPER_LIP = -64;

function fillPath(context, color, points) {
  context.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

function fillRounded(context, color, x, y, width, height, radii) {
  context.beginPath();
  context.roundRect(x, y, width, height, radii);
  context.fillStyle = color;
  context.fill();
}

// 자루보다 뒤에 보이는 투입구 안쪽
export function drawTruckBack(context) {
  fillPath(context, COLORS.inside, [[-84, HOPPER_TOP], [-118, HOPPER_TOP + 6], [-122, HOPPER_LIP + 6], [-84, HOPPER_LIP + 10]]);
}

export function drawTruckFront(context, { time, wheelAngle, press, speed }) {
  const shake = Math.sin(time * 38) * 0.5 + (speed > 0 ? Math.sin(time * 13) * 0.6 : 0);
  fillRounded(context, COLORS.chassis, -112, -32, 222, 12, 3);
  context.save();
  context.translate(0, shake);
  drawHopper(context, press);
  drawBox(context);
  drawCab(context);
  drawBeacon(context, time);
  context.restore();
  for (const x of TRUCK.wheels) drawWheel(context, x, wheelAngle);
}

// 자루를 실은 뒤에는 덮개가 내려와 눌러 담고 다시 올라간다.
function drawHopper(context, press) {
  const closed = Math.sin(press * Math.PI);
  if (closed > 0) {
    const bottom = HOPPER_TOP + 8 + (HOPPER_LIP + 4 - HOPPER_TOP - 8) * closed;
    fillPath(context, COLORS.boxDark, [[-84, HOPPER_TOP], [-119, HOPPER_TOP + 6], [-122, bottom], [-84, bottom]]);
  }
  fillPath(context, COLORS.boxDark, [[-84, HOPPER_TOP - 3], [-120, HOPPER_TOP + 4], [-121, HOPPER_TOP + 11], [-84, HOPPER_TOP + 8]]);
  fillPath(context, COLORS.box, [[-84, HOPPER_LIP - 14], [-124, HOPPER_LIP], [-121, -30], [-84, -26]]);
  fillRounded(context, '#f0c14b', -126, HOPPER_LIP - 2, 12, 5, 2);
  fillRounded(context, '#e2513f', -121, -42, 5, 9, 2);
}

function drawBox(context) {
  const gradient = context.createLinearGradient(0, -126, 0, -28);
  gradient.addColorStop(0, COLORS.boxLight);
  gradient.addColorStop(0.25, COLORS.box);
  gradient.addColorStop(1, COLORS.boxDark);
  fillRounded(context, gradient, -90, -126, 132, 100, [12, 8, 4, 4]);
  context.strokeStyle = COLORS.rib;
  context.lineWidth = 3;
  context.beginPath();
  for (const x of [-72, -52, 4, 24]) {
    context.moveTo(x, -116);
    context.lineTo(x, -36);
  }
  context.stroke();
  drawEmblem(context, -24, -78);
}

// 옆면의 잎 무늬
function drawEmblem(context, x, y) {
  context.fillStyle = COLORS.emblem;
  context.beginPath();
  context.arc(x, y, 19, 0, Math.PI * 2);
  context.fill();
  context.save();
  context.translate(x, y);
  context.rotate(0.6);
  context.fillStyle = COLORS.box;
  context.beginPath();
  context.moveTo(0, 13);
  context.bezierCurveTo(-13, 4, -9, -9, 0, -14);
  context.bezierCurveTo(9, -9, 13, 4, 0, 13);
  context.fill();
  context.strokeStyle = COLORS.emblem;
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(0, 15);
  context.lineTo(0, -8);
  context.stroke();
  context.restore();
}

function drawCab(context) {
  fillPath(context, COLORS.cabDark, [[42, -98], [50, -98], [50, -26], [42, -26]]);
  context.beginPath();
  context.moveTo(48, -26);
  context.lineTo(48, -96);
  context.quadraticCurveTo(48, -102, 54, -102);
  context.lineTo(88, -102);
  context.quadraticCurveTo(95, -102, 98, -95);
  context.lineTo(108, -64);
  context.quadraticCurveTo(114, -61, 114, -54);
  context.lineTo(114, -26);
  context.closePath();
  context.fillStyle = COLORS.cab;
  context.fill();
  drawWindow(context);
  context.strokeStyle = 'rgba(90, 80, 60, 0.35)';
  context.lineWidth = 1.4;
  context.strokeRect(57, -60, 30, 30);
  fillRounded(context, COLORS.chassis, 61, -54, 9, 3, 1.5);
  fillRounded(context, '#ffe28a', 107, -48, 8, 10, 3);
  fillRounded(context, COLORS.chassis, 100, -32, 19, 8, 3);
}

function drawWindow(context) {
  context.save();
  context.beginPath();
  context.moveTo(58, -94);
  context.lineTo(85, -94);
  context.quadraticCurveTo(90, -94, 92, -89);
  context.lineTo(99, -66);
  context.lineTo(58, -66);
  context.closePath();
  context.fillStyle = COLORS.window;
  context.fill();
  context.clip();
  // 모자를 쓴 운전사
  context.fillStyle = '#f0c49a';
  context.beginPath();
  context.arc(76, -77, 7.5, 0, Math.PI * 2);
  context.fill();
  fillRounded(context, '#e58a35', 66, -71, 20, 12, 5);
  context.fillStyle = COLORS.boxDark;
  context.beginPath();
  context.arc(76, -79, 7.8, Math.PI, 0);
  context.fill();
  fillRounded(context, COLORS.boxDark, 76, -80, 13, 2.6, 1.3);
  context.fillStyle = '#2b2f36';
  context.beginPath();
  context.arc(80, -75.5, 1.1, 0, Math.PI * 2);
  context.fill();
  fillPath(context, COLORS.windowShine, [[59, -94], [65, -94], [59, -78]]);
  context.restore();
}

function drawBeacon(context, time) {
  const glow = Math.max(0, Math.sin(time * 7));
  if (glow > 0) {
    const light = context.createRadialGradient(66, -106, 0, 66, -106, 22);
    light.addColorStop(0, `rgba(255, 190, 70, ${0.65 * glow})`);
    light.addColorStop(1, 'rgba(255, 170, 40, 0)');
    context.fillStyle = light;
    context.fillRect(44, -128, 44, 44);
  }
  fillRounded(context, COLORS.beacon, 61, -110, 10, 8, [5, 5, 1, 1]);
}

function drawWheel(context, x, angle) {
  const radius = TRUCK.wheelRadius;
  context.fillStyle = 'rgba(20, 24, 30, 0.55)';
  context.beginPath();
  context.arc(x, -radius - 2, radius + 4, Math.PI, 0);
  context.fill();
  context.save();
  context.translate(x, -radius);
  context.rotate(angle);
  context.fillStyle = COLORS.tire;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = COLORS.hub;
  context.beginPath();
  context.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = COLORS.chassis;
  for (let bolt = 0; bolt < 5; bolt++) {
    const direction = (bolt / 5) * Math.PI * 2;
    context.beginPath();
    context.arc(Math.cos(direction) * radius * 0.3, Math.sin(direction) * radius * 0.3, 1.7, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}
