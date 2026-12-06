import { h, icon, clear, hostOf } from '../core/util.js';
import { store } from '../core/store.js';
import { CATALOG } from '../data/catalog.js';
import { resolveApp, openApp, homeAppIds, addToHome, availability } from '../ui/apps.js';
import { platform } from '../platform/index.js';
import { menu, toast } from '../ui/layers.js';
import { focus } from '../ui/focus.js';
import { guide } from '../services/guide.js';
import { visibleChannels, epgOf, openProgramme, when as whenText, onNow } from '../ui/tv.js';

const SETTINGS_INDEX = [
  { label: 'Theme: light or dark', tab: 'appearance', k: 'theme dark light mode colour' },
  { label: 'Accent colour', tab: 'appearance', k: 'accent colour color highlight' },
  { label: 'Wallpaper', tab: 'appearance', k: 'wallpaper background photo image' },
  { label: 'Hero banner', tab: 'home', k: 'banner hero slides carousel photos disable' },
  { label: 'App layout and tile size', tab: 'home', k: 'layout grid row tile size large small' },
  { label: 'Hidden apps', tab: 'home', k: 'hidden hide unhide apps' },
  { label: 'Live TV guide: region and listings', tab: 'live', k: 'guide epg tv listings region now next schedule live channels' },
  { label: 'Date and time', tab: 'clock', k: 'clock time date 24 hour seconds' },
  { label: 'Widgets: weather, football, calendar, network', tab: 'widgets', k: 'widgets weather football leeds calendar network location team' },
  { label: 'Profiles', tab: 'profiles', k: 'profiles users people avatar name' },
  { label: 'This TV and sync', tab: 'tv', k: 'tv sync televisions device name inputs custom shared' },
  { label: 'Import, export and reset', tab: 'data', k: 'import export backup json reset defaults restore' },
  { label: 'About CalzOS', tab: 'about', k: 'about version help launcher android fire' }
];

