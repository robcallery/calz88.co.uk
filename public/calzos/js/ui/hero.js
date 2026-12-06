/**
 * Hero banner. Slides come from the profile's settings — CalzOS's own tips,
 * the user's photos/artwork, or a live "Today" info card. Never adverts.
 * Left/Right on the banner changes slide; OK runs the slide's action.
 */
import { h, icon, clear } from '../core/util.js';
import { store } from '../core/store.js';
import { media } from '../core/media.js';
import { fmtTime, fmtDate, fmtKickoff, fmtShortDate } from '../core/format.js';
import { weather, describe } from '../services/weather.js';
import { football } from '../services/football.js';

let state = { el: null, dots: null, idx: 0, timer: null, slides: [], onAction: null };

export function renderHero(container, { onAction }) {
  state.onAction = onAction;
  clear(container);
  const s = store.settings;
  const slides = (s.hero.slides || []).filter(sl => sl.enabled);
  state.slides = slides;
  if (!s.hero.enabled || !slides.length) { container.hidden = true; stop(); return; }
  container.hidden = false;

  const hero = h('button', { class: 'hero', type: 'button', 'data-scroll-top': '', 'aria-roledescription': 'carousel', 'aria-label': 'Featured. Left and right change slide.' });
  const dots = h('div', { class: 'hero-dots', 'aria-hidden': 'true' });
  slides.forEach((sl, i) => {
    hero.append(slideEl(sl, i));
    dots.append(h('span', { class: 'hero-dot' }));
  });
  container.append(hero, dots);
  state.el = hero; state.dots = dots;
  if (state.idx >= slides.length) state.idx = 0;
  show(state.idx, false);

  hero.addEventListener('click', () => runAction(slides[state.idx]));
  hero._onNav = (action) => {
    if (action === 'right' && state.idx < slides.length - 1) { show(state.idx + 1); restart(); return true; }
    if (action === 'left' && state.idx > 0) { show(state.idx - 1); restart(); return true; }
    return false;
  };
  hero.addEventListener('focus', () => stop());
  hero.addEventListener('blur', () => restart());
  // Touch swipe
  let sx = null;
  hero.addEventListener('pointerdown', e => { sx = e.clientX; }, { passive: true });
  hero.addEventListener('pointerup', e => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 60) { show((state.idx + (dx < 0 ? 1 : -1) + slides.length) % slides.length); restart(); hero.dataset.suppressClick = '1'; setTimeout(() => delete hero.dataset.suppressClick, 50); }
  }, { passive: true });
  restart();
}

function slideEl(sl) {
  const el = h('div', { class: 'slide', 'aria-hidden': 'true' });
  if (sl.kind === 'photo') {
    const bg = h('div', { class: 'slide-bg is-photo' });
    el.append(bg);
    media.url(sl.media).then(u => { if (u) bg.style.setProperty('--photo', `url("${u}")`); });
    if (sl.title || sl.text) {
      el.append(h('div', { class: 'slide-shade is-soft' }), h('div', { class: 'slide-content' },
        sl.title ? h('h2', { class: 'slide-title' }, sl.title) : null,
        sl.text ? h('p', { class: 'slide-text' }, sl.text) : null));
    }
    return el;
  }
  el.append(h('div', { class: `slide-bg art-${sl.kind === 'info' ? 'info' : (sl.art || 'aurora')}` }), h('div', { class: `slide-shade ${sl.kind === 'info' ? 'is-full' : ''}` }));
  if (sl.kind === 'info') { el.append(infoContent()); el.dataset.info = '1'; return el; }
  el.append(h('div', { class: 'slide-content' },
    sl.eyebrow ? h('p', { class: 'slide-eyebrow' }, sl.eyebrow) : null,
    h('h2', { class: 'slide-title' }, sl.title),
    sl.text ? h('p', { class: 'slide-text' }, sl.text) : null,
    sl.action?.label ? h('span', { class: 'slide-action' }, sl.action.label, icon('chevron')) : null));
  return el;
}

