/** Home-screen widgets: clock, weather, football, calendar, network. */
import { h, icon, clear, uid, timeAgo, todayISO } from '../core/util.js';
import { store } from '../core/store.js';
import { fmtTime, fmtDate, fmtDay, fmtKickoff, fmtShortDate } from '../core/format.js';
import { weather, describe, searchPlaces } from '../services/weather.js';
import { football, outcome, searchTeams } from '../services/football.js';
import { network } from '../services/network.js';
import { dialog, form, sheet, toast, confirm, menu } from './layers.js';
import { focus } from './focus.js';

let rowEl = null;
let goSettings = () => {};

export function renderWidgets(container, { onSettings }) {
  rowEl = container;
  goSettings = onSettings;
  draw();
}

function draw() {
  if (!rowEl) return;
  const s = store.settings;
  const w = s.widgets;
  const focusedKind = rowEl.contains(document.activeElement) ? document.activeElement.dataset.widget : null;
  clear(rowEl);
  const cards = [];
  if (w.clock.enabled) cards.push(clockCard());
  if (w.weather.enabled) cards.push(weatherCard());
  if (w.football.enabled) cards.push(footballCard());
  if (w.calendar.enabled) cards.push(calendarCard());
  if (w.network.enabled) cards.push(networkCard());
  const section = rowEl.closest('.home-widgets');
  if (section) section.hidden = !w.row || !cards.length;
  rowEl.style.setProperty('--wcols', String(Math.min(Math.max(cards.length, 1), cards.length > 4 ? 5 : 4)));
  rowEl.append(...cards);
  if (focusedKind) focus.set(rowEl.querySelector(`[data-widget="${focusedKind}"]`), { scroll: false });
}

export const redrawWidgets = draw;

function card(kind, label, ic, body, { src, onClick, tag } = {}) {
  return h('button', { class: 'widget', type: 'button', 'data-widget': kind, onclick: onClick, 'aria-label': `${label} widget` },
    h('span', { class: 'widget-head' }, icon(ic), label, tag || (src ? h('span', { class: 'src' }, src) : null)),
    body);
}

/* Clock */
function clockCard() {
  const s = store.settings.clock;
  const now = new Date();
  return card('clock', 'Clock', 'clock', [
    h('span', { class: 'widget-big' }, fmtTime(now, { h24: s.h24, seconds: false })),
    h('span', { class: 'widget-sub' }, fmtDate(now, 'long')),
    h('span', { class: 'widget-note' }, Intl.DateTimeFormat().resolvedOptions().timeZone.replace('_', ' '))
  ], { onClick: () => goSettings('clock') });
}

/* Weather */
function weatherCard() {
  const cfg = store.settings.widgets.weather;
  const w = weather;
  let body;
  if (!cfg.place) {
    body = [h('span', { class: 'widget-line' }, 'Set your location'), h('span', { class: 'widget-sub' }, 'Pick a town or city to see live weather from Open-Meteo.'), h('span', { class: 'widget-cta' }, 'Choose location')];
  } else if (w.status === 'loading' || (w.status !== 'error' && !w.data)) {
    body = [h('span', { class: 'widget-line' }, 'Loading weather…'), h('span', { class: 'widget-sub' }, cfg.place.name)];
  } else if (w.status === 'error') {
    body = [h('span', { class: 'widget-line' }, 'Weather unavailable'), h('span', { class: 'widget-sub' }, `${w.error}. Press OK to retry.`)];
  } else {
    const d = describe(w.data.code, w.data.day);
    body = [
      h('span', { class: 'weather-now' }, icon(d.icon), h('span', { class: 'widget-big' }, `${w.data.temp}°`)),
      h('span', { class: 'widget-line' }, `${d.text} · ${cfg.place.name}`),
      h('span', { class: 'wx-days' }, w.data.daily.slice(1, 4).map(dd => h('span', { class: 'wx-day' }, h('b', {}, fmtDay(dd.date)), `${dd.max}° / ${dd.min}°`))),
      h('span', { class: 'widget-note' }, `Open-Meteo · ${w.stale ? 'last updated' : 'updated'} ${timeAgo(w.fetchedAt)}`)
    ];
  }
  return card('weather', 'Weather', 'cloud-sun', body, {
    tag: cfg.place && w.data ? h('span', { class: 'src' }, h('span', { class: `tag ${w.stale ? 'tag-demo' : 'tag-live'}` }, w.stale ? 'Cached' : 'Live')) : null,
    onClick: () => (cfg.place ? weatherDetail() : chooseLocation())
  });
}

