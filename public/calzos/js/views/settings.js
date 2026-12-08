import { h, icon, clear, uid, initials, normaliseUrl } from '../core/util.js';
import { store } from '../core/store.js';
import { media } from '../core/media.js';
import { ACCENTS, WALLPAPERS, HERO_ART, PROFILE_COLOURS, defaultSettings, defaultHome, defaultSlides } from '../core/defaults.js';
import { fmtTime, fmtDate } from '../core/format.js';
import { buildExport, downloadJSON, applyImport } from '../core/sync.js';
import { platform } from '../platform/index.js';
import { resolveApp, showApp, forgetTileMisses } from '../ui/apps.js';
import { weather } from '../services/weather.js';
import { football } from '../services/football.js';
import { chooseLocation, chooseTeam, openCalendar } from '../ui/widgets.js';
import { dialog, form, confirm, toast } from '../ui/layers.js';
import { focus } from '../ui/focus.js';
import { VERSION } from '../version.js';
import { REGIONS, GUIDE_SOURCE, GUIDE_SOURCE_NAME } from '../data/channels.js';
import { guide } from '../services/guide.js';
import { forgetChannelMisses } from '../ui/chanicon.js';

const TABS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'home', label: 'Home screen', icon: 'layout' },
  { id: 'live', label: 'Live TV guide', icon: 'tv' },
  { id: 'clock', label: 'Date & time', icon: 'clock' },
  { id: 'widgets', label: 'Widgets', icon: 'widgets' },
  { id: 'profiles', label: 'Profiles', icon: 'users' },
  { id: 'tv', label: 'This TV & sync', icon: 'sync' },
  { id: 'data', label: 'Backup & reset', icon: 'data' },
  { id: 'about', label: 'About', icon: 'info' }
];

/* ---------- Small control builders ---------- */
const set = (fn, topic = 'settings') => store.update(topic, ({ settings, home, profile, device }) => fn(settings, { home, profile, device }));

function row(label, desc, control, { stack = false, k } = {}) {
  return h('div', { class: `set-row ${stack ? 'is-stack' : ''}`, 'data-k': k || null },
    h('div', {}, h('div', { class: 'set-label' }, label), desc ? h('div', { class: 'set-desc' }, desc) : null),
    h('div', { class: 'set-control' }, control));
}

function seg(k, options, value, onChange, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label || k },
    options.map(([v, text]) => h('button', {
      type: 'button', 'data-k': `${k}=${v}`, 'aria-pressed': String(v === value),
      onclick: () => { if (v !== value) onChange(v); }
    }, text)));
}

function toggle(k, value, onChange, label) {
  return h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(!!value), 'aria-label': label, 'data-k': k, onclick: () => onChange(!value) });
}

function btn(k, label, onClick, { kind = '', ic } = {}) {
  return h('button', { class: `btn btn-sm ${kind ? 'btn-' + kind : ''}`, type: 'button', 'data-k': k, onclick: onClick }, ic ? icon(ic) : null, label);
}

function sectionEl(title, ...rows) {
  return h('section', { class: 'set-section' }, title ? h('h2', { class: 'set-h' }, title) : null, rows);
}

