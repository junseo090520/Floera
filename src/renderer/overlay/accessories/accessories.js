import { randomBetween } from '../random.js';
import { drawBell, drawBowTie, drawGlasses, drawScarf, drawSunglasses } from './faceAndNeck.js';
import { drawBalloon, drawBroom, drawCandyCane, drawMitten, drawMittenPair } from './hands.js';
import {
  drawAntlers, drawBeanie, drawBucket, drawCrown, drawEarmuffs, drawPartyHat, drawSantaHat, drawTopHat,
} from './headwear.js';
import { PALETTES } from './shapes.js';

const RED = PALETTES[0];
const SANTA_RED = { main: '#d6404a', shade: '#b8323c', light: '#fffaf5' };
const STEEL = { main: '#a3b4c3', shade: '#7d90a2', light: '#d3dee7' };

// 나뭇가지 팔 끝의 위치. 몸통 반지름에 대한 비율이다.
const HAND = { x: 1.42, y: -0.74 };

function drawMittens(context, r, colors) {
  for (const side of [-1, 1]) {
    context.save();
    context.translate(side * r * HAND.x, r * HAND.y);
    context.rotate(side * 0.5);
    drawMitten(context, r, colors, side);
    context.restore();
  }
}

const inRightHand = (draw) => (context, r, colors) => {
  context.translate(r * HAND.x, r * HAND.y);
  draw(context, r, colors);
};

// slot이 같은 장신구는 하나만 착용할 수 있다.
// item은 바닥에 놓였을 때의 그림 중심(centerX, centerY)과 크기 비율이다.
const KINDS = {
  beanie: { slot: 'head', draw: drawBeanie, item: { centerY: -0.95, scale: 1 } },
  santaHat: { slot: 'head', draw: drawSantaHat, palettes: [SANTA_RED], item: { centerX: 0.1, centerY: -1.05, scale: 0.95 } },
  bucket: { slot: 'head', draw: drawBucket, palettes: [STEEL, STEEL, ...PALETTES], item: { centerX: 0.13, centerY: -0.95, scale: 0.85 } },
  topHat: { slot: 'head', draw: drawTopHat, item: { centerX: -0.12, centerY: -1.1, scale: 0.9 } },
  crown: { slot: 'head', draw: drawCrown, item: { centerY: -1, scale: 0.95 } },
  partyHat: { slot: 'head', draw: drawPartyHat, item: { centerX: 0.14, centerY: -1.2, scale: 0.85 } },
  antlers: { slot: 'head', draw: drawAntlers, palettes: [RED], item: { centerY: -1.05, scale: 0.8 } },
  earmuffs: { slot: 'head', draw: drawEarmuffs, item: { centerY: -0.4, scale: 0.72 } },
  glasses: { slot: 'face', draw: drawGlasses, item: { centerY: 0, scale: 1.05 } },
  sunglasses: { slot: 'face', draw: drawSunglasses, item: { centerY: 0, scale: 1.05 } },
  scarf: { slot: 'neck', draw: drawScarf, item: { centerY: 1.02, scale: 1 } },
  bowTie: { slot: 'neck', draw: drawBowTie, item: { centerY: 0.94, scale: 1.25 } },
  bell: { slot: 'neck', draw: drawBell, item: { centerY: 1, scale: 1.05 } },
  mittens: { slot: 'hands', draw: drawMittens, drawItem: drawMittenPair, item: { centerY: 0, scale: 1.7 } },
  broom: { slot: 'held', draw: inRightHand(drawBroom), drawItem: drawBroom, item: { centerY: -0.1, scale: 0.75 } },
  candyCane: { slot: 'held', draw: inRightHand(drawCandyCane), drawItem: drawCandyCane, palettes: [RED], item: { centerX: 0.14, centerY: -0.05, scale: 0.95 } },
  balloon: { slot: 'held', draw: inRightHand(drawBalloon), drawItem: drawBalloon, item: { centerX: 0.08, centerY: -0.95, scale: 0.7 } },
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
