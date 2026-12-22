// 렌더링과 물리의 조정값. 길이는 CSS 픽셀, 시간은 초 단위이다.

export const FRAME = {
  activeFps: 60,
  backgroundFps: 30,
  toleranceMs: 2,
  maxStep: 0.05,
};

export const WIND = {
  maxSpeed: 220,
  // 주기가 서로 다른 파동을 더해 반복이 드러나지 않게 한다. [진동수, 비중]
  waves: [[0.07, 0.55], [0.19, 0.3], [0.53, 0.15]],
};

export const SNOW = {
  flakesPerMegapixel: 380,
  maxFlakes: 1500,
  maxLooseFlakes: 500,
  minRadius: 1.2,
  maxRadius: 4,
  minFallSpeed: 32,
  maxFallSpeed: 100,
  swaySpeed: 16,
  airDrag: 1.8,
  gravity: 260,
  iconLandingChance: 0.6,
  depositPerRadiusSquared: 2.6,
};

export const RAIN = {
  dropsPerMegapixel: 260,
  maxDrops: 1200,
  minSpeed: 750,
  maxSpeed: 1250,
  minLength: 9,
  maxLength: 24,
  depthLevels: 3,
  maxSplashes: 240,
  splashGravity: 620,
  splashLifetime: 0.35,
  meltPerDrop: 1.6,
};

export const CURSOR = {
  radius: 55,
  fastRadius: 130,
  fastSpeed: 1600,
  maxSpeed: 3500,
  pushForce: 700,
  dragForce: 5,
  idleAfter: 0.08,
  scatterSpeed: 350,
  scatterRadius: 26,
  scatterRate: 26,
};

export const FLOOR = {
  columnWidth: 4,
  // 적설 한계의 기준값. 실제 한계는 설정에 따라 바뀌고, 한계가 높을수록 더 빨리 쌓인다.
  maxHeight: 72,
  maxUnevenness: 20,
  maxSlope: 0.35,
  depositRadius: 40,
  grabMargin: 6,
  minGrabHeight: 3,
  // 눈이 높이 쌓여도 바탕화면 클릭을 막지 않도록 표면 가까이에서만 눈을 잡는다.
  grabDepth: 72,
  minErosionHeight: 18,
};

export const ICON = {
  columnWidth: 2,
  maxHeight: 9,
  maxSlope: 0.8,
  depositRadius: 12,
  slideChance: 0.25,
  // Windows가 알려 주는 아이콘 영역에는 그림 둘레의 여백이 포함되어 있다.
  topInset: 4,
  sideInset: 1.5,
};

export const SURFACE = {
  relaxRate: 14,
  smoothRate: 0.5,
  meltSpeed: 0.8,
  // 설정에서 한계를 낮췄을 때 넘친 눈이 줄어드는 속도
  excessMeltRate: 1.5,
  erosionWindSpeed: 110,
  erosionPerSecond: 0.05,
};

export const BALL = {
  minRadius: 7,
  maxRadius: 46,
  maxCount: 10,
  gatherRadius: 24,
  gatherRate: 9,
  rollGatherRate: 1.2,
  pushGatherRate: 4,
  // 끌고 있는 눈덩이가 바닥에서 떨어지려면 반지름의 이 비율만큼 들어 올려야 한다.
  liftRatio: 1.2,
  maxLift: 24,
  gravity: 1500,
  bounce: 0.22,
  rollFriction: 0.9,
  dragStiffness: 18,
  maxThrowSpeed: 1800,
  breakSpeed: 950,
  slopeForce: 420,
  cursorPush: 0.5,
  rainShrinkPerSecond: 0.6,
  sinkRatio: 0.18,
};

export const SNOWMAN = {
  // 이 값보다 위쪽에서 닿아야 쌓인다. (0: 옆, 1: 바로 위)
  stackSteepness: 0.7,
  // 위 눈덩이가 아래보다 몇 배 큰지에 따라 합쳐짐 < 굴러떨어짐 < 아래가 부서짐으로 나뉜다.
  // 손으로 만든 눈덩이는 크기가 정확히 같기 어려워 5% 차이까지는 같은 크기로 본다.
  maxStackRatio: 1.05,
  crushRatio: 1.6,
  rollOffSpeed: 130,
  crushSlowdown: 0.4,
  neckRatio: 0.68,
  settleRate: 11,
  detailDuration: 0.6,
  slideFriction: 6,
  coalColor: '#2b3036',
  noseColor: '#ee8434',
  armColor: '#6b4a35',
};

export const FIRE = {
  radius: 42,
  // 불꽃은 위로 솟으므로 열의 중심을 커서보다 조금 위에 둔다.
  heatOffsetY: 14,
  flakeMeltRatio: 0.8,
  flamesPerSecond: 130,
  maxFlames: 120,
  spread: 6,
  minRise: 70,
  maxRise: 150,
  inheritedSpeed: 0.12,
  minSize: 22,
  maxSize: 38,
  minLife: 0.28,
  maxLife: 0.6,
  steamPerSecond: 22,
  snowMeltSpeed: 90,
  // 불이 눈 속 깊이 있을수록 위쪽 눈을 더 빨리 녹인다.
  buriedMeltRate: 4,
  iconMeltSpeed: 16,
  ballMeltSpeed: 16,
  minTierRadius: 4,
};