function weatherDetail() {
  const w = weather, cfg = store.settings.widgets.weather;
  const d = w.data;
  dialog({
    title: `Weather · ${cfg.place.name}`, icon: 'cloud-sun',
    body: d ? h('div', { class: 'list' },
      h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon(describe(d.code, d.day).icon)), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, `${d.temp}° now · ${describe(d.code, d.day).text}`), h('span', { class: 'row-sub' }, `Feels like ${d.feels}° · wind ${d.wind} mph`)), h('span')),
      d.daily.map(dd => h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon(describe(dd.code).icon)), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, `${fmtDay(dd.date)} · ${describe(dd.code).text}`), h('span', { class: 'row-sub' }, `High ${dd.max}° · low ${dd.min}°${dd.rain != null ? ` · ${dd.rain}% chance of rain` : ''}`)), h('span'))),
      h('p', { class: 'widget-note' }, `Source: Open-Meteo · updated ${timeAgo(w.fetchedAt)}${w.error ? ` · last refresh failed (${w.error})` : ''}`)
    ) : h('p', { class: 'muted' }, w.error || 'No data yet.'),
    actions: [
      { label: 'Change location', kind: 'ghost', onClick: () => { setTimeout(chooseLocation, 200); } },
      { label: 'Refresh', kind: 'ghost', icon: 'refresh', onClick: () => { weather.refresh(true); toast('Refreshing weather…'); } },
      { label: 'Close', kind: 'primary' }
    ]
  });
}

export async function chooseLocation() {
  const v = await form({ title: 'Weather location', icon: 'cloud-sun', submitLabel: 'Search', text: 'Type a town or city. Location lookup uses Open-Meteo; your exact position is never requested.', fields: [{ name: 'q', label: 'Town or city', placeholder: 'e.g. Leeds', required: true }] });
  if (!v) return;
  let places;
  try { places = await searchPlaces(v.q); } catch (e) { toast(`Couldn't search places: ${e.message}`, { kind: 'error' }); return; }
  if (!places.length) { toast(`No places found for "${v.q}"`, { kind: 'error' }); return; }
  const anchor = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.querySelector('[data-widget="weather"]') || document.body;
  menu(anchor, places.map(p => ({
    label: p.name, hint: p.region, icon: 'globe',
    onClick: () => {
      store.update('settings', ({ settings }) => { settings.widgets.weather.place = { name: p.name, region: p.region, lat: p.lat, lon: p.lon }; });
      weather.refresh(true);
      toast(`Weather set to ${p.name}`);
    }
  })), { title: 'Choose a place' });
}

/* Football */
function footballCard() {
  const cfg = store.settings.widgets.football;
  const f = football;
  const h24 = store.settings.clock.h24;
  let body;
  if (f.status === 'loading' || (f.status !== 'error' && !f.data)) {
    body = [h('span', { class: 'widget-line' }, 'Loading fixtures…')];
  } else if (f.status === 'error') {
    body = [h('span', { class: 'widget-line' }, 'Fixtures unavailable'), h('span', { class: 'widget-sub' }, `${f.error}. Press OK for details.`)];
  } else {
    const next = f.data.upcoming[0];
    const last = f.data.results[0];
    body = [
      next ? h('span', { class: 'fixtures' },
        h('span', { class: 'widget-sub' }, 'Next'),
        h('span', { class: 'fixture' }, h('span', { class: 'teams' }, `${next.home} v ${next.away}`)),
        h('span', { class: 'fixture' }, h('span', { class: 'when' }, fmtKickoff(next.ts, h24)))) : h('span', { class: 'widget-sub' }, 'No upcoming fixture listed'),
      last ? h('span', { class: 'fixtures' },
        h('span', { class: 'widget-sub' }, 'Last result'),
        h('span', { class: `fixture is-${outcome(last, cfg.teamId) || 'draw'}` }, h('span', { class: 'teams' }, `${last.home} v ${last.away}`), h('span', { class: 'score' }, `${last.hs}–${last.as}`))) : null,
      h('span', { class: 'widget-note' }, `TheSportsDB · ${f.stale ? 'last updated' : 'updated'} ${timeAgo(f.fetchedAt)}`)
    ];
  }
  return card('football', cfg.teamName || 'Football', 'ball', body, {
    onClick: footballDetail
  });
}

