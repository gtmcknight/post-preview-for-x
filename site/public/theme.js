// One day/night switch. Night is the default (X's own look); day is the only thing remembered, under this site's
// own key (every app on taylor.fyi shares one localStorage).
const KEY = 'x-preview:theme';
const root = document.documentElement;
const button = document.querySelector('.theme');
const colour = document.querySelector('meta[name="theme-color"]');

function paint() {
  const day = root.dataset.theme === 'light';
  button.setAttribute('aria-label', day ? 'Switch to night' : 'Switch to day');
  // (an svg has no .hidden property, so the attribute itself)
  button.querySelector('.moon').toggleAttribute('hidden', !day);
  button.querySelector('.sun').toggleAttribute('hidden', day);
  colour.content = day ? '#ffffff' : '#000000';
}

button.addEventListener('click', () => {
  const day = root.dataset.theme !== 'light';
  root.classList.add('no-transition');
  if (day) root.dataset.theme = 'light';
  else delete root.dataset.theme;
  try {
    if (day) localStorage.setItem(KEY, 'light');
    else localStorage.removeItem(KEY);
  } catch { /* private window: the switch still works for this visit */ }
  paint();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-transition')));
});

paint();
