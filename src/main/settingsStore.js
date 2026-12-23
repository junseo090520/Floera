// 사용자 설정의 기본값, 검증, 파일 저장을 담당한다.
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const CHOICES = {
  weather: ['snow', 'rain', 'petals', 'leaves'],
  frameMode: ['saving', 'balanced', 'smooth'],
};
const SWITCHES = ['enabled', 'fireEnabled'];

// 단위: 눈사람은 단, 산타와 쓰레기차는 분, 나머지는 모두 퍼센트(%)
const RANGES = {
  snowIntensity: { min: 5, max: 100 },
  rainIntensity: { min: 5, max: 100 },
  petalIntensity: { min: 5, max: 100 },
  leafIntensity: { min: 5, max: 100 },
  particleSize: { min: 50, max: 200 },
  fallSpeed: { min: 50, max: 200 },
  windStrength: { min: 0, max: 100 },
  snowDepth: { min: 0, max: 100 },
  petalDepth: { min: 0, max: 100 },
  leafDepth: { min: 0, max: 100 },
  maxSnowmanTiers: { min: 2, max: 10 },
  santaInterval: { min: 1, max: 10 },
  truckInterval: { min: 1, max: 10 },
};

const DEFAULTS = {
  enabled: true,
  weather: 'snow',
  frameMode: 'balanced',
  snowIntensity: 50,
  rainIntensity: 50,
  petalIntensity: 50,
  leafIntensity: 50,
  particleSize: 100,
  fallSpeed: 100,
  windStrength: 30,
  snowDepth: 7,
  petalDepth: 7,
  leafDepth: 7,
  maxSnowmanTiers: 5,
  santaInterval: 4,
  truckInterval: 3,
  fireEnabled: false,
};

let settings = { ...DEFAULTS };

const getFilePath = () => path.join(app.getPath('userData'), 'settings.json');

// 알 수 없는 키와 잘못된 값은 버리고, 숫자는 허용 범위의 정수로 맞춘다.
function sanitize(input) {
  const result = {};
  if (input === null || typeof input !== 'object') return result;
  for (const key of SWITCHES) if (typeof input[key] === 'boolean') result[key] = input[key];
  for (const [key, options] of Object.entries(CHOICES)) if (options.includes(input[key])) result[key] = input[key];
  for (const [key, { min, max }] of Object.entries(RANGES)) {
    if (Number.isFinite(input[key])) result[key] = Math.round(Math.min(max, Math.max(min, input[key])));
  }
  return result;
}

function load() {
  try {
    settings = { ...DEFAULTS, ...sanitize(JSON.parse(fs.readFileSync(getFilePath(), 'utf8'))) };
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('설정을 읽지 못해 기본값을 사용합니다:', error);
  }
}

function update(changes) {
  settings = { ...settings, ...sanitize(changes) };
  try {
    fs.writeFileSync(getFilePath(), JSON.stringify(settings, null, 2));
  } catch (error) {
    console.error('설정을 저장하지 못했습니다:', error);
  }
  return settings;
}

const get = () => settings;

module.exports = { DEFAULTS, RANGES, load, update, get };