/** "Today" card: real data only; empty states say what to set up. */
function infoContent() {
  const s = store.settings;
  const now = new Date();
  const wrap = h('div', { class: 'slide-info' });
  wrap.append(h('div', { class: 'info-day' },
    h('span', { class: 'slide-eyebrow' }, 'Today'),
    h('span', { class: 'big' }, fmtTime(now, { h24: s.clock.h24 })),
    h('span', { class: 'date' }, fmtDate(now, 'long'))));

  // Weather
  const w = weather;
  let wv = 'Set a location', ws = 'Settings › Widgets';
  if (!s.widgets.weather.enabled) { wv = 'Weather off'; ws = 'Turn on in Settings › Widgets'; }
  else if (w.status === 'ok' && w.data) { const d = describe(w.data.code, w.data.day); wv = `${w.data.temp}° ${d.text}`; ws = s.widgets.weather.place?.name || ''; }
  else if (w.status === 'loading') { wv = 'Loading…'; ws = 'Open-Meteo'; }
  else if (w.status === 'error') { wv = 'Unavailable'; ws = w.error || ''; }
  wrap.append(cell('cloud-sun', 'Weather', wv, ws));

  // Next fixture
  const f = football;
  let fv = 'No data yet', fs = 'TheSportsDB';
  if (!s.widgets.football.enabled) { fv = 'Fixtures off'; fs = 'Turn on in Settings › Widgets'; }
  else if (f.status === 'ok' && f.data?.upcoming?.length) { const e = f.data.upcoming[0]; fv = `${e.home} v ${e.away}`; fs = fmtKickoff(e.ts, s.clock.h24); }
  else if (f.status === 'ok') { fv = 'No upcoming fixture listed'; fs = 'TheSportsDB'; }
  else if (f.status === 'loading') { fv = 'Loading…'; }
  else if (f.status === 'error') { fv = 'Unavailable'; fs = f.error || ''; }
  wrap.append(cell('ball', s.widgets.football.teamName || 'Football', fv, fs));

  // Calendar
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = (store.profile().calendar || [])
    .filter(e => new Date(e.date + 'T23:59:59') >= today)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
  wrap.append(cell('calendar', 'Next up', next ? next.title : 'Nothing planned', next ? `${fmtShortDate(next.date)}${next.time ? ', ' + next.time : ''}` : 'Add events from the Calendar widget'));
  return wrap;
}

function cell(ic, lbl, val, sub) {
  return h('div', { class: 'info-cell' },
    h('span', { class: 'lbl' }, icon(ic), lbl),
    h('span', { class: 'val' }, val),
    sub ? h('span', { class: 'sub' }, sub) : null);
}

/** Re-draw any visible info slides (data arrived / clock tick). */
export function refreshInfo() {
  if (!state.el) return;
  state.el.querySelectorAll('.slide[data-info]').forEach(sl => {
    const old = sl.querySelector('.slide-info');
    if (old) old.replaceWith(infoContent());
  });
}

function show(i, animate = true) {
  if (!state.el) return;
  const slides = [...state.el.querySelectorAll('.slide')];
  state.idx = i;
  slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
  [...state.dots.children].forEach((d, k) => d.classList.toggle('is-active', k === i));
  const sl = state.slides[i];
  state.el.setAttribute('aria-label', `Featured, slide ${i + 1} of ${slides.length}: ${sl.kind === 'info' ? 'Today' : (sl.title || 'photo')}. ${sl.action?.label ? 'OK: ' + sl.action.label + '. ' : ''}Left and right change slide.`);
}

function stop() { clearInterval(state.timer); state.timer = null; }
function restart() {
  stop();
  const s = store.settings;
  if (!s?.hero?.autoplay || state.slides.length < 2 || document.activeElement === state.el) return;
  state.timer = setInterval(() => show((state.idx + 1) % state.slides.length), Math.max(4, s.hero.interval || 8) * 1000);
}

function runAction(sl) {
  if (!sl) return;
  if (sl.kind === 'info') { state.onAction?.('settings:widgets'); return; }
  if (sl.action?.target) state.onAction?.(sl.action.target);
  else if (sl.kind === 'photo') state.onAction?.('settings:home');
}

// Live data arrived: update the Today card in place
['svc:weather', 'svc:football'].forEach(t => store.on(t, () => refreshInfo()));

export function heroPause(p) { if (p) stop(); else restart(); }
