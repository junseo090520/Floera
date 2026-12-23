// 렌더링과 물리의 조정값. 길이는 CSS 픽셀, 시간은 초 단위이다.

export const FRAME = {
  // 자주 바뀌면 그때마다 끊겨 보이므로 단계마다 두 가지까지만 쓴다. 실제 횟수는 화면 주사율의 약수에 맞춰진다.
  // 설정에서 고르는 단계. restFps와 restResolution은 배터리를 쓸 때의 값이고,
  // restFps는 다른 창을 쓰고 있어 바탕화면이 일부만 보일 때도 쓴다.
  // 해상도는 화면 배율에 곱하며, 배율이 1보다 낮아지지는 않는다.
  modes: {
    saving: { fps: 30, restFps: 30, resolution: 0.75, restResolution: 0.75 },
    balanced: { fps: 50, restFps: 36, resolution: 1, restResolution: 0.75 },
    smooth: { fps: 75, restFps: 75, resolution: 1, restResolution: 1 },
  },
  // 무언가를 끌고 있을 때는 어느 단계든 이만큼은 그린다.
  holdingFps: 50,
  refreshSamples: 30,
  refreshQuantile: 0.15,
  // 그릴 때보다 화면 주기의 이 비율만큼 먼저 깨어난다.
  wakeMargin: 0.35,
  minSleepMs: 4,
  maxStep: 0.05,
};

// 느린 PC에서 끊기지 않게 스스로 부담을 줄이는 기준
export const GUARD = {
  // 단계마다 초당 횟수의 상한, 해상도 비율, 내리는 양의 비율
  levels: [
    { maxFps: Infinity, resolution: 1, amount: 1 },
    { maxFps: Infinity, resolution: 0.75, amount: 1 },
    { maxFps: 36, resolution: 0.75, amount: 0.8 },
    { maxFps: 30, resolution: 0.6, amount: 0.6 },
    { maxFps: 24, resolution: 0.5, amount: 0.4 },
  ],
  // 배율이 낮은 화면에서도 이보다 더 흐리게 하지는 않는다.
  minRatio: 0.6,
  // 목표 간격보다 이 배율 넘게 걸리면 늦은 장면으로 센다.
  lateRatio: 1.35,
  windowSeconds: 1.5,
  busyShare: 0.15,
  calmShare: 0.03,
  settleSeconds: 1.2,
  recoverySeconds: 60,
  maxRecoverySeconds: 960,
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
  // 눈 언덕의 높낮이 차이
  unevenRatio: 0.34,
  maxUnevenness: 38,
  maxSlope: 0.35,
  depositRadius: 40,
  smoothRate: 4,
  grabMargin: 6,
  minGrabHeight: 3,
  // 눈이 높이 쌓여도 바탕화면 클릭을 막지 않도록 표면 가까이에서만 눈을 잡는다.
  grabDepth: 72,
  minErosionHeight: 18,
  // 눈을 건드린 뒤 이 시간 동안은 매 프레임 다시 그린다.
  disturbedSeconds: 0.6,
};

export const ICON = {
  columnWidth: 2,
  maxHeight: 9,
  maxSlope: 0.8,
  depositRadius: 12,
  smoothRate: 0.5,
  slideChance: 0.25,
  // 아이콘을 옮길 때 함께 따라가는 눈의 비율
  carriedRatio: 0.7,
  // Windows가 알려 주는 아이콘 영역에는 그림 둘레의 여백이 포함되어 있다.
  topInset: 4,
  sideInset: 1.5,
};

