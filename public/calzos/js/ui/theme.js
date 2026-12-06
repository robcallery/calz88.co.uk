/** Applies the active profile's appearance settings to the document. */
import { store } from '../core/store.js';
import { media } from '../core/media.js';
import { contrastText } from '../core/util.js';

let wpToken = 0;

export async function applyTheme() {
  const s = store.settings;
  if (!s) return;
  const root = document.documentElement;
  root.classList.toggle('theme-dark', s.theme !== 'light');
  root.classList.toggle('theme-light', s.theme === 'light');
  root.style.setProperty('--accent', s.accent);
  root.style.setProperty('--accent-ink', contrastText(s.accent) === '#ffffff' ? '#ffffff' : '#06121a');
  root.classList.toggle('reduce-motion', s.motion === 'reduced');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.theme === 'light' ? '#e7e9ed' : '#0b0c0f');

  const app = document.getElementById('app');
  app.classList.remove('size-s', 'size-m', 'size-l');
  app.classList.add(`size-${s.tileSize}`);
  app.classList.toggle('layout-row', s.layout === 'row');
  app.classList.toggle('show-labels', !!s.showLabels);
  app.classList.toggle('hide-hints', s.hints === false);

  // Wallpaper
  [...root.classList].filter(c => c.startsWith('wp-')).forEach(c => root.classList.remove(c));
  const wp = s.wallpaper || { kind: 'preset', value: 'charcoal' };
  const dimEl = document.querySelector('.wallpaper-dim');
  const token = ++wpToken;
  if (wp.kind === 'preset') {
    root.classList.add(`wp-${wp.value}`);
    dimEl.style.setProperty('--dim', '0');
  } else if (wp.kind === 'colour') {
    root.classList.add('wp-colour');
    root.style.setProperty('--wp-colour', wp.value);
    dimEl.style.setProperty('--dim', '0');
  } else {
    root.classList.add('wp-photo');
    dimEl.style.setProperty('--dim', String(s.dim ?? 0.45));
    const u = await media.url(wp.value);
    if (token !== wpToken) return;
    if (u) root.style.setProperty('--wp-url', `url("${u}")`);
    else { root.classList.remove('wp-photo'); root.classList.add('wp-charcoal'); }
  }
}
