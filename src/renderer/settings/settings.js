import { ScenePreview } from './preview.js';
import { setUpTabs } from './tabs.js';

const form = document.getElementById('settings');
// 효과를 꺼 두면 바꿀 수 없는 설정들
const effectOptions = [...form.querySelectorAll('[data-needs-effect]')];
const resetButton = document.getElementById('reset');
const launchAtLogin = document.getElementById('launch-at-login');
const switches = [...form.querySelectorAll('[role="switch"][name]')];
const sliders = [...form.querySelectorAll('.slider')];
const steppers = [...form.querySelectorAll('.stepper')];
const frameHint = document.getElementById('frame-hint');
const FRAME_HINTS = {
  saving: '초당 약 30번 그립니다. 배터리를 가장 적게 씁니다.',
  balanced: '초당 약 50번 그리고, 배터리로 쓸 때는 줄입니다.',
  smooth: '초당 60번 이상 그립니다. 배터리를 가장 많이 씁니다.',
};
const weatherParts = [...form.querySelectorAll('[data-weather]')];

const { settings: loaded, defaults, ranges, launchAtLogin: isLaunchedAtLogin } = await window.floera.load();
const preview = new ScenePreview(document.getElementById('preview'));

let settings = loaded;
let pendingUpdates = 0;
// 기본값으로 바꾸기 직전의 값. 다른 값을 바꾸기 전까지 되돌릴 수 있다.
let beforeReset = null;

function render() {
  for (const input of switches) input.checked = settings[input.name];
  form.elements.weather.value = settings.weather;
  form.elements.frameMode.value = settings.frameMode;
  frameHint.textContent = FRAME_HINTS[settings.frameMode];
  for (const slider of sliders) {
    const input = slider.querySelector('input');
    input.value = settings[input.name];
    slider.querySelector('output').textContent = `${settings[input.name]}%`;
  }
  for (const stepper of steppers) {
    const { name, unit } = stepper.dataset;
    const value = settings[name];
    stepper.querySelector('output').textContent = `${value}${unit}`;
    stepper.querySelector('[data-step="-1"]').disabled = value <= ranges[name].min;
    stepper.querySelector('[data-step="1"]').disabled = value >= ranges[name].max;
  }
  for (const part of weatherParts) part.hidden = !part.dataset.weather.split(' ').includes(settings.weather);
  for (const group of effectOptions) group.disabled = !settings.enabled;
  document.body.classList.toggle('is-off', !settings.enabled);
  resetButton.textContent = beforeReset ? '되돌리기' : '기본값으로';
  resetButton.disabled = !settings.enabled;
  preview.setSettings(settings);
}

// 화면을 먼저 바꾸고 저장한다. 끄는 동안 늦게 도착한 이전 값이 슬라이더를 되돌리지 않게 한다.
async function change(changes, undo = null) {
  beforeReset = undo;
  settings = { ...settings, ...changes };
  render();
  pendingUpdates += 1;
  const saved = await window.floera.update(changes);
  pendingUpdates -= 1;
  if (pendingUpdates > 0) return;
  settings = saved;
  render();
}

function readInput(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'range') return input.valueAsNumber;
  return input.value;
}

for (const slider of sliders) {
  const input = slider.querySelector('input');
  Object.assign(input, ranges[input.name]);
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', ({ target }) => {
  if (target.name) change({ [target.name]: readInput(target) });
});

for (const stepper of steppers) {
  stepper.addEventListener('click', ({ target }) => {
    const step = Number(target.dataset.step);
    if (step) change({ [stepper.dataset.name]: settings[stepper.dataset.name] + step });
  });
}

resetButton.addEventListener('click', () => {
  if (beforeReset) {
    change(beforeReset);
    return;
  }
  // 켜짐 여부와 날씨는 그대로 두고 나머지만 되돌린다.
  const { enabled, weather, ...adjustable } = defaults;
  const previous = Object.fromEntries(Object.keys(adjustable).map((name) => [name, settings[name]]));
  change(adjustable, previous);
});

launchAtLogin.addEventListener('change', async () => {
  launchAtLogin.checked = await window.floera.setLaunchAtLogin(launchAtLogin.checked);
});
document.getElementById('quit').addEventListener('click', () => window.floera.quit());

// 트레이 메뉴에서 바꾼 값도 반영한다.
window.floera.onChanged((changed) => {
  if (pendingUpdates > 0) return;
  settings = changed;
  render();
});

setUpTabs(form.querySelector('[role="tablist"]'));
launchAtLogin.checked = isLaunchedAtLogin;
render();