// 다른 창의 위쪽 테두리에 쌓이는 눈
export const WINDOW = {
  columnWidth: 4,
  maxHeight: 18,
  maxSlope: 0.7,
  depositRadius: 26,
  smoothRate: 0.6,
  // 양 끝에서 이만큼에 걸쳐 둥글게 얇아진다.
  edgeWidth: 24,
  unevenRatio: 0.4,
  // 창의 둥근 모서리를 피한다.
  sideInset: 5,
  // 창을 1px 옮길 때마다 떨어지는 눈의 비율과, 한 번에 떨어지는 최대 비율
  shedPerPixel: 0.0014,
  maxShed: 0.5,
  // 떨어지는 눈송이 하나가 가져가는 면적
  areaPerFlake: 45,
  maxFlakesPerMove: 8,
  maxFlakesOnClose: 70,
  // 한 프레임에 이보다 빠르게 움직이면 위에 있던 것이 미끄러져 떨어진다.
  slipDistance: 70,
  // 창이 움직인 뒤 이 시간 동안은 눈이 잘 따라붙게 자주 그린다.
  followSeconds: 0.5,
  repaintStep: 0.8,
};

export const SURFACE = {
  relaxRate: 14,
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
  // 부서진 눈이 바닥에 스르르 쌓이는 시간
  pourSeconds: 0.9,
  // 퍼지는 폭. 눈덩이 반지름에 대한 비율이다.
  pourSpread: 2,
  cursorPush: 0.5,
  meltPerSecond: 0.6,
  sinkRatio: 0.18,
  // 창이나 아이콘 위에서는 구르지 않고 곧 멈춘다.
  perchFriction: 5,
  // 이보다 살살 놓으면 굴러떨어지지 않고 놓은 자리에 머문다.
  gentleSpeed: 260,
  // 창과 아이콘 위의 눈을 잡을 수 있는 최소 두께와, 눈 위쪽의 여유
  minPerchSnow: 1.5,
  perchGrabMargin: 5,
  // 받침이 없어져 떨어질 때의 최대 속도. breakSpeed보다 느려서 부서지지 않는다.
  softFallSpeed: 780,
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
  // 장신구를 두르는 목의 높이. 목 위 눈덩이의 중심에서 아래로 잰 비율이다.
  neckHeight: 0.85,
  // 장신구를 이 배율의 반지름 안에 놓으면 입혀진다.
  dressReach: 1.3,
  // 모자를 눌러도 잡히는 범위. 머리 중심에서 위로 떨어진 거리와 크기를 머리 반지름에 대한 비율로 나타낸다.
  hatOffset: 1.1,
  hatRadius: 0.75,
  settleRate: 11,
  detailDuration: 0.6,
  slideFriction: 6,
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
  // 쌓인 눈을 파내는 원의 크기. 가만히 있으면 커지고, 움직이면 작아진다.
  minBurnRadius: 13,
  burnGrowth: 13,
  burnShrinkPerPixel: 0.3,
  burnCoolDown: 60,
  maxCarveSteps: 24,
  iconMeltSpeed: 16,
  ballMeltSpeed: 16,
  minTierRadius: 4,
};

// 눈 속에 생긴 빈 공간과 무너짐
export const CAVITY = {
  // 이 폭까지는 천장이 꺼지지 않고 버틴다.
  supportedSpan: 26,
  // 불이 녹이는 동안 위의 눈이 꺼지는 속도
  sagSpeed: 26,
  fullSagThickness: 40,
  // 천장이 이보다 얇아지면 통째로 무너진다.
  roofThickness: 14,
  // 불이 떠난 뒤 이만큼 지나면 위의 눈이 무너져 빈 공간을 메운다.
  heatSeconds: 0.12,
  collapseDelay: 0.35,
  gravity: 330,
  minThickness: 1.5,
  smoothRate: 7,
  puffSpeed: 70,
  puffChance: 0.5,
  debrisPerPixel: 0.35,
  maxDebris: 160,
  debrisGravity: 620,
  minDebrisRadius: 1.4,
  maxDebrisRadius: 4.2,
};

export const PAINT = {
  topColor: '#fdfeff',
  bottomColor: '#d6e2f0',
  // 표면을 따라 깊어지는 음영. [깊이, 색]
  layers: [
    [7, 'rgba(176, 200, 228, 0.13)'],
    [18, 'rgba(164, 190, 222, 0.11)'],
    [38, 'rgba(150, 178, 214, 0.1)'],
    [80, 'rgba(140, 170, 208, 0.08)'],
  ],
  slopeColor: 'rgba(138, 170, 210, 0.1)',
  slopeReach: 3,
  shadedSlope: 0.05,
  cavityShade: 'rgba(116, 150, 194, 0.16)',
  minVisiblePeak: 0.4,
  minVisibleCavity: 3,
  fluffSpacing: 3,
  minFluff: 5,
  maxFluff: 9,
  capFluffStep: 3,
  // 그려 둔 눈과 실제 높이가 이만큼 달라지면 다시 그린다.
  repaintStep: 0.4,
  // 높이가 이만큼 여유 있게 캔버스를 잡는다.
  canvasHeadroom: 80,
};