export function searchView(shell) {
  let input, results;

  function run() {
    const q = input.value.trim().toLowerCase();
    clear(results);
    if (!q) {
      results.append(h('div', { class: 'empty' }, icon('search'), h('h3', {}, 'Search CalzOS'), h('p', {}, 'Find apps, TV programmes, channels, shortcuts, folders, saved links and settings. Use the keyboard on screen or type.')));
      return;
    }
    const p = store.profile();
    const onHome = new Set(homeAppIds());
    const match = (...s) => s.some(x => x && String(x).toLowerCase().includes(q));
    const groups = [];

    const apps = [];
    for (const id of onHome) { const a = resolveApp(id); if (a && match(a.name, a.baseName, a.category, a.web && hostOf(a.web))) apps.push({ a, on: true }); }
    for (const c of CATALOG) if (!onHome.has(c.id)) { const a = resolveApp(c.id); if (match(a.name, a.category)) apps.push({ a, on: false }); }
    if (apps.length) groups.push(['Apps', apps.map(({ a, on }) => appRow(a, on))]);

    const folders = store.home.items.filter(i => i.kind === 'folder' && match(i.name));
    if (folders.length) groups.push(['Folders', folders.map(f => row('folder', f.name, `${f.items.length} apps`, () => import('../ui/apps.js').then(m => m.openFolder(f.id))))]);

    const saved = p.saved.filter(s => match(s.title, s.url));
    if (saved.length) groups.push(['Saved', saved.map(s => row('bookmark', s.title, hostOf(s.url), () => platform.openUrl(s.url, store.settings.web.openIn)))]);

    const ch = p.channels.filter(c => match(c.name, c.group));
    if (ch.length) groups.push(['Live channels', ch.map(c => row('tv', c.name, c.url ? (c.note || 'Opens live web player') : 'Open in the TV guide', () => (c.url ? platform.openUrl(c.url, store.settings.web.openIn) : shell.go('live'))))]);

    // Programmes in the TV listings (next ~30 hours)
    if (guide.data && q.length >= 2) {
      const hits = [];
      for (const { c } of visibleChannels('all')) {
        const id = epgOf(c);
        if (!id) continue;
        for (const pr of guide.list(id)) if (pr.e > Date.now() && pr.t.toLowerCase().includes(q)) hits.push({ c, pr });
      }
      hits.sort((a, b) => a.pr.s - b.pr.s);
      if (hits.length) groups.push(['On TV', hits.slice(0, 12).map(({ c, pr }) => row(onNow(pr) ? 'play' : 'tv', pr.t, `${onNow(pr) ? 'On now · ' : ''}${c.name} · ${whenText(pr)}`, () => openProgramme(c, pr)))]);
    }

    const inputs = store.state.device.inputs.filter(i => match(i.name, i.label));
    if (inputs.length) groups.push(['Inputs', inputs.map(i => row('input', i.label ? `${i.name}: ${i.label}` : i.name, 'Inputs', () => shell.go('inputs')))]);

    const st = SETTINGS_INDEX.filter(s => match(s.label, s.k));
    if (st.length) groups.push(['Settings', st.map(s => row('settings', s.label, 'Settings', () => shell.go('settings', { tab: s.tab })))]);

    if (!groups.length) {
      results.append(h('div', { class: 'empty' }, icon('search'), h('h3', {}, `Nothing found for "${input.value.trim()}"`), h('p', {}, 'CalzOS searches what\'s on this TV. It doesn\'t search inside Netflix or other apps.')));
      return;
    }
    for (const [title, rows] of groups) results.append(h('div', { class: 'results-group' }, h('h3', { class: 'results-title' }, title), h('div', { class: 'list' }, rows)));
  }

  function appRow(a, on) {
    const av = availability(a);
    const el = h('button', { class: 'row', type: 'button' },
      h('span', { class: 'row-icon is-brand', vars: { '--bg': a.tile.bg, '--bg2': a.tile.bg2 || a.tile.bg, '--fg': a.tile.fg } }, a.name.slice(0, 1)),
      h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, a.name), h('span', { class: 'row-sub' }, `${on ? 'On Home' : 'Not on Home'} · ${av.label}`)),
      h('span', { class: 'row-end' }, on ? icon('play') : h('span', { class: 'tag' }, icon('plus'), 'Add')));
    el.addEventListener('click', () => {
      if (on) { openApp(a.id); return; }
      menu(el, [
        { label: 'Add to Home', icon: 'plus', onClick: () => { addToHome(a.id); run(); } },
        { label: a.web ? 'Open web player' : 'Open', icon: 'play', onClick: () => openApp(a.id) }
      ], { title: a.name });
    });
    return el;
  }

  function row(ic, title, sub, onClick) {
    return h('button', { class: 'row', type: 'button', onclick: onClick },
      h('span', { class: 'row-icon' }, icon(ic)),
      h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, title), sub ? h('span', { class: 'row-sub' }, sub) : null),
      h('span', { class: 'row-end' }, icon('chevron')));
  }

  function keyboard() {
    const keys = 'abcdefghijklmnopqrstuvwxyz1234567890'.split('');
    const type = (ch) => { input.value += ch; run(); };
    return h('div', { class: 'osk', 'data-nav-group': 'osk', 'aria-label': 'On-screen keyboard' },
      keys.map(k => h('button', { type: 'button', onclick: () => type(k), 'aria-label': k }, k)),
      h('button', { type: 'button', class: 'wide2', onclick: () => type(' ') }, 'Space'),
      h('button', { type: 'button', class: 'wide2', onclick: () => { input.value = input.value.slice(0, -1); run(); }, 'aria-label': 'Delete' }, icon('backspace'), 'Delete'),
      h('button', { type: 'button', class: 'wide2', onclick: () => { input.value = ''; run(); } }, 'Clear'));
  }

  return {
    id: 'search', title: 'Search',
    mount(el) {
      input = h('input', { class: 'input search-input', type: 'search', placeholder: 'Search apps, shortcuts and settings', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
      input.addEventListener('input', run);
      results = h('div', { class: 'results', 'aria-live': 'polite' });
      el.append(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', {}, h('h1', { class: 'page-title' }, 'Search'))),
        h('div', { class: 'search-layout' },
          h('div', {}, h('div', { class: 'search-box' }, icon('search'), input), keyboard()),
          results)));
      run();
    },
    show(params) { if (params?.q != null) { input.value = params.q; run(); } },
    focusDefault() { return focus.set(document.querySelector('.osk button')); },
    refresh() { if (input?.value) run(); }
  };
}
