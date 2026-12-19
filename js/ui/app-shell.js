import {element} from './components.js';

export function renderNavigation(root, routes, route, onNavigate) {
  root.replaceChildren();
  for (const [id, title] of Object.entries(routes)) {
    const link = element(root, 'a', title);
    link.href = '#' + id;
    link.onclick = event => onNavigate(id, event);
    if (id === route) link.setAttribute('aria-current', 'page');
  }
}

export function renderReleaseFooter(root, release) {
  root.hidden = !release;
  if (!release) {
    root.textContent = '';
    return;
  }
  const stamp = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short'
  }).format(new Date(release.updatedAt));
  root.textContent = 'Версия ' + release.version + ' · ' + stamp + ' МСК';
}