export const SNOWMAN_LOOK = {
  coalColor: '#2a2e38',
  noseColor: '#f58a3c',
  armColor: '#7a5540',
  cheekColor: 'rgba(255, 138, 150, 0.5)',
  blinkInterval: 4.3,
  blinkDuration: 0.22,
};

export const SANTA = {
  // 처음 오기까지의 시간(초). 바탕화면이 보이는 동안에만 시간이 흐른다.
  minFirstWait: 40,
  maxFirstWait: 90,
  // 그다음부터는 설정한 간격에서 이 비율만큼 앞뒤로 달라진다.
  waitVariation: 0.3,
  retryWait: 30,
  // 하늘이 이보다 좁으면 오지 않는다.
  minClearance: 280,
  minAltitude: 62,
  // 쌓인 눈에서 이만큼은 떨어져서 난다.
  snowMargin: 190,
  // 화면을 가로지르는 동안 오르내리는 최대 높이
  maxClimb: 160,
  // 선물을 떨어뜨리는 곳. 화면 폭에 대한 비율이다.
  minDrop: 0.06,
  maxDrop: 0.94,
  speed: 135,
  scale: 1.1,
  length: 220,
  bob: 9,
  maxTilt: 0.05,
  sparklesPerSecond: 26,
  sparkleColor: '#ffe9a8',
};

export const GIFT = {
  size: 34,
  itemSize: 24,
  grabRadius: 24,
  clickTolerance: 5,
  maxCount: 8,
  descentSpeed: 48,
  windFactor: 0.35,
  maxSwing: 0.13,
  swingPivot: 75,
  foldSeconds: 2.2,
  gravity: 900,
  popSpeed: 330,
  lidSeconds: 0.7,
  emptyBoxSeconds: 3,
  fadeSeconds: 0.8,
  wiggleInterval: 4,
  confettiColors: ['#ffd76a', '#f27d7d', '#7db8f0', '#8fd6a4', '#ffffff'],
};

// 꽃잎과 나뭇잎에 공통인 값
export const FOLIAGE = {
  airDrag: 2.2,
  // 흔들림에 따라 떨어지는 속도가 평균에서 앞뒤로 달라지는 비율
  hover: 0.4,
  iconLandingChance: 0.5,
  minRestSeconds: 12,
  maxRestSeconds: 26,
  // 제철이 아닌 잎은 이 안에 사라진다.
  offSeasonMinSeconds: 3,
  offSeasonMaxSeconds: 6,
  fadeSeconds: 2.5,
  maxResting: 400,
  // 내려앉는 동안 미끄러지고 돌다가 멈춘다.
  settleSeconds: 1.1,
  settleRate: 3.2,
  slideFriction: 4.5,
  slideRatio: 0.8,
  settleSpin: 1.6,
  // 누운 잎이 얼마나 납작해 보이는지. 더미 위에서는 기울기가 제각각이다.
  minFlatness: 0.45,
  maxFlatness: 0.85,
  minFacing: 0.16,
  // 커서가 빠르게 스치면 내려앉은 잎이 다시 떠오르는 속도
  minBlowSpeed: 60,
  maxBlowSpeed: 190,
};

