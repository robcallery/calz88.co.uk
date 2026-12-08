/**
 * Shared live-TV pieces used by the Live TV screen, the Home "On TV now" row
 * and Search: watching a channel, programme pages, favourites, hidden
 * channels, the Watchlist (with auto-add) and start-time reminders.
 */
import { h, icon, clear, uid } from '../core/util.js';
import { store } from '../core/store.js';
import { fmtTime } from '../core/format.js';
import { platform } from '../platform/index.js';
import { guide } from '../services/guide.js';
import { epgIdFor } from '../data/channels.js';
import { dialog, sheet, toast, menu, closeLayer } from './layers.js';
import { focus } from './focus.js';
import { channelIcon } from './chanicon.js';

/* ---------- Formatting ---------- */
export const h24 = () => store.settings.clock.h24;
export const tm = (ms) => fmtTime(new Date(ms), { h24: h24() });
export const dayName = (ms) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(ms));
export const isToday = (ms) => new Date(ms).toDateString() === new Date().toDateString();
const isTomorrow = (ms) => { const d = new Date(); d.setDate(d.getDate() + 1); return new Date(ms).toDateString() === d.toDateString(); };
export const when = (p) => `${isToday(p.s) ? 'Today' : isTomorrow(p.s) ? 'Tomorrow' : dayName(p.s)}, ${tm(p.s)}–${tm(p.e)}`;
export const onNow = (p, at = Date.now()) => p.s <= at && p.e > at;
const minsLeft = (p) => Math.max(1, Math.round((p.e - Date.now()) / 60000));
export const leftText = (p) => { const m = minsLeft(p); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60 ? (m % 60) + ' min ' : ''}left` : `${m} min left`; };

export function progressBar(p) {
  const pct = Math.max(0, Math.min(100, ((Date.now() - p.s) / (p.e - p.s)) * 100));
  return h('span', { class: 'prog-bar', 'aria-hidden': 'true' }, h('i', { vars: { '--p': `${pct.toFixed(1)}%` } }));
}

/* ---------- Channels ---------- */
export const gs = () => store.settings.guide;
export const lineup = () => store.profile().channels;
export const pkgOf = (c) => c.pkg || 'freeview';
export const epgOf = (ch) => epgIdFor(ch, gs().region);
export const channelById = (id) => lineup().find(c => c.id === id);

/** Visible channels for a filter ('all' | 'fav' | package id), with their lineup numbers. */
export function visibleChannels(filter = gs().filter || 'all') {
  return lineup().map((c, i) => ({ c, i })).filter(({ c }) => !c.hidden && (filter === 'all' || (filter === 'fav' ? c.fav : pkgOf(c) === filter)));
}

export function setChannel(chId, patch) {
  store.update('profile', ({ profile }) => { const c = profile.channels.find(x => x.id === chId); if (c) Object.assign(c, patch); });
}
export function toggleFav(ch) {
  const was = !!ch.fav;
  setChannel(ch.id, { fav: !was });
  toast(was ? `${ch.name} removed from favourites` : `${ch.name} added to favourites`);
}
export function hideChannel(ch) {
  setChannel(ch.id, { hidden: true });
  toast(`${ch.name} hidden. Show it again from Channels.`);
}

/** Colour for channels without artwork, stable per channel. */
function tint(name) {
  let n = 0; for (const ch of name) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  const hues = [200, 260, 330, 20, 150, 45, 285, 175];
  return `hsl(${hues[n % hues.length]} 45% 26%)`;
}

/* ---------- Watching ---------- */
let editChannelHook = null;
export function setEditChannelHook(fn) { editChannelHook = fn; }

export function watch(ch) {
  if (!ch.url) {
    dialog({
      title: `No live player for ${ch.name}`, icon: 'tv',
      text: 'Add the web address of this channel\'s live stream page and CalzOS will open it whenever you choose this channel.',
      actions: [{ label: 'Cancel', kind: 'ghost' }, editChannelHook ? { label: 'Edit channel', kind: 'primary', onClick: () => { setTimeout(() => editChannelHook(ch), 200); } } : { label: 'OK', kind: 'primary' }]
    });
    return;
  }
  toast(ch.note ? `Opening ${ch.name}. ${ch.note}` : `Opening ${ch.name} live…`, { ms: ch.note ? 4500 : 2500 });
  setTimeout(() => platform.openUrl(ch.url, store.settings.web.openIn), 250);
}

/* ---------- Watchlist ---------- */
const keyOf = (ch, p) => `${ch.id}|${p.s}`;
export const watchlist = () => store.profile().watchlist || [];
export const isWatched = (ch, p) => watchlist().some(w => w.key === keyOf(ch, p));
export const isAuto = (title) => (store.profile().autoAdd || []).some(a => a.title.toLowerCase() === title.toLowerCase());

function itemFor(ch, p, auto = false) {
  return { id: uid('wl'), key: keyOf(ch, p), chId: ch.id, chName: ch.name, title: p.t, s: p.s, e: p.e, ep: p.ep || '', d: p.d || '', img: p.img || '', notified: false, auto };
}

export function toggleWatch(ch, p) {
  const on = isWatched(ch, p);
  store.update('profile', ({ profile }) => {
    profile.watchlist ||= [];
    if (on) profile.watchlist = profile.watchlist.filter(w => w.key !== keyOf(ch, p));
    else profile.watchlist.push(itemFor(ch, p));
  });
  toast(on ? 'Removed from your Watchlist' : `Added to your Watchlist. ${remindText()}`);
  if (!on) maybeAskNotifications();
}

function remindText() {
  const r = gs().remind ?? 2;
  return r < 0 ? '' : r === 0 ? 'CalzOS will remind you when it starts.' : `CalzOS will remind you ${r} minutes before.`;
}

export function toggleAuto(title) {
  const on = isAuto(title);
  store.update('profile', ({ profile }) => {
    profile.autoAdd ||= [];
    if (on) {
      profile.autoAdd = profile.autoAdd.filter(a => a.title.toLowerCase() !== title.toLowerCase());
      profile.watchlist = (profile.watchlist || []).filter(w => !(w.auto && w.title.toLowerCase() === title.toLowerCase()));
    } else profile.autoAdd.push({ title, addedAt: Date.now() });
  });
  if (!on) { const n = runAutoAdd(); toast(`Every airing of "${title}" goes on your Watchlist${n ? ` (${n} found so far)` : ''}`); maybeAskNotifications(); }
  else toast(`"${title}" won't be added automatically any more`);
}