function footballDetail() {
  const cfg = store.settings.widgets.football;
  const f = football;
  const h24 = store.settings.clock.h24;
  const row = (e, kind) => h('div', { class: `row fixture-row is-${kind === 'res' ? outcome(e, cfg.teamId) : 'next'}` },
    h('span', { class: 'row-icon' }, icon(kind === 'res' ? 'check' : 'calendar')),
    h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, `${e.home} v ${e.away}`), h('span', { class: 'row-sub' }, [fmtKickoff(e.ts, h24), e.league, e.venue].filter(Boolean).join(' · '))),
    h('span', { class: 'row-end' }, kind === 'res' ? h('strong', { class: 'score' }, `${e.hs}–${e.as}`) : null));
  const body = h('div', { class: 'page' },
    f.data ? [
      h('div', { class: 'set-section' }, h('h3', { class: 'set-h' }, 'Upcoming'), f.data.upcoming.length ? h('div', { class: 'list' }, f.data.upcoming.map(e => row(e, 'next'))) : h('p', { class: 'muted' }, 'TheSportsDB has no upcoming fixtures listed for this team right now.')),
      h('div', { class: 'set-section' }, h('h3', { class: 'set-h' }, 'Recent results'), f.data.results.length ? h('div', { class: 'list' }, f.data.results.map(e => row(e, 'res'))) : h('p', { class: 'muted' }, 'No recent results returned.')),
      h('div', { class: 'notice' }, icon('info'), h('div', {}, h('p', {}, `Source: TheSportsDB, updated ${timeAgo(f.fetchedAt)}. Scores appear once TheSportsDB records them; this isn't a live minute-by-minute feed.`), f.error ? h('p', {}, `Last refresh failed: ${f.error}.`) : null, f.data.partial ? h('p', {}, 'Part of the data couldn\'t be loaded this time.') : null))
    ] : h('div', { class: 'notice notice-warn' }, icon('info'), h('div', {}, h('p', {}, `Couldn't load fixtures: ${f.error || 'no data yet'}.`), h('p', {}, 'TheSportsDB\'s free key is rate-limited. If this keeps happening, add your own key in Settings › Widgets.'))));
  sheet({
    title: `${cfg.teamName || 'Football'}: fixtures & results`, body,
    actions: [
      { label: 'Refresh', icon: 'refresh', onClick: () => { football.refresh(true); toast('Refreshing fixtures…'); } },
      { label: 'Change team', icon: 'edit', onClick: (close) => { close(); setTimeout(chooseTeam, 200); } }
    ]
  });
}

export async function chooseTeam() {
  const v = await form({ title: 'Football team', icon: 'ball', submitLabel: 'Search', text: 'Search TheSportsDB for a team.', fields: [{ name: 'q', label: 'Team name', placeholder: 'e.g. Leeds United', required: true }] });
  if (!v) return;
  let teams;
  try { teams = await searchTeams(v.q); } catch (e) { toast(`Team search failed: ${e.message}`, { kind: 'error' }); return; }
  if (!teams.length) { toast(`No teams found for "${v.q}"`, { kind: 'error' }); return; }
  const anchor = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
  menu(anchor, teams.slice(0, 8).map(t => ({
    label: t.name, hint: t.league, icon: 'ball',
    onClick: () => {
      store.update('settings', ({ settings }) => { Object.assign(settings.widgets.football, { teamId: t.id, teamName: t.name }); });
      football.refresh(true);
      toast(`Following ${t.name}`);
    }
  })), { title: 'Choose a team' });
}

/* Calendar (stored on this profile; no account needed) */
function calendarCard() {
  const items = upcomingEvents(3);
  return card('calendar', 'Calendar', 'calendar', [
    items.length ? h('span', { class: 'cal-list' }, items.map(e => h('span', { class: 'cal-item' }, h('span', { class: 'd' }, e.date === todayISO() ? (e.time || 'Today') : fmtShortDate(e.date)), h('span', {}, e.title))))
      : [h('span', { class: 'widget-line' }, 'Nothing coming up'), h('span', { class: 'widget-sub' }, 'Press OK to add an event.')],
    h('span', { class: 'widget-note' }, 'Stored on this TV with your profile')
  ], { onClick: openCalendar });
}

function upcomingEvents(n = 50) {
  const t = todayISO();
  return (store.profile().calendar || []).filter(e => e.date >= t)
    .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))).slice(0, n);
}

