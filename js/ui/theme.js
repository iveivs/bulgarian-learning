/* Appearance only: independent of course state and learning progress. */
(function () {
  'use strict';
  const key = 'zdravey-theme-v1';
  const valid = value => value === 'light' || value === 'dark';
  // For a new visitor or an old "system" setting, use the device's initial theme.
  let mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  try {
    const saved = window.localStorage.getItem(key);
    if (valid(saved)) mode = saved;
  } catch { /* Storage may be unavailable in private/restricted contexts. */ }
  let toggle;
  const apply = () => {
    document.documentElement.dataset.theme = mode;
    if (toggle) {
      const label = mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }
  };
  apply(); // Before CSS loads, preventing a flash of the wrong theme.
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('#theme-control');
    if (!toggle) return;
    apply();
    toggle.addEventListener('click', () => {
      mode = mode === 'dark' ? 'light' : 'dark';
      apply();
      try { window.localStorage.setItem(key, mode); } catch { /* Theme still applies. */ }
    });
  });
})();
