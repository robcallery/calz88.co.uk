/**
 * CalzOS boot: load saved state → first-run setup if needed → build views →
 * apply theme → start widgets → reveal.
 */
import { store } from './core/store.js';
import { media } from './core/media.js';
import { shell } from './ui/shell.js';
import { applyTheme } from './ui/theme.js';
import { homeView } from './views/home.js';
import { searchView } from './views/search.js';
import { liveView } from './views/live.js';
import { inputsView } from './views/inputs.js';
import { savedView } from './views/saved.js';
import { addAppsView } from './views/addapps.js';
import { settingsView } from './views/settings.js';
import { onboarding } from './views/profiles.js';
import { weather } from './services/weather.js';
import { football } from './services/football.js';
import { network } from './services/network.js';
import { guide } from './services/guide.js';
import { startReminders } from './ui/tv.js';
import { focus } from './ui/focus.js';
import { platform } from './platform/index.js';
import { toast, dialog } from './ui/layers.js';

const msg = (t) => { const el = document.getElementById('boot-msg'); if (el) el.textContent = t; };
const wait = (ms) => new Promise(r => setTimeout(r, ms));

async function boot() {
  const t0 = performance.now();
  msg('Loading your settings');
  store.load();
  await media.available();

  // Let the logo animation play, but never hold the TV up for long
  const minShow = new URLSearchParams(location.search).has('fast') ? 0 : 1100;
  await wait(Math.max(0, minShow - (performance.now() - t0)));

  focus.init({ root: document.getElementById('app'), onBack: () => shell.back(), onMenu: () => false });
  const bootEl = document.getElementById('boot');
  if (!store.profiles().length) {
    bootEl.classList.add('is-done');
    await onboarding();
  }

  msg('Preparing your home screen');
  const app = document.getElementById('app');
  app.hidden = false;
  [homeView, searchView, liveView, inputsView, savedView, addAppsView, settingsView].forEach(v => shell.register(v(shell)));
  shell.init();
  await applyTheme();
  store.on('settings', applyTheme);
  store.on('profiles', applyTheme);
  store.on('device', applyTheme);
  store.on('reset', () => location.reload());

  // Live data refreshes when its settings change
  store.on('profiles', () => { weather.refresh(); football.refresh(); });
  weather.start();
  football.start();
  network.start();
  startReminders();
  // The Home "On TV now" row needs listings; load them shortly after start-up (cached for 6 hours)
  guide.load();   // cached listings for Home's "On TV now" row, before any refresh
  setTimeout(() => { const g = store.settings?.guide; if (g?.region && g.homeRow !== false) guide.refresh(); }, 2500);

  shell.go('home');
  bootEl.classList.add('is-done');
  setTimeout(() => bootEl.remove(), 800);

  // ?demo — full-screen kiosk demo (browsers only allow full screen after a key press or click)
  if (new URLSearchParams(location.search).has('demo') && platform.capabilities.fullscreen) {
    dialog({
      title: 'Full-screen demo', icon: 'fullscreen',
      text: 'Press OK to go full screen. Use the arrow keys, OK and Back like a TV remote. Press F or Esc to leave full screen.',
      actions: [{ label: 'Not now', kind: 'ghost' }, { label: 'Go full screen', kind: 'primary', onClick: () => platform.enterFullscreen() }]
    });
  }
}

window.addEventListener('error', (e) => { console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });

boot().catch(err => {
  console.error(err);
  const m = document.getElementById('boot-msg');
  if (m) m.textContent = 'CalzOS couldn\'t start in this browser. Try reloading, or a newer browser.';
  document.querySelector('.boot-bar')?.remove();
});

export { focus, toast };
