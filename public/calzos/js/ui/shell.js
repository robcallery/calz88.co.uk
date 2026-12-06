/** App shell: sidebar, views, Back behaviour, clock, status, full screen. */
import { h, icon, clear, initials } from '../core/util.js';
import { store } from '../core/store.js';
import { fmtTime, fmtDate } from '../core/format.js';
import { platform } from '../platform/index.js';
import { weather, describe } from '../services/weather.js';
import { network } from '../services/network.js';
import { focus } from './focus.js';
import { closeTop, anyOpen, toast } from './layers.js';
import { grid, endReorder } from './apps.js';

const views = new Map();
let current = null;
const viewsEl = () => document.getElementById('views');

export const shell = {
  get current() { return current; },

  register(view) {
    const el = h('section', { class: `view ${view.scroll === false ? '' : 'scroller'}`, 'data-view': view.id, 'aria-label': view.title });
    viewsEl().append(el);
    view.el = el;
    view.mounted = false;
    views.set(view.id, view);
  },

  /** Show a view. params are passed to view.show (e.g. a settings tab). */
  go(id, params = {}, { focusContent = true } = {}) {
    const v = views.get(id);
    if (!v) return;
    if (grid.reordering) endReorder(true);
    if (current && current !== v) { current.hide?.(); current.el.classList.remove('is-active'); }
    if (!v.mounted) { v.mount(v.el); v.mounted = true; }
    const changed = current !== v;
    current = v;
    v.el.classList.add('is-active');
    if (changed) v.el.scrollTop = 0;
    v.show?.(params);
    document.querySelectorAll('.nav-item').forEach(b => {
      const on = b.dataset.view === id;
      b.classList.toggle('is-current', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    // Left from the content returns to this screen's menu item
    const side = document.querySelector('.sidebar');
    side._navLast = document.querySelector(`.nav-item[data-view="${id}"]`);
    if (focusContent) requestAnimationFrame(() => { if (!v.focusDefault?.()) focus.first(v.el); });
  },

  refreshAll(topic) { for (const v of views.values()) if (v.mounted) v.refresh?.(topic); },

  /** Back: close overlay → let the view handle it → go Home → focus the menu. */
  back() {
    if (anyOpen()) { closeTop(); return true; }
    if (grid.reordering) { endReorder(true); return true; }
    if (current?.onBack?.()) return true;
    if (current && current.id !== 'home') { this.go('home'); return true; }
    const sideHome = document.querySelector('.nav-item[data-view="home"]');
    if (!document.activeElement?.closest('.sidebar')) { focus.set(sideHome); return true; }
    return false;
  },

  init() {
    // Sidebar
    document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => this.go(b.dataset.view)));
    document.getElementById('profile-chip').addEventListener('click', () => import('../views/profiles.js').then(m => m.openProfilePicker()));
    const fsBtn = document.getElementById('fullscreen-btn');
    fsBtn.hidden = !platform.capabilities.fullscreen;
    fsBtn.addEventListener('click', () => toggleFullscreen());
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    setupIdleCursor();

    // Back button (keys are wired up in main.js via focus.init)
    history.replaceState({ calzos: 'root' }, '');
    history.pushState({ calzos: 'trap' }, '');
    addEventListener('popstate', () => {
      // A remote's Back button often arrives as browser history navigation
      const somewhere = anyOpen() || grid.reordering || (current && current.id !== 'home') || !document.activeElement?.closest('.sidebar');
      if (somewhere) { this.back(); history.pushState({ calzos: 'trap' }, ''); }
    });

    // Keyboard shortcut: F toggles full screen when not typing
    document.addEventListener('keydown', e => {
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) toggleFullscreen();
    });

    renderProfileChip();
    startClock();
    renderStatus();
    store.on('profiles', renderProfileChip);
    store.on('profile', renderProfileChip);
    store.on('settings', () => { tickClock(); renderStatus(); });
    store.on('device', renderStatus);
    store.on('svc:weather', renderStatus);
    store.on('svc:network', renderStatus);
    store.on('storage-error', () => toast('This browser isn\'t letting CalzOS save settings (private mode or storage full).', { kind: 'error', ms: 6000 }));
  }
};

export function renderProfileChip() {
  const p = store.profile();
  if (!p) return;
  const av = document.getElementById('profile-avatar');
  av.textContent = initials(p.name);
  av.style.setProperty('--av', p.color);
  document.getElementById('profile-name').textContent = p.name;
  document.getElementById('profile-chip').setAttribute('aria-label', `Profile: ${p.name}. Switch profile.`);
}

/* Clock */
let clockTimer = null;
function startClock() { tickClock(); }
function tickClock() {
  clearTimeout(clockTimer);
  const el = document.getElementById('clock');
  const c = store.settings?.clock;
  if (!c) return;
  el.hidden = !c.show;
  const now = new Date();
  clear(el);
  const date = fmtDate(now, c.date);
  if (date) el.append(h('span', { class: 'date' }, date), h('span', { class: 'sep', 'aria-hidden': 'true' }));
  el.append(h('span', { class: 'time' }, fmtTime(now, { h24: c.h24, seconds: c.seconds })));
  const ms = c.seconds ? 1000 - now.getMilliseconds() : 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
  clockTimer = setTimeout(tickClock, ms + 20);
  import('./hero.js').then(m => { if (!c.seconds || now.getSeconds() === 0) m.refreshInfo(); });
}

/* Top-left status chips */
function renderStatus() {
  const el = document.getElementById('topbar-status');
  if (!el || !store.settings) return;
  clear(el);
  if (!network.online) el.append(h('span', { class: 'chip' }, icon('wifi-off'), 'Offline'));
  const w = store.settings.widgets.weather;
  if (w.enabled && w.place && weather.data) {
    const d = describe(weather.data.code, weather.data.day);
    el.append(h('span', { class: 'chip' }, icon(d.icon), `${weather.data.temp}° ${w.place.name}`));
  }
  if (store.isCustomTV()) el.append(h('span', { class: 'chip' }, h('span', { class: 'tag tag-local' }, `${store.state.device.name}: own settings`)));
}

/* Full screen + idle cursor */
async function toggleFullscreen() {
  if (platform.isFullscreen()) await platform.exitFullscreen();
  else if (!(await platform.enterFullscreen())) toast('Full screen isn\'t available in this browser', { kind: 'error' });
}

function syncFullscreen() {
  const on = platform.isFullscreen();
  document.documentElement.classList.toggle('is-fullscreen', on);
  const btn = document.getElementById('fullscreen-btn');
  btn.querySelector('use').setAttribute('href', on ? '#i-fullscreen-exit' : '#i-fullscreen');
  btn.querySelector('span').textContent = on ? 'Exit full screen' : 'Full screen';
}

function setupIdleCursor() {
  let t;
  const wake = () => {
    document.documentElement.classList.remove('cursor-idle');
    clearTimeout(t);
    t = setTimeout(() => document.documentElement.classList.add('cursor-idle'), 3000);
  };
  addEventListener('pointermove', wake, { passive: true });
  wake();
}

export { toggleFullscreen };