/** Add upcoming airings of auto-add titles from the loaded listings. Returns how many were added. */
export function runAutoAdd() {
  const p = store.profile();
  const autos = (p?.autoAdd || []).map(a => a.title.toLowerCase());
  if (!autos.length || !guide.data) return 0;
  const now = Date.now();
  const add = [];
  const have = new Set(watchlist().map(w => w.key));
  for (const { c } of visibleChannels('all')) {
    const id = epgOf(c);
    if (!id) continue;
    for (const pr of guide.list(id)) {
      if (pr.e > now && autos.includes(pr.t.toLowerCase()) && !have.has(keyOf(c, pr))) { add.push(itemFor(c, pr, true)); have.add(keyOf(c, pr)); }
    }
  }
  if (add.length) store.update('profile', ({ profile }) => { profile.watchlist = [...(profile.watchlist || []), ...add]; });
  return add.length;
}

/** Drop finished items (kept an hour after they end). */
function prune() {
  const cut = Date.now() - 3600e3;
  if (watchlist().some(w => w.e < cut)) store.update('profile', ({ profile }) => { profile.watchlist = profile.watchlist.filter(w => w.e >= cut); });
}

/* ---------- Reminders ---------- */
let remindTimer = null;
export function startReminders() {
  clearInterval(remindTimer);
  remindTimer = setInterval(checkReminders, 20_000);
  setTimeout(checkReminders, 3000);
  store.on('svc:guide', () => { runAutoAdd(); });
}

function checkReminders() {
  if (!store.profile()) return;
  prune();
  const lead = (gs().remind ?? 2);
  if (lead < 0) return;
  const now = Date.now();
  const due = watchlist().filter(w => !w.notified && w.s - lead * 60000 <= now && w.e > now);
  if (!due.length) return;
  store.update('profile', ({ profile }) => { for (const w of profile.watchlist) if (due.some(d => d.id === w.id)) w.notified = true; });
  for (const w of due.slice(0, 3)) remind(w);
}