// 쌓인 잎 더미
export const PILE = {
  columnWidth: 4,
  maxHeight: 0,
  unevenRatio: 0.4,
  maxUnevenness: 46,
  maxSlope: 0.55,
  depositRadius: 44,
  smoothRate: 1.2,
  // 얇게 깔린 잎도 보이는 만큼은 담을 수 있게 한다.
  minGrabHeight: 1.5,
  // 이보다 낮으면 다 치워진 자리로 보고 남은 잎을 지운다.
  emptyHeight: 0.05,
  // 계절이 바뀌면 이 시간 동안 옅어지다 사라진다.
  fadeSeconds: 2.5,
  // 커서가 빠르게 스치면 표면의 잎이 이만큼 날린다.
  blownPerSecond: 45,
  blownDepth: 1.6,
  blownRadius: 18,
  burnSpeed: 170,
  restoreLayer: 1.5,
  tileCoverage: 2.6,
  shadeDepths: [14, 34, 70, 130],
  // 아래는 잎의 평균 반지름에 대한 비율이다.
  coverSpacing: 0.62,
  coverReach: 0.75,
  coverGap: 0.35,
  erosionStep: 0.25,
  bodyInset: 0.35,
  // 걷어 낼 때 다시 그리는 깊이와 양옆의 여유
  redrawDepth: 0.5,
  redrawMargin: 5,
  // 자리마다 기억해 두는, 표면에 가까운 잎의 수
  leavesPerSlot: 4,
  minLeavesPerSlot: 2,
  fillerSeconds: 0.7,
  // 자리 잡은 잎을 모아서 한꺼번에 더미에 합치는 간격
  refreshSeconds: 1.2,
  // 더미를 나누는 조각의 폭(화면의 실제 픽셀)
  stripPixels: 480,
  // 잎이 줄기까지 닿는 범위. 반지름에 대한 비율이다.
  paintReach: 1.3,
  // 표면 위로 솟은 잎까지 화면에 옮기기 위한 여유
  overhang: 5,
};

export const SACK = {
  width: 92,
  height: 92,
  mouthHeight: 78,
  minScale: 0.6,
  maxCount: 8,
  gatherSeconds: 1.3,
  appearSeconds: 0.28,
  gatherRadius: 150,
  // 더블클릭한 자리에서 덜어 내는 잎의 깊이와, 자루가 가득 차는 면적
  gatherDepth: 90,
  fullArea: 7000,
  sinkDepth: 12,
  heapHeight: 19,
  // 담기는 잎은 아래층부터 차례로 놓인다.
  heapLayers: 7,
  heapCoverage: 2400,
  // 이보다 나중에 놓인 잎이 있으면 그늘진 색으로 그린다. (전체에 대한 비율)
  heapShadeDepth: 0.3,
  minFlight: 0.6,
  maxFlight: 1,
  minArc: 50,
  maxArc: 130,
  // 날아온 잎이 자루 앞면 뒤로 들어가기 시작하는 때 (0~1)
  enterAt: 0.72,
  dragStiffness: 18,
  gravity: 1500,
  friction: 7,
  maxThrowSpeed: 1100,
  separateRate: 5,
  pourSpread: 190,
  minPourSpeed: 80,
  maxPourSpeed: 330,
  emptySeconds: 0.45,
};

// 자루를 거두어 가는 쓰레기차. 위치는 두 바퀴 사이의 바닥을 기준으로, 앞쪽과 아래쪽이 양수이다.
export const TRUCK = {
  length: 244,
  wheels: [-62, 76],
  wheelRadius: 18,
  sinkDepth: 9,
  minClearance: 190,
  maxSpeed: 210,
  acceleration: 150,
  braking: 130,
  crawlSpeed: 6,
  // 뒤쪽에 남은 것을 가지러 차를 돌리는 시간과, 한 번 왔을 때 돌릴 수 있는 횟수
  turnSeconds: 0.9,
  maxTurns: 6,
  // 돌리는 동안 옆에서 보이는 차의 가장 좁은 폭 (비율)
  minTurnWidth: 0.14,
  stopTolerance: 1.5,
  suspension: 7,
  // 멈췄을 때 투입구와 자루 가운데 사이의 거리
  pickupGap: 48,
  // 이 거리 안에 모인 자루는 한 번 멈춰서 모두 나른다.
  collectSpan: 460,
  reachMargin: 40,
  door: { x: 72, y: -24 },
  // 자루를 던져 넣을 때 사람이 서는 자리
  tossX: -166,
  loadSeconds: 0.75,
  // 투입구 위까지 날아가는 시간의 비율. 나머지는 안으로 떨어지는 시간이다.
  liftRatio: 0.6,
  liftArc: 22,
  hopper: { x: -103, lipY: -66, floorY: -32, lipScale: 0.52, floorScale: 0.34 },
  pressSeconds: 0.9,
  kickedPerSecond: 14,
};

