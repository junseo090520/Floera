import { GIFT } from '../config.js';

const CORD_COLOR = 'rgba(250, 250, 252, 0.85)';
const CANOPY = { width: 70, height: 34, lift: 60, panels: 4 };

function drawBow(context, half, color) {
  context.fillStyle = color;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(0, 0);
    context.bezierCurveTo(side * half * 0.3, -half * 0.75, side * half * 0.95, -half * 0.6, side * half * 0.75, -half * 0.12);
    context.quadraticCurveTo(side * half * 0.5, half * 0.1, 0, 0);
    context.fill();
  }
  context.beginPath();
  context.arc(0, -half * 0.05, half * 0.17, 0, Math.PI * 2);
  context.fill();
}

// 상자의 가운데가 원점이다. opening은 뚜껑이 열린 정도(0~1)이다.
export function drawBox(context, { colors, opening }) {
  const half = GIFT.size / 2;
  const lidHeight = half * 0.5;
  context.fillStyle = colors.box;
  context.beginPath();
  context.roundRect(-half * 0.92, -half * 0.55, half * 1.84, half * 1.55, half * 0.12);
  context.fill();
  context.fillStyle = colors.ribbon;
  context.fillRect(-half * 0.17, -half * 0.55, half * 0.34, half * 1.55);
  if (opening > 0) {
    context.fillStyle = 'rgba(30, 34, 46, 0.5)';
    context.beginPath();
    context.ellipse(0, -half * 0.5, half * 0.86, half * 0.16, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.save();
  context.globalAlpha *= 1 - opening ** 3;
  context.translate(opening * half * 1.8, -half * 0.55 - Math.sin(opening * Math.PI * 0.6) * half * 3);
  context.rotate(opening * 2.2);
  context.fillStyle = colors.lid;
  context.beginPath();
  context.roundRect(-half * 1.06, -lidHeight, half * 2.12, lidHeight, half * 0.12);
  context.fill();
  context.fillStyle = colors.ribbon;
  context.fillRect(-half * 0.17, -lidHeight, half * 0.34, lidHeight);
  context.translate(0, -lidHeight);
  drawBow(context, half, colors.ribbon);
  context.restore();
}

// 캐노피 아래쪽 가운데가 원점이다.
function drawCanopy(context, colors) {
  const { width, height, panels } = CANOPY;
  const panelWidth = width / panels;
  for (let panel = 0; panel < panels; panel++) {
    const left = -width / 2 + panel * panelWidth;
    const right = left + panelWidth;
    context.fillStyle = panel % 2 ? '#fffaf5' : colors.box;
    context.beginPath();
    context.moveTo(0, -height);
    context.quadraticCurveTo(left * 1.12, -height * 0.94, left, 0);
    context.quadraticCurveTo((left + right) / 2, -height * 0.22, right, 0);
    context.quadraticCurveTo(right * 1.12, -height * 0.94, 0, -height);
    context.fill();
  }
}

// folding은 땅에 닿은 뒤 낙하산이 접힌 정도(0~1)이다. 옆으로 내려앉으며 옅어진다.
export function drawParachute(context, { colors, folding, foldDirection }) {
  const half = GIFT.size / 2;
  const settled = 1 - (1 - folding) ** 2;
  const x = foldDirection * settled * 44;
  const y = -CANOPY.lift + settled * (CANOPY.lift + half * 0.8);
  context.save();
  context.globalAlpha *= folding < 0.45 ? 1 : 1 - (folding - 0.45) / 0.55;
  context.strokeStyle = CORD_COLOR;
  context.lineWidth = 1;
  context.beginPath();
  for (const ratio of [-0.5, -0.25, 0.25, 0.5]) {
    context.moveTo(x + CANOPY.width * ratio * (1 - settled * 0.2), y);
    context.quadraticCurveTo(x * 0.6 + CANOPY.width * ratio * 0.5, y * 0.5 + settled * 8, Math.sign(ratio) * half * 0.5, -half * 0.9);
  }
  context.stroke();
  context.translate(x, y);
  context.rotate(foldDirection * settled * 0.35);
  context.scale(1 + settled * 0.12, 1 - settled * 0.78);
  drawCanopy(context, colors);
  context.restore();
}