export function openCalendar() {
  const list = h('div', { class: 'list' });
  const fill = () => {
    clear(list);
    const items = upcomingEvents();
    if (!items.length) list.append(h('div', { class: 'empty' }, icon('calendar'), h('h3', {}, 'No upcoming events'), h('p', {}, 'Add birthdays, matches you want to watch, bin day: anything.')));
    for (const e of items) {
      list.append(h('button', {
        class: 'row', type: 'button',
        onclick: async () => {
          if (await confirm({ title: `Delete "${e.title}"?`, text: `${fmtDate(new Date(e.date + 'T12:00'), 'long')}${e.time ? ' at ' + e.time : ''}`, confirmLabel: 'Delete', danger: true })) {
            store.update('profile', ({ profile }) => { profile.calendar = profile.calendar.filter(x => x.id !== e.id); });
            fill(); draw();
          }
        }
      }, h('span', { class: 'row-icon' }, icon('calendar')), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, e.title), h('span', { class: 'row-sub' }, `${fmtDate(new Date(e.date + 'T12:00'), 'long')}${e.time ? ' · ' + e.time : ''}`)), h('span', { class: 'row-end' }, icon('trash'))));
    }
  };
  fill();
  sheet({
    title: 'Calendar', body: h('div', { class: 'page' },
      h('div', { class: 'notice' }, icon('info'), h('p', {}, 'Events are stored with this profile on this TV. Connecting Google or Apple calendars needs the future sync server (see README), so it isn\'t offered here.')),
      list),
    actions: [{ label: 'Add event', icon: 'plus', onClick: async () => { await addEvent(); fill(); draw(); focus.first(list); } }]
  });
}

async function addEvent() {
  const v = await form({
    title: 'Add event', icon: 'calendar', submitLabel: 'Add',
    fields: [
      { name: 'title', label: 'What', placeholder: 'e.g. Leeds v Sunderland', required: true, maxlength: 60 },
      { name: 'date', label: 'Date', type: 'date', value: todayISO(), required: true, validate: v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? null : 'Use the format YYYY-MM-DD' },
      { name: 'time', label: 'Time (optional)', type: 'time', placeholder: '19:30', validate: v => !v || /^\d{2}:\d{2}$/.test(v) ? null : 'Use the format HH:MM' }
    ]
  });
  if (!v) return;
  store.update('profile', ({ profile }) => { profile.calendar.push({ id: uid('ev'), title: v.title, date: v.date, time: v.time || '' }); });
  toast('Event added');
}

/* Network */
function networkCard() {
  const n = network;
  const i = n.info;
  return card('network', 'Network', n.online ? 'wifi' : 'wifi-off', [
    h('span', { class: 'widget-line' }, h('span', { class: `state-dot ${n.online ? '' : 'is-off'}` }), n.online ? 'Online' : 'Offline'),
    h('dl', { class: 'net-grid' },
      h('dt', {}, 'Response'), h('dd', {}, n.ping != null ? `${n.ping} ms` : 'n/a'),
      i ? [h('dt', {}, 'Speed est.'), h('dd', {}, i.downlink != null ? `${i.downlink} Mb/s${i.effective ? ' (' + i.effective + ')' : ''}` : 'n/a')] : [h('dt', {}, 'Details'), h('dd', {}, 'Not reported by this browser')]),
    h('span', { class: 'widget-note' }, n.pingAt ? `Checked ${timeAgo(n.pingAt)}` : 'Press OK to check')
  ], { onClick: () => { network.measure(); networkDetail(); } });
}

function networkDetail() {
  const n = network, i = n.info;
  dialog({
    title: 'Network status', icon: 'wifi',
    body: h('dl', { class: 'kv' },
      h('dt', {}, 'Connection'), h('dd', {}, n.online ? 'Online' : 'Offline'),
      h('dt', {}, 'Response time'), h('dd', {}, n.ping != null ? `${n.ping} ms to ${location.hostname || 'this site'}` : 'Not measured'),
      h('dt', {}, 'Type'), h('dd', {}, i?.type || (i ? 'Not reported' : 'Not available in this browser')),
      h('dt', {}, 'Speed estimate'), h('dd', {}, i?.downlink != null ? `${i.downlink} Mb/s (browser estimate, capped by the browser)` : 'Not available'),
      h('dt', {}, 'Round trip'), h('dd', {}, i?.rtt != null ? `${i.rtt} ms (browser estimate)` : 'Not available')),
    text: 'Web pages can\'t read Wi-Fi names, signal strength or other devices on your network. The CalzOS launcher will add those where Android TV allows.',
    actions: [{ label: 'Close', kind: 'primary' }]
  });
}

// Live updates
['svc:weather', 'svc:football', 'svc:network'].forEach(t => store.on(t, () => draw()));
setInterval(() => { if (rowEl && store.settings?.widgets?.clock?.enabled) draw(); }, 30_000);
