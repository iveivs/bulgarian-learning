/* Appearance only: independent of course state and learning progress. */
(function () {
  'use strict';
  const key = 'zdravey-theme-v1';
  const valid = value => ['system', 'light', 'dark'].includes(value);
  let mode = 'system';
  try {
    const saved = window.localStorage.getItem(key);
    if (valid(saved)) mode = saved;
  } catch { /* Storage may be unavailable in private/restricted contexts. */ }
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    document.documentElement.dataset.theme = mode === 'system'
      ? (system.matches ? 'dark' : 'light') : mode;
  };
  apply(); // Before CSS loads, preventing a flash of the wrong theme.
  const onSystemChange = () => { if (mode === 'system') apply(); };
  if (system.addEventListener) system.addEventListener('change', onSystemChange);
  else if (system.addListener) system.addListener(onSystemChange);
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.querySelector('#theme-control');
    if (!select) return;
    select.value = mode;
    select.addEventListener('change', () => {
      if (!valid(select.value)) return;
      mode = select.value;
      apply();
      try { window.localStorage.setItem(key, mode); } catch { /* Theme still applies. */ }
    });
  });
})();