/* ---------- View ---------- */
export function settingsView(shell) {
  let nav, panel, tab = 'appearance';

  function draw() {
    const keep = panel.contains(document.activeElement) ? document.activeElement.closest('[data-k]')?.dataset.k : null;
    const scroll = panel.scrollTop;
    clear(panel);
    const fn = { appearance, home: homeTab, live: liveTab, clock, widgets, profiles, tv, data, about }[tab];
    panel.append(...[].concat(fn()));
    panel.scrollTop = scroll;
    if (keep) {
      const el = panel.querySelector(`[data-k="${CSS.escape(keep)}"]`);
      if (el) focus.set(el.matches('button, input') ? el : el.querySelector('button, input') || el, { scroll: false });
    }
  }

  function selectTab(id, { focusPanel = false } = {}) {
    tab = id;
    nav.querySelectorAll('.settings-tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    panel.scrollTop = 0;
    draw();
    if (focusPanel) requestAnimationFrame(() => focus.first(panel));
  }

  /* Appearance */
  function appearance() {
    const s = store.settings;
    const wp = s.wallpaper;
    const wpCards = WALLPAPERS.map(w => h('button', {
      class: 'wp-card', type: 'button', 'data-k': `wp=${w.id}`, 'aria-pressed': String(wp.kind === 'preset' && wp.value === w.id), 'aria-label': `Wallpaper ${w.name}`,
      onclick: () => setWallpaper({ kind: 'preset', value: w.id })
    }, h('span', { class: `wp-swatch wp-${w.id}` }), h('span', { class: 'wp-name' }, w.name)));
    const hasPhoto = wp.kind === 'photo' || wp.kind === 'url';
    const photoCard = h('button', { class: `wp-card ${hasPhoto ? '' : 'is-empty'}`, type: 'button', 'data-k': 'wp=photo', 'aria-pressed': String(hasPhoto), onclick: pickWallpaper },
      hasPhoto ? h('span', { class: 'wp-swatch wp-photo' }) : icon('image'), h('span', { class: 'wp-name' }, hasPhoto ? 'Your photo (change…)' : 'Your photo…'));
    if (wp.kind === 'photo' || wp.kind === 'url') media.url(wp.value).then(u => u && photoCard.firstChild.style.setProperty('--wp-url', `url("${u}")`));
    const colourCard = h('button', { class: 'wp-card', type: 'button', 'data-k': 'wp=colour', 'aria-pressed': String(wp.kind === 'colour'), onclick: pickColour, vars: { '--wp-colour': wp.kind === 'colour' ? wp.value : '#2a2c33' } },
      h('span', { class: 'wp-swatch wp-colour' }), h('span', { class: 'wp-name' }, 'Solid colour…'));

    return [
      sectionEl('Theme',
        row('Theme', 'Dark suits most living rooms; light works well in bright rooms.', seg('theme', [['dark', 'Dark'], ['light', 'Light']], s.theme, v => set(x => { x.theme = v; }))),
        row('Accent colour', 'Used for the focus highlight and small details.', h('div', { class: 'swatches' },
          ACCENTS.map(a => h('button', { class: 'swatch', type: 'button', 'data-k': `accent=${a.id}`, 'aria-pressed': String(s.accent.toLowerCase() === a.value), 'aria-label': a.name, vars: { '--sw': a.value }, onclick: () => set(x => { x.accent = a.value; }) }, icon('check'))),
          h('button', { class: 'swatch', type: 'button', 'data-k': 'accent=custom', 'aria-label': 'Custom colour', 'aria-pressed': String(!ACCENTS.some(a => a.value === s.accent.toLowerCase())), vars: { '--sw': 'conic-gradient(#f43f5e, #f59e0b, #84cc16, #06b6d4, #8b5cf6, #f43f5e)' }, onclick: customAccent }, icon('check'))
        ), { stack: true })),
      sectionEl('Wallpaper',
        row('Background', 'Pick a CalzOS wallpaper, use your own photo or choose a colour. Photos stay on this TV.', h('div', { class: 'wp-grid' }, wpCards, photoCard, colourCard), { stack: true }),
        wp.kind === 'photo' || wp.kind === 'url' ? row('Darken photo', 'Keeps tiles and text readable over busy photos.', seg('dim', [[0, 'None'], [0.25, 'Light'], [0.45, 'Medium'], [0.65, 'Strong']], s.dim, v => set(x => { x.dim = v; }))) : null),
      sectionEl('Motion & hints',
        row('Animations', 'Reduce motion if animations feel slow on an older TV.', seg('motion', [['full', 'Full'], ['reduced', 'Reduced']], s.motion, v => set(x => { x.motion = v; }))),
        row('Remote hints', 'The small "OK / Hold OK / Back" guide in the corner.', toggle('hints', s.hints, v => set(x => { x.hints = v; }), 'Remote hints')))
    ];
  }

  async function customAccent() {
    const v = await form({ title: 'Custom accent colour', icon: 'palette', fields: [{ name: 'c', label: 'Colour (hex)', value: store.settings.accent, placeholder: '#22d3ee', validate: v => /^#[0-9a-f]{6}$/i.test(v) ? null : 'Use a colour like #22d3ee' }] });
    if (v) set(x => { x.accent = v.c.toLowerCase(); });
  }

  function setWallpaper(next) {
    const old = store.settings.wallpaper;
    set(x => { x.wallpaper = next; });
    if (old.kind === 'photo' && old.value !== next.value) media.remove(old.value);
  }

  function pickWallpaper() {
    const file = h('input', { type: 'file', accept: 'image/*', class: 'file-input' });
    const url = h('input', { class: 'input', type: 'url', placeholder: 'https://… image address', autocomplete: 'off' });
    const d = dialog({
      title: 'Your photo as wallpaper', icon: 'image',
      text: 'Choose a photo from this device, or paste the address of an image online. Uploaded photos are resized for 4K and kept on this TV only.',
      body: h('div', { class: 'form' }, h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Image address'), url), file),
      actions: [
        { label: 'Choose photo…', kind: 'ghost', icon: 'upload', onClick: () => { file.click(); return false; } },
        { label: 'Cancel', kind: 'ghost' },
        { label: 'Use address', kind: 'primary', onClick: () => { const u = normaliseUrl(url.value); if (!u) { toast('Enter an https:// image address', { kind: 'error' }); return false; } setWallpaper({ kind: 'url', value: u }); } }
      ]
    });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try { const ref = await media.put(f); setWallpaper({ kind: 'photo', value: ref }); d.close(); toast('Wallpaper updated'); }
      catch { toast('Couldn\'t save that photo on this TV', { kind: 'error' }); }
    });
  }

  async function pickColour() {
    const cur = store.settings.wallpaper;
    const v = await form({ title: 'Solid colour wallpaper', icon: 'palette', fields: [{ name: 'c', label: 'Colour (hex)', value: cur.kind === 'colour' ? cur.value : '#14161b', validate: v => /^#[0-9a-f]{6}$/i.test(v) ? null : 'Use a colour like #14161b' }] });
    if (v) setWallpaper({ kind: 'colour', value: v.c });
  }

  /* Home screen */
  function homeTab() {
    const s = store.settings;
    const home = store.home;
    const slides = s.hero.slides;
    const slideRows = slides.map((sl, i) => {
      const thumb = h('span', { class: `slide-thumb ${sl.kind === 'photo' ? 'is-photo' : sl.kind === 'info' ? 'is-info' : 'art-' + (sl.art || 'aurora')}` });
      if (sl.kind === 'photo') media.url(sl.media).then(u => u && thumb.style.setProperty('--photo', `url("${u}")`));
      const title = sl.kind === 'info' ? 'Today (live info card)' : sl.title || (sl.kind === 'photo' ? 'Photo' : 'Slide');
      const sub = sl.kind === 'info' ? 'Time, weather, next fixture and next event' : sl.kind === 'photo' ? (sl.text || 'Your photo') : (sl.text || '');
      return h('div', { class: 'set-row slide-row', 'data-k': `slide-${sl.id}` },
        thumb,
        h('div', {}, h('div', { class: 'set-label' }, title), h('div', { class: 'set-desc' }, sub)),
        h('div', { class: 'set-control' },
          toggle(`slide-on-${sl.id}`, sl.enabled, v => set(x => { x.hero.slides[i].enabled = v; }), `Show ${title}`),
          sl.kind !== 'info' ? btn(`slide-edit-${sl.id}`, 'Edit', () => editSlide(i), { ic: 'edit' }) : null,
          i > 0 ? h('button', { class: 'btn btn-sm btn-icon', type: 'button', 'data-k': `slide-up-${sl.id}`, 'aria-label': 'Move up', onclick: () => set(x => { const a = x.hero.slides; [a[i - 1], a[i]] = [a[i], a[i - 1]]; }) }, icon('arrow-up')) : null,
          i < slides.length - 1 ? h('button', { class: 'btn btn-sm btn-icon', type: 'button', 'data-k': `slide-down-${sl.id}`, 'aria-label': 'Move down', onclick: () => set(x => { const a = x.hero.slides; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }) }, icon('arrow-down')) : null,
          h('button', { class: 'btn btn-sm btn-icon', type: 'button', 'data-k': `slide-del-${sl.id}`, 'aria-label': 'Delete slide', onclick: () => deleteSlide(i) }, icon('trash'))));
    });

    return [
      sectionEl('Hero banner',
        row('Show the banner', 'The large banner at the top of Home. It never shows adverts.', toggle('hero', s.hero.enabled, v => set(x => { x.hero.enabled = v; }), 'Show the banner')),
        s.hero.enabled ? row('Change slides automatically', null, h('div', { class: 'row-inline' },
          toggle('hero-auto', s.hero.autoplay, v => set(x => { x.hero.autoplay = v; }), 'Change slides automatically'),
          s.hero.autoplay ? seg('hero-int', [[6, '6s'], [8, '8s'], [12, '12s'], [20, '20s']], s.hero.interval, v => set(x => { x.hero.interval = v; })) : null)) : null,
        s.hero.enabled ? h('div', { class: 'slide-list' }, slideRows.length ? slideRows : h('p', { class: 'muted' }, 'No slides. Add one below, or turn the banner off.')) : null,
        s.hero.enabled ? h('div', { class: 'row-inline' },
          btn('add-photo', 'Add photo slide', addPhotoSlide, { ic: 'image' }),
          btn('add-art', 'Add message slide', addArtSlide, { ic: 'plus' }),
          !slides.some(x => x.kind === 'info') ? btn('add-info', 'Add Today card', () => set(x => { x.hero.slides.push({ id: uid('sl'), kind: 'info', art: 'dunes', enabled: true, eyebrow: 'Today' }); }), { ic: 'calendar' }) : null,
          btn('restore-slides', 'Restore CalzOS slides', async () => { if (await confirm({ title: 'Restore the original slides?', text: 'Your own slides are removed.', confirmLabel: 'Restore' })) set(x => { x.hero.slides = defaultSlides(); }); }, { ic: 'refresh', kind: 'ghost' })) : null),
      sectionEl('Apps',
        row('Add apps', 'Streaming services, website shortcuts and folders for Home.', btn('add-apps', 'Add apps', () => shell.go('addapps'), { ic: 'apps-add' })),
        row('Layout', 'Grid shows all your apps; a single row scrolls sideways.', seg('layout', [['grid', 'Grid'], ['row', 'Single row']], s.layout, v => set(x => { x.layout = v; }))),
        row('Tile size', 'Large is easiest to read from the sofa. Individual tiles can be made wide from their options.', seg('tile', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], s.tileSize, v => set(x => { x.tileSize = v; }))),
        row('Show app names', 'Adds the name under each tile all the time, not just when selected.', toggle('labels', s.showLabels, v => set(x => { x.showLabels = v; }), 'Show app names')),
        row('Tile images', 'Logo files added to calzos/assets/tiles appear within 12 hours. Check now to pick them up straight away.', btn('tiles-check', 'Check for new images', () => { forgetTileMisses(); store.emit('home'); toast('Checking for tile images…'); }, { ic: 'image' })),
        row('Open websites', 'Where web players and shortcuts open in the browser.', seg('openin', [['tab', 'New tab'], ['same', 'Same tab']], s.web.openIn, v => set(x => { x.web.openIn = v; })))),
      sectionEl('Hidden apps',
        home.hidden.length ? home.hidden.map(id => {
          const a = resolveApp(id);
          return a ? row(a.name, 'Hidden from Home', btn(`unhide-${id}`, 'Show on Home', () => { showApp(id); toast(`${a.name} is back on Home`); }, { ic: 'eye' })) : null;
        }) : h('p', { class: 'muted' }, 'No hidden apps. Hold OK on an app on Home and choose "Hide from Home".')),
      sectionEl('Reset',
        row('Reset Home layout', 'Puts the original apps back in their original order. Your website shortcuts are kept but removed from Home.', btn('reset-home', 'Reset layout', async () => {
          if (await confirm({ title: 'Reset the Home layout?', text: 'Folders, pins, wide tiles and app order go back to the defaults.', confirmLabel: 'Reset', danger: true })) { store.update('home', ({ home }) => { Object.assign(home, defaultHome()); }); toast('Home layout reset'); }
        }, { kind: 'ghost', ic: 'refresh' })))
    ];
  }

  async function editSlide(i) {
    const sl = store.settings.hero.slides[i];
    const fields = [
      { name: 'title', label: sl.kind === 'photo' ? 'Caption title (optional)' : 'Headline', value: sl.title || '', maxlength: 60, required: sl.kind !== 'photo' },
      { name: 'text', label: sl.kind === 'photo' ? 'Caption (optional)' : 'Description', value: sl.text || '', maxlength: 160 }
    ];
    if (sl.kind === 'art') {
      fields.unshift({ name: 'eyebrow', label: 'Small label (optional)', value: sl.eyebrow || '', maxlength: 24 });
      fields.push({ name: 'label', label: 'Button text (optional)', value: sl.action?.label || '', maxlength: 24 });
      fields.push({ name: 'target', label: 'Button opens (optional)', value: sl.action?.target || '', placeholder: 'e.g. app:netflix, settings:widgets or a web address', hint: 'Use app:<id>, settings:<tab>, view:<screen> or https://…' });
    }
    const v = await form({ title: 'Edit slide', icon: 'edit', fields });
    if (!v) return;
    set(x => {
      const t = x.hero.slides[i];
      t.title = v.title; t.text = v.text;
      if (t.kind === 'art') {
        t.eyebrow = v.eyebrow;
        const target = v.target ? (/^(app|settings|view|action):/.test(v.target) ? v.target : normaliseUrl(v.target) ? 'url:' + normaliseUrl(v.target) : '') : '';
        t.action = v.label && target ? { label: v.label, target } : null;
      }
    });
  }

  async function deleteSlide(i) {
    const sl = store.settings.hero.slides[i];
    if (!await confirm({ title: 'Delete this slide?', confirmLabel: 'Delete', danger: true })) return;
    set(x => { x.hero.slides.splice(i, 1); });
    if (sl.kind === 'photo') media.remove(sl.media);
  }

  function addPhotoSlide() {
    const file = h('input', { type: 'file', accept: 'image/*', class: 'file-input' });
    const url = h('input', { class: 'input', type: 'url', placeholder: 'https://… image address', autocomplete: 'off' });
    const cap = h('input', { class: 'input', type: 'text', placeholder: 'e.g. Whitby, summer 2025', maxlength: 60, autocomplete: 'off' });
    const add = (ref) => set(x => { x.hero.slides.push({ id: uid('sl'), kind: 'photo', media: ref, enabled: true, title: cap.value.trim(), text: '' }); });
    const d = dialog({
      title: 'Add a photo slide', icon: 'image',
      text: 'Wide landscape photos look best. Uploaded photos are kept on this TV.',
      body: h('div', { class: 'form' },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Caption (optional)'), cap),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Image address'), url), file),
      actions: [
        { label: 'Choose photo…', kind: 'ghost', icon: 'upload', onClick: () => { file.click(); return false; } },
        { label: 'Cancel', kind: 'ghost' },
        { label: 'Use address', kind: 'primary', onClick: () => { const u = normaliseUrl(url.value); if (!u) { toast('Enter an https:// image address', { kind: 'error' }); return false; } add(u); } }
      ]
    });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try { add(await media.put(f)); d.close(); toast('Photo slide added'); }
      catch { toast('Couldn\'t save that photo on this TV', { kind: 'error' }); }
    });
  }

  async function addArtSlide() {
    const v = await form({ title: 'Add message slide', icon: 'plus', text: 'A slide with CalzOS artwork and your own words: a welcome message, house Wi-Fi details for guests, anything useful.', fields: [
      { name: 'title', label: 'Headline', required: true, maxlength: 60 },
      { name: 'text', label: 'Description (optional)', maxlength: 160 },
      { name: 'art', label: `Artwork (${HERO_ART.map(a => a.id).join(', ')})`, value: HERO_ART[Math.floor(Math.random() * HERO_ART.length)].id, validate: v => HERO_ART.some(a => a.id === v) ? null : `Choose one of: ${HERO_ART.map(a => a.id).join(', ')}` }
    ] });
    if (!v) return;
    set(x => { x.hero.slides.push({ id: uid('sl'), kind: 'art', art: v.art, enabled: true, eyebrow: '', title: v.title, text: v.text, action: null }); });
  }

  /* Live TV guide */
  function liveTab() {
    const g = store.settings.guide;
    const srcKind = !g.source || g.source === 'sky' ? 'sky' : g.source === 'freeview' || g.source === GUIDE_SOURCE ? 'freeview' : 'custom';
    return [
      sectionEl('TV guide',
        row('TV region', 'BBC One, ITV1 and Channel 4 listings follow your region.', btn('g-region', REGIONS.find(r => r.id === g.region)?.name || 'Choose region', (e) => {
          import('../ui/layers.js').then(m => m.menu(e.currentTarget, REGIONS.map(r => ({ label: r.name, icon: r.id === g.region ? 'check' : 'globe', onClick: () => { set(x => { x.guide.region = r.id; }); guide.refresh(); } })), { title: 'TV region' }));
        }, { ic: 'globe' })),
        row('Open Live TV as', null, seg('g-view', [['channels', 'Live Channels'], ['nownext', 'Now & Next'], ['grid', 'Guide']], g.view === 'watchlist' ? 'channels' : g.view, v => set(x => { x.guide.view = v; }))),
        row('On TV now on Home', 'Shows your favourite channels (or the first eight) with what\'s on, below your apps.', toggle('g-home', g.homeRow !== false, v => set(x => { x.guide.homeRow = v; }), 'On TV now on Home')),
        row('Watchlist reminders', 'When to remind you about programmes on your Watchlist.', seg('g-remind', [[-1, 'Off'], [0, 'At start'], [2, '2 min before'], [5, '5 min'], [10, '10 min']], g.remind ?? 2, v => set(x => { x.guide.remind = v; }))),
        row('Notifications', 'Also show reminders as system notifications when CalzOS is in the background. Your browser asks for permission. Reminders only work while CalzOS is open.', toggle('g-notify', !!g.notify, async v => {
          if (v && 'Notification' in window && Notification.permission !== 'granted') {
            const r = await Notification.requestPermission().catch(() => 'denied');
            if (r !== 'granted') { toast('Notifications weren\'t allowed by this browser', { kind: 'error' }); return; }
          }
          if (v && !('Notification' in window)) { toast('This browser doesn\'t support notifications', { kind: 'error' }); return; }
          set(x => { x.guide.notify = v; });
        }, 'Notifications')),
        row('Channels', 'Reorder, rename, add or remove channels and set their live stream links from the Live TV screen. Add NOW, discovery+ or HBO Max (TNT Sports) channels with Channels › Streaming services.', btn('g-channels', 'Open Live TV', () => shell.go('live'), { ic: 'tv' }))),
      sectionEl('Listings',
        row('Source', srcKind === 'sky' ? 'Sky\'s TV guide, read directly by this TV. Covers Freeview, NOW, discovery+ and TNT Sports channels, with programme artwork. If it can\'t be reached, CalzOS uses Freeview-EPG instead.'
          : srcKind === 'freeview' ? 'Freeview-EPG: free Freeview listings file on GitHub. Pay channels (NOW, TNT Sports, most of discovery+) have no listings.'
            : `Your XMLTV file: ${g.source}`,
          h('div', { class: 'row-inline' },
            seg('g-src', [['sky', 'Sky TV guide'], ['freeview', 'Freeview-EPG'], ['custom', 'XMLTV file']], srcKind, async v => {
              if (v === 'custom') {
                const f = await form({ title: 'XMLTV file', icon: 'tv', text: 'Advanced: the web address of any XMLTV file. Its server must allow cross-origin requests (CORS), and its domain must be added to the Content-Security-Policy in calzos/index.html.', fields: [{ name: 'u', label: 'XMLTV file address', value: srcKind === 'custom' ? g.source : '', placeholder: 'https://…/epg.xml', validate: x => normaliseUrl(x) ? null : 'Enter a web address' }] });
                if (!f) return;
                set(x => { x.guide.source = normaliseUrl(f.u); });
              } else set(x => { x.guide.source = v; });
              guide.refresh(true);
            }, 'Listings source')), { stack: true }),
        row('Channel icons', 'CalzOS draws an original icon for every channel. To use your own images, add files to calzos/assets/channels (see the README there). New files appear within 12 hours, or check now.', btn('g-icons', 'Check for new channel icons', () => { forgetChannelMisses(); store.emit('svc:guide'); toast('Checking for channel icons…'); }, { ic: 'image' })),
        row('Last updated', guide.data ? `${new Date(guide.data.fetchedAt).toLocaleString('en-GB')} from ${guide.sourceName(guide.data.loadedFrom || guide.data.source)}${guide.fallback ? ' · ' + guide.fallback : ''}${guide.error ? ' · last refresh failed: ' + guide.error : ''}` : 'Listings download when you open Live TV.', btn('g-refresh', 'Refresh now', () => { guide.refresh(true); toast('Refreshing listings…'); }, { ic: 'refresh' })))
    ];
  }

  /* Date & time */
  function clock() {
    const c = store.settings.clock;
    const now = new Date();
    return [
      sectionEl('Clock',
        row('Preview', null, h('span', { class: 'clock' }, [fmtDate(now, c.date), fmtTime(now, { h24: c.h24, seconds: c.seconds })].filter(Boolean).join('  |  '))),
        row('Show date & time', 'Top right of every screen.', toggle('clock-show', c.show, v => set(x => { x.clock.show = v; }), 'Show date and time')),
        row('24-hour clock', null, toggle('clock-24', c.h24, v => set(x => { x.clock.h24 = v; }), '24-hour clock')),
        row('Show seconds', null, toggle('clock-sec', c.seconds, v => set(x => { x.clock.seconds = v; }), 'Show seconds')),
        row('Date', null, seg('clock-date', [['long', 'Saturday 7 November'], ['short', 'Sat 7 Nov'], ['off', 'Hide']], c.date, v => set(x => { x.clock.date = v; })))),
      sectionEl(null, h('p', { class: 'muted' }, `Time and time zone come from this device (${Intl.DateTimeFormat().resolvedOptions().timeZone}). Change them in your TV's or computer's system settings.`))
    ];
  }

  /* Widgets */
  function widgets() {
    const w = store.settings.widgets;
    return [
      sectionEl('On Home',
        row('Widget row', 'Shows your widgets below the apps.', toggle('w-row', w.row, v => set(x => { x.widgets.row = v; }), 'Widget row'))),
      sectionEl('Widgets',
        row('Clock', 'Large time and date card.', toggle('w-clock', w.clock.enabled, v => set(x => { x.widgets.clock.enabled = v; }), 'Clock widget')),
        row('Weather', w.weather.place ? `${w.weather.place.name}${w.weather.place.region ? ', ' + w.weather.place.region : ''} · Open-Meteo` : 'Live weather from Open-Meteo once you choose a location.', h('div', { class: 'row-inline' },
          w.weather.enabled ? btn('w-loc', w.weather.place ? 'Change location' : 'Set location', chooseLocation, { ic: 'globe' }) : null,
          w.weather.enabled ? seg('w-unit', [['c', '°C'], ['f', '°F']], w.weather.unit, v => { set(x => { x.widgets.weather.unit = v; }); weather.refresh(true); }) : null,
          toggle('w-weather', w.weather.enabled, v => { set(x => { x.widgets.weather.enabled = v; }); weather.refresh(); }, 'Weather widget'))),
        row('Football', `${w.football.teamName} · fixtures and results from TheSportsDB`, h('div', { class: 'row-inline' },
          w.football.enabled ? btn('w-team', 'Change team', chooseTeam, { ic: 'ball' }) : null,
          w.football.enabled ? btn('w-key', w.football.apiKey && w.football.apiKey !== '123' ? 'API key set' : 'API key', async () => {
            const v = await form({ title: 'TheSportsDB API key', icon: 'ball', text: 'CalzOS uses TheSportsDB\'s free public key ("123"), which is rate-limited. If you have your own key, enter it here. It\'s stored on this TV only.', fields: [{ name: 'k', label: 'API key', value: w.football.apiKey, placeholder: '123', maxlength: 64 }] });
            if (v) { set(x => { x.widgets.football.apiKey = v.k || '123'; }); football.refresh(true); }
          }, { ic: 'lock' }) : null,
          toggle('w-football', w.football.enabled, v => { set(x => { x.widgets.football.enabled = v; }); football.refresh(); }, 'Football widget'))),
        row('Calendar', 'Your own events, stored with this profile.', h('div', { class: 'row-inline' },
          w.calendar.enabled ? btn('w-cal', 'Open calendar', openCalendar, { ic: 'calendar' }) : null,
          toggle('w-calendar', w.calendar.enabled, v => set(x => { x.widgets.calendar.enabled = v; }), 'Calendar widget'))),
        row('Network', 'Online status and response time. Wi-Fi details need the launcher.', toggle('w-network', w.network.enabled, v => set(x => { x.widgets.network.enabled = v; }), 'Network widget'))),
      sectionEl('Where widget data comes from',
        h('div', { class: 'notice' }, icon('info'), h('div', {},
          h('p', {}, 'Weather: Open-Meteo (open-meteo.com), free and keyless. Football: TheSportsDB (thesportsdb.com). Neither needs an account, and CalzOS sends them only the location or team you choose.'),
          h('p', {}, 'If a source can\'t be reached, the widget says so and shows the last real result with its age. CalzOS never fills in sample data.'))))
    ];
  }

  /* Profiles */
  function profiles() {
    const active = store.profile();
    return [
      sectionEl('Profiles on this TV',
        h('div', { class: 'profile-cards' },
          store.profiles().map(p => h('button', { class: 'profile-card', type: 'button', 'data-k': `prof-${p.id}`, onclick: () => { if (p.id !== active.id) { store.switchProfile(p.id); toast(`Switched to ${p.name}`); } } },
            h('span', { class: 'avatar avatar-lg', vars: { '--av': p.color } }, initials(p.name)),
            h('span', { class: 'pc-name' }, p.name),
            h('span', { class: 'pc-sub' }, p.id === active.id ? 'Current profile' : 'Switch to this profile'))),
          h('button', { class: 'profile-card', type: 'button', 'data-k': 'prof-add', onclick: () => import('./profiles.js').then(m => m.createProfileFlow()) },
            h('span', { class: 'avatar avatar-lg', vars: { '--av': '#3a3d45' } }, icon('plus')),
            h('span', { class: 'pc-name' }, 'Add profile'),
            h('span', { class: 'pc-sub' }, 'Own apps, layout and look')))),
      sectionEl(`Edit ${active.name}`,
        row('Name', null, btn('p-name', 'Rename', async () => {
          const v = await form({ title: 'Rename profile', icon: 'user', fields: [{ name: 'n', label: 'Name', value: active.name, required: true, maxlength: 24 }] });
          if (v) store.update('profile', ({ profile }) => { profile.name = v.n; });
        }, { ic: 'edit' })),
        row('Colour', null, h('div', { class: 'swatches' }, PROFILE_COLOURS.map(c => h('button', { class: 'swatch', type: 'button', 'data-k': `pc-${c}`, 'aria-label': `Colour ${c}`, 'aria-pressed': String(active.color === c), vars: { '--sw': c }, onclick: () => store.update('profile', ({ profile }) => { profile.color = c; }) }, icon('check'))))),
        row('Delete profile', store.profiles().length > 1 ? 'Removes this profile\'s apps, settings, saved links and calendar from this TV.' : 'You need at least one profile.', btn('p-del', 'Delete', async () => {
          if (store.profiles().length <= 1) { toast('You need at least one profile', { kind: 'error' }); return; }
          if (await confirm({ title: `Delete ${active.name}?`, text: 'This can\'t be undone unless you have a backup.', confirmLabel: 'Delete profile', danger: true })) { store.removeProfile(active.id); toast('Profile deleted'); }
        }, { kind: 'ghost', ic: 'trash' })))
    ];
  }

  /* This TV & sync */
  function tv() {
    const d = store.state.device;
    const caps = platform.capabilities;
    const capRow = (label, on, note) => h('div', { class: 'set-row' }, h('div', {}, h('div', { class: 'set-label' }, label), note ? h('div', { class: 'set-desc' }, note) : null), h('span', { class: `tag ${on ? 'tag-live' : 'tag-demo'}` }, on ? 'Available' : 'Launcher only'));
    return [
      sectionEl('This TV',
        row('TV name', 'Helps you tell your televisions apart in backups and, later, the sync server.', btn('tv-name', d.name, async () => {
          const v = await form({ title: 'Name this TV', icon: 'tv', fields: [{ name: 'n', label: 'TV name', value: d.name, placeholder: 'e.g. Living room', required: true, maxlength: 24 }] });
          if (v) store.update('device', ({ device }) => { device.name = v.n; });
        }, { ic: 'edit' })),
        row('TV number', 'CalzOS is designed for up to four TVs.', seg('tv-slot', [[1, 'TV 1'], [2, 'TV 2'], [3, 'TV 3'], [4, 'TV 4'], [null, 'Not set']], d.slot, v => store.update('device', ({ device }) => { device.slot = v; })))),
      sectionEl('Settings across TVs',
        row('This TV uses', d.mode === 'shared' ? 'Shared: this TV follows each profile\'s settings and Home layout. Import the same backup on every TV to keep them matching.' : 'Customised: this TV keeps its own look and Home layout for each profile. Shared data (shortcuts, saved links, calendar) still belongs to the profile.',
          seg('tv-mode', [['shared', 'Shared settings'], ['custom', 'Customise this TV']], d.mode, async v => {
            if (v === 'shared' && !await confirm({ title: 'Go back to shared settings?', text: 'This TV\'s own look and layout are discarded and it follows each profile\'s settings again.', confirmLabel: 'Use shared settings' })) return;
            store.setDeviceMode(v);
            toast(v === 'custom' ? 'This TV now keeps its own settings' : 'This TV now uses shared settings');
          }), { stack: true }),
        d.mode === 'custom' ? row('Share this TV\'s setup', 'Copies this TV\'s look and layout to the profile, so other TVs that follow the profile get it too.', btn('tv-push', 'Copy to profile', () => { store.pushLocalToProfile(); toast('Copied to the profile'); }, { ic: 'upload' })) : null,
        h('div', { class: 'notice' }, icon('sync'), h('div', {},
          h('p', {}, 'Automatic sync between your four TVs needs a small sync server, which isn\'t part of the website version. Until then, move settings with a backup file: Backup & reset › Download backup on one TV, then Import on the others.'),
          h('p', {}, 'The data is already structured for sync: every profile has a revision number and timestamp, and each TV has its own ID.')))),
      sectionEl('What this screen can do',
        h('p', { class: 'muted' }, `Running on: ${platform.label}`),
        capRow('Open web players and websites', true),
        capRow('Full screen', caps.fullscreen),
        capRow('Start installed TV apps', caps.launchNative, 'Needs the CalzOS launcher for Android TV / Fire TV'),
        capRow('List installed apps', caps.listInstalledApps),
        capRow('Switch HDMI inputs', caps.switchInputs),
        capRow('TV tuner and guide', caps.liveTuner),
        capRow('Open the TV\'s system settings', caps.systemSettings),
        row('TV ID', null, h('span', { class: 'code' }, d.id)))
    ];
  }

  /* Backup & reset */
  function data() {
    let includeMedia = true;
    let mode = 'replace';
    const mediaToggle = toggle('d-media', includeMedia, () => {}, 'Include photos');
    mediaToggle.onclick = () => { includeMedia = !includeMedia; mediaToggle.setAttribute('aria-checked', String(includeMedia)); };
    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Import mode' },
      [['replace', 'Replace everything'], ['merge', 'Merge profiles']].map(([v, t]) => h('button', { type: 'button', 'data-k': `d-mode=${v}`, 'aria-pressed': String(v === mode), onclick: (e) => { mode = v; e.currentTarget.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === `d-mode=${v}`))); } }, t)));
    const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'file-input' });
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files?.[0];
      if (!f) return;
      await doImport(await f.text(), mode);
      fileIn.value = '';
    });
    const usage = h('span', { class: 'muted' }, 'Checking…');
    estimate().then(t => { usage.textContent = t; });

    return [
      sectionEl('Export',
        row('Download backup', 'Saves all profiles, settings, Home layouts, shortcuts and calendars as a .json file.', h('div', { class: 'row-inline' },
          h('span', { class: 'muted' }, 'Include photos'), mediaToggle,
          btn('d-export', 'Download', async () => {
            const out = await buildExport({ includeMedia });
            const name = `calzos-backup-${(store.state.device.name || 'tv').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
            downloadJSON(out, name);
            toast('Backup downloaded');
          }, { kind: 'primary', ic: 'download' }))),
        row('Show backup text', 'For TVs that can\'t download files: copy the text, or open it on another device.', btn('d-show', 'Show text', async () => {
          const out = await buildExport({ includeMedia: false });
          const ta = h('textarea', { class: 'input', readonly: '', rows: 14, 'aria-label': 'Backup JSON' });
          ta.value = JSON.stringify(out, null, 2);
          dialog({ title: 'Backup (without photos)', icon: 'data', body: ta, wide: true, actions: [
            { label: 'Copy', kind: 'ghost', onClick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied'); } catch { ta.select(); toast('Select all and copy'); } return false; } },
            { label: 'Close', kind: 'primary' }] });
        }, { ic: 'data' }))),
      sectionEl('Import',
        row('Import mode', 'Replace swaps in the backup completely (this TV keeps its name and inputs). Merge adds the backup\'s profiles and keeps whichever version of each profile is newest.', modeSeg, { stack: true }),
        row('Import a backup', null, h('div', { class: 'row-inline' },
          btn('d-file', 'Choose file…', () => fileIn.click(), { ic: 'upload' }),
          btn('d-paste', 'Paste text…', async () => {
            const v = await form({ title: 'Paste backup', icon: 'upload', submitLabel: 'Import', fields: [{ name: 't', label: 'Backup JSON', type: 'textarea', required: true, maxlength: 5_000_000 }] });
            if (v) await doImport(v.t, mode);
          }, { ic: 'edit' }), fileIn))),
      sectionEl('Reset',
        row(`Reset ${store.profile().name}'s settings`, 'Appearance, banner, clock and widget settings go back to defaults. Apps, shortcuts and calendar are kept.', btn('d-reset-settings', 'Reset settings', async () => {
          if (await confirm({ title: 'Reset settings to defaults?', confirmLabel: 'Reset', danger: true })) { store.update('settings', ({ settings }) => { const keepPlace = settings.widgets.weather.place; Object.assign(settings, defaultSettings()); settings.widgets.weather.place = keepPlace; }); toast('Settings reset'); }
        }, { kind: 'ghost', ic: 'refresh' })),
        row('Erase CalzOS on this TV', 'Deletes every profile, setting and photo stored by CalzOS in this browser and starts again.', btn('d-erase', 'Erase everything', async () => {
          if (await confirm({ title: 'Erase everything?', text: 'All profiles, layouts, photos and settings on this TV are deleted. Download a backup first if you might want them.', confirmLabel: 'Erase', danger: true })) {
            await media.clearAll();
            try { Object.keys(localStorage).filter(k => k.startsWith('calzos:')).forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
            store.resetAll();
            location.reload();
          }
        }, { kind: 'danger', ic: 'trash' }))),
      sectionEl('Storage', row('Used by CalzOS', store.storageOk ? 'Settings: browser local storage. Photos: IndexedDB.' : 'This browser isn\'t letting CalzOS save. Settings will be lost when the page closes.', usage))
    ];
  }

  async function doImport(text, mode) {
    try {
      const r = await applyImport(text, { mode });
      toast(`Imported ${r.profiles} profile${r.profiles === 1 ? '' : 's'}`);
      weather.refresh(true); football.refresh(true);
    } catch (e) { toast(e.message, { kind: 'error', ms: 5000 }); }
  }

  async function estimate() {
    let ls = 0;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('calzos:')) ls += (localStorage.getItem(k) || '').length * 2; } catch { /* ignore */ }
    let total = '';
    try { const e = await navigator.storage?.estimate?.(); if (e?.usage) total = ` · ${(e.usage / 1_048_576).toFixed(1)} MB in total including photos`; } catch { /* ignore */ }
    return `${(ls / 1024).toFixed(0)} KB of settings${total}`;
  }

  /* About */
  function about() {
    return [
      sectionEl('CalzOS',
        h('div', { class: 'card' },
          h('h3', { class: 'card-title' }, `CalzOS ${VERSION}`),
          h('p', { class: 'card-text' }, 'An advert-free, customisable home screen for your TV, made by Calz88. This is the web version, which runs in any modern browser. A launcher for Android TV and Fire TV is planned.'))),
      sectionEl('Privacy',
        h('div', { class: 'list' },
          h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon('eye-off')), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, 'No adverts, no sponsored rows, no tracking'), h('span', { class: 'row-sub' }, 'CalzOS has no analytics and no ad code.')), h('span')),
          h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon('data')), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, 'Your data stays on this TV'), h('span', { class: 'row-sub' }, 'Settings and photos are stored in this browser. Nothing is uploaded.')), h('span')),
          h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon('globe')), h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, 'Only the widgets you turn on go online'), h('span', { class: 'row-sub' }, 'Weather: Open-Meteo. Football: TheSportsDB. Apps open their own websites.')), h('span')))),
      sectionEl('Remote & keyboard',
        h('dl', { class: 'kv' },
          h('dt', {}, 'Arrows'), h('dd', {}, 'Move around'),
          h('dt', {}, 'OK / Enter'), h('dd', {}, 'Select'),
          h('dt', {}, 'Hold OK'), h('dd', {}, 'Options for apps, channels and links (also right-click, Menu key or O)'),
          h('dt', {}, 'Back / Esc'), h('dd', {}, 'Close or go back'),
          h('dt', {}, 'Left / Right on the banner'), h('dd', {}, 'Change slide'),
          h('dt', {}, 'F'), h('dd', {}, 'Full screen'))),
      sectionEl('Trademarks',
        h('p', { class: 'muted' }, 'App names are trademarks of their owners and are used only to label shortcuts. CalzOS isn\'t affiliated with or endorsed by any of these services. Tiles use each service\'s name in plain type rather than its logo; you can add your own tile image from an app\'s options.'))
    ];
  }

  return {
    id: 'settings', title: 'Settings', scroll: false,
    mount(el) {
      nav = h('div', { class: 'settings-nav', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Settings sections', 'data-nav-group': 'settings-nav' },
        TABS.map(t => h('button', { class: 'settings-tab', type: 'button', role: 'tab', 'data-tab': t.id, 'aria-selected': 'false', onclick: () => selectTab(t.id, { focusPanel: true }) }, icon(t.icon), t.label)));
      panel = h('div', { class: 'settings-panel scroller', role: 'tabpanel', 'data-nav-group': 'settings-panel', 'data-nav-entry': 'first' });
      el.append(h('div', { class: 'settings-layout' }, h('div', {}, h('h1', { class: 'page-title', id: 'settings-h' }, 'Settings'), h('div', { class: 'spacer-sm' }), nav), panel));
      store.on('settings', () => { if (shell.current?.id === 'settings') draw(); });
      store.on('profiles', () => { if (shell.current?.id === 'settings') draw(); });
      store.on('profile', () => { if (shell.current?.id === 'settings') draw(); });
      store.on('device', () => { if (shell.current?.id === 'settings') draw(); });
      store.on('home', () => { if (shell.current?.id === 'settings' && tab === 'home') draw(); });
      store.on('svc:weather', () => { if (shell.current?.id === 'settings' && tab === 'widgets') draw(); });
      store.on('svc:guide', () => { if (shell.current?.id === 'settings' && tab === 'live') draw(); });
    },
    show(params) { selectTab(params?.tab && TABS.some(t => t.id === params.tab) ? params.tab : tab); },
    focusDefault() { return focus.set(nav.querySelector(`[data-tab="${tab}"]`)); },
    onBack() {
      if (panel.contains(document.activeElement)) { focus.set(nav.querySelector(`[data-tab="${tab}"]`)); return true; }
      return false;
    }
  };
}
