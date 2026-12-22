const form = document.getElementById('settings');
const launchAtLogin = document.getElementById('launch-at-login');
const launchNote = document.getElementById('launch-note');
const sliders = [...form.querySelectorAll('.slider')];

function showSettings(settings) {
  for (const input of form.querySelectorAll('.switch')) input.checked = settings[input.name];
  form.elements.weather.value = settings.weather;
  for (const slider of sliders) {
    const input = slider.querySelector('input');
    input.value = settings[input.name];
    slider.querySelector('output').textContent = `${settings[input.name]}${slider.dataset.unit ?? '%'}`;
    slider.hidden = Boolean(slider.dataset.weather) && slider.dataset.weather !== settings.weather;
  }
}

function showLaunchAtLogin({ available, enabled }) {
  launchAtLogin.checked = enabled;
  launchAtLogin.disabled = !available;
  launchNote.hidden = available;
}

function readInput(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'range') return input.valueAsNumber;
  return input.value;
}

form.addEventListener('input', ({ target }) => window.floera.update({ [target.name]: readInput(target) }));
form.addEventListener('submit', (event) => event.preventDefault());
launchAtLogin.addEventListener('change', async () => {
  showLaunchAtLogin(await window.floera.setLaunchAtLogin(launchAtLogin.checked));
});
document.getElementById('quit').addEventListener('click', () => window.floera.quit());

const { settings, ranges, launchAtLogin: launchState } = await window.floera.load();
for (const [name, { min, max }] of Object.entries(ranges)) Object.assign(form.elements[name], { min, max });
showSettings(settings);
showLaunchAtLogin(launchState);
window.floera.onChanged(showSettings);