function remind(w) {
  const started = w.s <= Date.now();
  const text = `${started ? 'Starting now' : `Starts at ${tm(w.s)}`} on ${w.chName}`;
  const ch = channelById(w.chId);
  if (gs().notify && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try {
      const n = new Notification(w.title, { body: text, icon: 'assets/calzos-mark.svg', tag: w.key });
      n.onclick = () => { window.focus(); if (ch) watch(ch); n.close(); };
    } catch { /* ignore */ }
  }
  dialog({
    title: w.title, icon: 'clock',
    text: `${text}.${w.ep ? ' ' + w.ep + '.' : ''}`,
    actions: [
      { label: 'Dismiss', kind: 'ghost' },
      ch ? { label: `Watch ${ch.name}`, kind: 'primary', icon: 'play', onClick: () => watch(ch) } : null
    ].filter(Boolean)
  });
}

function maybeAskNotifications() {
  if (!gs().notify || !('Notification' in window) || Notification.permission !== 'default') return;
  Notification.requestPermission().catch(() => {});
}

/* ---------- Programme page ---------- */
/** Other airings of the same title across the lineup (next 7 days). */
function otherAirings(ch, p) {
  const out = [];
  for (const { c } of visibleChannels('all')) {
    const id = epgOf(c);
    if (!id) continue;
    for (const pr of guide.list(id)) {
      if (pr.t === p.t && pr.e > Date.now() && !(c.id === ch.id && pr.s === p.s)) out.push({ c, p: pr });
    }
  }
  return out.sort((a, b) => a.p.s - b.p.s).slice(0, 8);
}

export function openProgramme(ch, p) {
  let s;
  const art = h('div', { class: `pp-art ${p.img ? '' : 'is-empty'}`, vars: { '--tint': tint(ch.name) } });
  if (p.img) art.style.setProperty('--img', `url("${p.img.replace(/"/g, '%22')}")`);
  const info = h('div', { class: 'pp-info' });
  const airings = h('div', { class: 'list', 'data-nav-group': 'airings' });
  const fill = () => {
    clear(info);
    const live = onNow(p);
    const ended = p.e <= Date.now();
    const watched = isWatched(ch, p);
    const auto = isAuto(p.t);
    info.append(...[
      h('p', { class: 'pp-chan' }, channelIcon(ch, 'sm'), ch.name, live ? h('span', { class: 'tag tag-live' }, 'On now') : null, p.movie ? h('span', { class: 'tag' }, 'Film') : null),
      h('h2', { class: 'pp-title' }, p.t),
      h('p', { class: 'pp-meta' }, [when(p), p.ep].filter(Boolean).join(' · ')),
      live ? h('div', { class: 'pp-progress' }, progressBar(p), h('span', { class: 'small muted' }, leftText(p))) : null,
      h('p', { class: 'pp-desc' }, p.d || 'No description in the listings.'),
      ended ? h('p', { class: 'muted' }, 'This has finished. Look for it in the channel\'s catch-up app.') : null,
      h('div', { class: 'pp-actions', 'data-nav-group': 'pp-actions' },
        h('button', { class: 'btn btn-primary', type: 'button', 'data-autofocus': '', onclick: () => watch(ch) }, icon('play'), live ? 'Watch live' : `Watch ${ch.name} now`),
        !ended ? h('button', { class: `btn ${watched ? 'is-on' : ''}`, type: 'button', onclick: () => { toggleWatch(ch, p); fill(); } }, icon(watched ? 'check' : 'bookmark'), watched ? 'On your Watchlist' : 'Add to Watchlist') : null,
        h('button', { class: `btn ${auto ? 'is-on' : ''}`, type: 'button', onclick: () => { toggleAuto(p.t); fill(); fillAirings(); } }, icon(auto ? 'check' : 'refresh'), auto ? 'Adding every airing' : 'Add every airing'),
        !ended && !live ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => addToCalendar(ch, p) }, icon('calendar'), 'Add to calendar') : null)
    ].filter(Boolean));
  };
  const fillAirings = () => {
    clear(airings);
    const list = otherAirings(ch, p);
    if (!list.length) { airings.append(h('p', { class: 'muted' }, 'No other airings in the next 30 hours.')); return; }
    for (const a of list) {
      const w = isWatched(a.c, a.p);
      airings.append(h('button', { class: 'row', type: 'button', onclick: () => { closeLayer(s.el); setTimeout(() => openProgramme(a.c, a.p), 200); } },
        h('span', { class: 'row-icon' }, icon(onNow(a.p) ? 'play' : 'calendar')),
        h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, `${when(a.p)} · ${a.c.name}`), h('span', { class: 'row-sub' }, a.p.ep || a.p.d || '')),
        h('span', { class: 'row-end' }, w ? h('span', { class: 'tag tag-local' }, 'Watchlist') : icon('chevron'))));
    }
  };
  fill(); fillAirings();
  s = sheet({
    title: 'Programme', className: 'pp-sheet',
    body: h('div', { class: 'pp' }, h('div', { class: 'pp-top' }, art, info), h('section', { class: 'set-section' }, h('h3', { class: 'set-h' }, 'Also showing'), airings))
  });
  requestAnimationFrame(() => focus.set(info.querySelector('[data-autofocus]')));
}