// 자루를 나르는 사람들. 길이는 발밑을 기준으로 한다.
export const CREW = {
  // 한곳에 모인 자루가 이만큼이면 운전사도 내린다.
  sacksForTwo: 2,
  exitDelay: 0.7,
  exitSeconds: 0.5,
  hopHeight: 9,
  walkSpeed: 135,
  carrySpeed: 95,
  // 한 걸음의 길이
  stride: 13,
  footing: 14,
  sinkDepth: 5,
  spacing: 24,
  liftSeconds: 0.8,
  // 허리를 숙여 자루를 잡는 때 (0~1)
  gripAt: 0.4,
  // 자루를 품에 안아 자루가 앞에 보이는 때 (0~1)
  embraceAt: 0.72,
  // 자루 옆에 서는 거리. 자루 폭의 절반에 대한 비율이다.
  gripDistance: 1.05,
  tossSeconds: 0.55,
  releaseAt: 0.45,
  // 자루는 들어 올리면서 이 크기로 줄어든다.
  carryScale: 0.55,
  accessoryFit: 1.5,
  hold: { x: 24, y: -20 },
  raise: { x: 6, y: 26 },
  bowAngle: 0.75,
  leanAngle: 0.1,
};

export const PETAL = {
  shape: 'petal',
  weather: 'petals',
  intensitySetting: 'petalIntensity',
  depthSetting: 'petalDepth',
  depositPerRadiusSquared: 1.2,
  pile: { base: '#eba3ba', tileShade: 'rgba(206, 92, 132, 0.2)', shade: 'rgba(176, 62, 106, 0.1)' },
  perMegapixel: 150,
  maxCount: 600,
  minRadius: 5,
  maxRadius: 9.5,
  minFallSpeed: 36,
  maxFallSpeed: 74,
  swaySpeed: 38,
  minSwayRate: 0.9,
  maxSwayRate: 2,
  rock: 1.1,
  maxSpin: 0.9,
  minFlipRate: 0.8,
  maxFlipRate: 2.6,
  palettes: [
    { light: '#fff1f5', deep: '#f7b3c8', edge: 'rgba(232, 138, 168, 0.55)' },
    { light: '#ffe3ec', deep: '#f39ab6', edge: 'rgba(222, 116, 152, 0.55)' },
    { light: '#ffd3e1', deep: '#ee86a8', edge: 'rgba(212, 98, 138, 0.55)' },
  ],
};

export const LEAF = {
  shape: 'maple',
  weather: 'leaves',
  intensitySetting: 'leafIntensity',
  depthSetting: 'leafDepth',
  depositPerRadiusSquared: 0.45,
  pile: { base: '#a8431f', tileShade: 'rgba(72, 20, 8, 0.3)', shade: 'rgba(58, 16, 8, 0.15)' },
  perMegapixel: 70,
  maxCount: 300,
  minRadius: 10,
  maxRadius: 19,
  minFallSpeed: 46,
  maxFallSpeed: 92,
  swaySpeed: 56,
  minSwayRate: 0.8,
  maxSwayRate: 1.6,
  rock: 1.3,
  maxSpin: 0.7,
  minFlipRate: 0.5,
  maxFlipRate: 1.7,
  palettes: [
    { light: '#ef6a3a', deep: '#c2301f', vein: 'rgba(120, 22, 14, 0.5)' },
    { light: '#f7a03c', deep: '#e0661c', vein: 'rgba(150, 62, 12, 0.5)' },
    { light: '#fbd25a', deep: '#eca023', vein: 'rgba(160, 96, 14, 0.5)' },
    { light: '#d9482f', deep: '#94201f', vein: 'rgba(84, 12, 14, 0.5)' },
  ],
};