function addToCalendar(ch, p) {
  const d = new Date(p.s);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  store.update('profile', ({ profile }) => { profile.calendar.push({ id: uid('ev'), title: `${p.t} (${ch.name})`, date, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }); });
  toast('Added to your calendar');
}

/* ---------- Live channel card (Live Channels view and Home row) ---------- */
export function missingText(id) {
  if (!id) return 'No listings for this channel';
  if (!guide.data) return guide.status === 'loading' ? 'Loading listings…' : 'Listings unavailable';
  if (!guide.data.channels.some(x => x.id === id)) return guide.data.loadedFrom === 'sky' ? 'No listings for this channel' : 'Not in these listings';
  return 'No listing right now';
}

export function liveCard(ch, num, { onMenu, compact = false, k } = {}) {
  const id = epgOf(ch);
  const [cur, nxt] = guide.data && id ? guide.nowNext(id) : [null, null];
  const el = h('button', {
    class: `lc-card ${compact ? 'is-compact' : ''} ${cur?.img ? '' : 'no-art'}`, type: 'button', 'data-longpress': '', 'data-k': k || `lc-${ch.id}`,
    vars: { '--tint': tint(ch.name) },
    'aria-label': `${ch.name}${ch.fav ? ', favourite' : ''}. ${cur ? `Now: ${cur.t}, ${leftText(cur)}.` : missingText(id) + '.'}${nxt ? ` Next at ${tm(nxt.s)}: ${nxt.t}.` : ''} OK to watch, hold for options.`
  },
    h('span', { class: 'lc-art' }, cur?.img ? null : channelIcon(ch, compact ? 'lg' : 'xl')),
    h('span', { class: 'lc-shade' }),
    h('span', { class: 'lc-top' },
      channelIcon(ch, 'sm'),
      h('span', { class: 'lc-chan' }, ch.name),
      ch.fav ? h('span', { class: 'lc-fav', title: 'Favourite' }, icon('star')) : null),
    h('span', { class: 'lc-bottom' },
      h('span', { class: 'lc-title' }, cur ? cur.t : missingText(id)),
      cur ? h('span', { class: 'lc-time' }, `${tm(cur.s)}–${tm(cur.e)} · ${leftText(cur)}`) : null,
      cur ? progressBar(cur) : null,
      nxt && !compact ? h('span', { class: 'lc-next' }, h('b', {}, `Next ${tm(nxt.s)}`), ` ${nxt.t}`) : null));
  if (cur?.img) el.querySelector('.lc-art').style.setProperty('--img', `url("${cur.img.replace(/"/g, '%22')}")`);
  el.addEventListener('click', () => watch(ch));
  el.addEventListener('longpress', () => (onMenu ? onMenu(el, ch, cur, nxt) : defaultMenu(el, ch, cur, nxt)));
  return el;
}

export function defaultMenu(anchor, ch, cur, nxt) {
  menu(anchor, [
    { label: 'Watch live', icon: 'play', onClick: () => watch(ch) },
    cur && { label: `About "${cur.t}"`, icon: 'info', onClick: () => openProgramme(ch, cur) },
    nxt && { label: `Next: ${nxt.t}`, icon: 'calendar', hint: tm(nxt.s), onClick: () => openProgramme(ch, nxt) },
    'sep',
    { label: ch.fav ? 'Remove from favourites' : 'Add to favourites', icon: 'star', onClick: () => toggleFav(ch) },
    { label: 'Hide channel', icon: 'eye-off', onClick: () => hideChannel(ch) }
  ], { title: ch.name });
}
