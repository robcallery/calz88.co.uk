/**
 * Live TV, modelled on TV Launcher: Live Channels (every channel with what's
 * on now and its artwork), Now & Next, a full Guide grid and a Watchlist.
 * Favourites and hidden channels, programme pages with other airings,
 * auto-add and reminders live in ui/tv.js so Home and Search share them.
 */
import { h, icon, clear, uid, normaliseUrl, hostOf, timeAgo } from '../core/util.js';
import { store } from '../core/store.js';
import { fmtTime } from '../core/format.js';
import { platform } from '../platform/index.js';
import { guide, GUIDE_DAYS, tvDayStart } from '../services/guide.js';
import { REGIONS, epgIdFor, defaultLineup, GUIDE_SOURCE, GUIDE_SOURCE_NAME, PACKAGES, packageLineup } from '../data/channels.js';
import { dialog, menu, form, confirm, toast, sheet } from '../ui/layers.js';
import { focus } from '../ui/focus.js';
import { channelIcon, channelSlug } from '../ui/chanicon.js';
import { visibleChannels, watch, openProgramme, progressBar, missingText as tvMissing, liveCard, toggleFav, hideChannel, setChannel, watchlist, isWatched, toggleWatch, tm, when as whenText, onNow, leftText, setEditChannelHook, channelById } from '../ui/tv.js';

const HOUR_REM = 18;            // guide grid: 1 hour = 18rem
const SLOT = 30 * 60e3;
const MIN_TODAY = 12 * 3600e3;   // today's grid always shows at least 12 hours ahead

const h24 = () => store.settings.clock.h24;
const t = (ms) => fmtTime(new Date(ms), { h24: h24() });
const day = (ms) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(ms));

export function liveView(shell) {
  let root, head, body, viewSeg, statusEl;
  let tick = null;
  let pendingFocus = false;
  let gridDay = 0;               // 0 = today … GUIDE_DAYS-1
  let dayChanged = false;

  const gs = () => store.settings.guide;
  const lineup = () => store.profile().channels;
  const pkgOf = (c) => c.pkg || 'freeview';
  const shown = () => visibleChannels(gs().filter || 'all');
  const usingStdSource = () => (guide.data?.loadedFrom || guide.sourceUrl()) === GUIDE_SOURCE;
  const missingText = (id) => tvMissing(id);
  const regionName = () => REGIONS.find(r => r.id === gs().region)?.name;

  const details = (ch, p) => openProgramme(ch, p);
  const progress = progressBar;

  /* ---------- Rendering ---------- */
  function draw() {
    if (!root) return;
    const keep = root.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const scrollKeep = body.querySelector('.epg')?.scrollLeft;
    const scrollTopKeep = body.querySelector('.epg, .nn-list, .lc-grid-wrap, .wl-list')?.scrollTop;
    drawHead();
    clear(body);
    if (!gs().region) { body.append(regionPrompt()); return; }
    const g = guide;
    if (g.status === 'loading' && !g.data) {
      body.append(h('div', { class: 'empty guide-loading' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('h3', {}, 'Loading TV listings…'), h('p', {}, `Getting listings for your channels from ${guide.sourceName()}. After that the guide opens straight away.`)));
      return;
    }
    if (!g.data) {
      body.append(h('div', { class: 'notice notice-warn' }, icon('info'), h('div', {},
        h('p', {}, `TV listings couldn't be loaded: ${g.error || 'unknown error'}.`),
        h('p', {}, 'You can still pick a channel below to open its live player.'))),
      h('div', { class: 'row-inline' }, btnEl('retry', 'Try again', () => guide.refresh(true), 'refresh')));
    }
    const extra = packagePrompt();
    if (extra) body.append(extra);
    const fr = filterRow();
    if (fr) body.append(fr);
    const v = gs().view || 'channels';
    const view = v === 'watchlist' ? watchlistView()
      : v === 'grid' && g.data ? gridView()
        : v === 'nownext' ? nowNextView() : channelsView();
    body.append(view);
    const lost = !document.activeElement || document.activeElement === document.body || !document.contains(document.activeElement);
    if (keep) {
      const el = body.querySelector(`[data-k="${CSS.escape(keep)}"]`) || head.querySelector(`[data-k="${CSS.escape(keep)}"]`);
      if (el) focus.set(el, { scroll: false });
      else if (!document.querySelector('.layer')) requestAnimationFrame(() => api.focusDefault());
    } else if (lost && !document.querySelector('.layer') && shell.current?.id === 'live') {
      requestAnimationFrame(() => api.focusDefault());
    }
    // Focus parked on the header while listings loaded: move it to the guide once it's there
    if (pendingFocus && guide.data && !document.querySelector('.layer')) {
      pendingFocus = false;
      if (head.contains(document.activeElement) || lost) requestAnimationFrame(() => api.focusDefault());
    }
    const sc = body.querySelector('.epg');
    if (sc) {
      if (dayChanged) { dayChanged = false; requestAnimationFrame(() => { sc.scrollLeft = 0; }); if (scrollTopKeep != null) sc.scrollTop = scrollTopKeep; return; }
      if (scrollKeep != null) sc.scrollLeft = scrollKeep;
      else requestAnimationFrame(() => { sc.scrollLeft = 0; });
      if (scrollTopKeep != null) sc.scrollTop = scrollTopKeep;
    } else if (scrollTopKeep != null && body.querySelector('.nn-list, .lc-grid-wrap, .wl-list')) body.querySelector('.nn-list, .lc-grid-wrap, .wl-list').scrollTop = scrollTopKeep;
  }

  function btnEl(k, label, onClick, ic, kind = '') {
    return h('button', { class: `pill-btn ${kind}`, type: 'button', 'data-k': k, onclick: onClick }, ic ? icon(ic) : null, label);
  }

  function drawHead() {
    clear(head);
    const g = guide;
    const status = !gs().region ? 'Choose your TV region to see local listings'
      : g.status === 'loading' && !g.data ? 'Loading listings…'
        : g.data ? `Listings from ${guide.sourceName(g.data.loadedFrom || g.data.source)} · updated ${timeAgo(g.data.fetchedAt)}${g.fallback ? ' (Sky guide unavailable)' : ''}${g.stale ? ` · last refresh failed (${g.error})` : ''}${g.busy ? ' · refreshing…' : ''}`
          : `Listings unavailable${g.error ? ': ' + g.error : ''}`;
    viewSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Guide view' },
      [['channels', 'Live Channels'], ['nownext', 'Now & Next'], ['grid', 'Guide'], ['watchlist', `Watchlist${watchlist().filter(w => w.e > Date.now()).length ? ' (' + watchlist().filter(w => w.e > Date.now()).length + ')' : ''}`]].map(([v, label]) => h('button', {
        type: 'button', 'data-k': `view=${v}`, 'aria-pressed': String((gs().view || 'channels') === v),
        onclick: () => { if (gs().view !== v) { store.update('settings', ({ settings }) => { settings.guide.view = v; }); } }
      }, label)));
    head.append(
      h('div', {}, h('h1', { class: 'page-title' }, 'Live TV'), h('p', { class: 'page-lede guide-status' }, status)),
      h('div', { class: 'section-actions guide-actions' },
        viewSeg,
        btnEl('region', regionName() || 'Region', chooseRegion, 'globe'),
        btnEl('edit', 'Channels', editChannels, 'edit'),
        btnEl('refresh', 'Refresh', () => { guide.refresh(true); toast('Refreshing listings…'); }, 'refresh')));
  }

  /* Package filter and streaming-service channels */
  function filterRow() {
    if ((gs().view || 'channels') === 'watchlist') return null;
    const present = PACKAGES.filter(p => lineup().some(c => !c.hidden && pkgOf(c) === p.id));
    const hasFav = lineup().some(c => c.fav && !c.hidden);
    if (present.length < 2 && !hasFav) return null;
    const f = gs().filter || 'all';
    const opts = [['all', 'All channels'], ...(hasFav ? [['fav', '★ Favourites']] : []), ...(present.length > 1 ? present.map(p => [p.id, p.name]) : [])];
    return h('div', { class: 'guide-filter', role: 'group', 'aria-label': 'Show channels from', 'data-nav-group': 'gfilter' },
      opts.map(([id, label]) => h('button', {
        class: `pill-btn ${f === id ? 'is-on' : ''}`, type: 'button', 'data-k': `f-${id}`, 'aria-pressed': String(f === id),
        onclick: () => store.update('settings', ({ settings }) => { settings.guide.filter = id; })
      }, label)));
  }

  function packagePrompt() {
    if (gs().pkgDismissed || lineup().some(c => pkgOf(c) !== 'freeview')) return null;
    return h('div', { class: 'card pkg-card' },
      h('div', {}, h('h2', { class: 'card-title' }, 'Got NOW, discovery+ or HBO Max?'), h('p', { class: 'card-text' }, 'Add their live channels to the guide. Selecting one opens that service, and you choose the channel there.')),
      h('div', { class: 'row-inline', 'data-nav-group': 'pkgprompt' },
        PACKAGES.filter(p => p.id !== 'freeview').map(p => h('button', { class: 'btn', type: 'button', 'data-k': `pp-${p.id}`, onclick: () => togglePackage(p.id) }, icon('plus'), p.name)),
        h('button', { class: 'btn btn-ghost', type: 'button', 'data-k': 'pp-no', onclick: () => store.update('settings', ({ settings }) => { settings.guide.pkgDismissed = true; }) }, 'Not now')));
  }

  async function togglePackage(pkgId) {
    const pkg = PACKAGES.find(p => p.id === pkgId);
    const has = lineup().some(c => pkgOf(c) === pkgId);
    if (has) {
      if (!await confirm({ title: `Remove ${pkg.name} channels?`, text: `All ${pkg.name} channels are removed from the guide. You can add them again any time.`, confirmLabel: 'Remove', danger: true })) return;
      store.update('profile', ({ profile }) => { profile.channels = profile.channels.filter(c => pkgOf(c) !== pkgId); });
      if (gs().filter === pkgId) store.update('settings', ({ settings }) => { settings.guide.filter = 'all'; });
      toast(`${pkg.name} channels removed`);
      return;
    }
    const add = packageLineup(pkgId);
    store.update('profile', ({ profile }) => {
      const have = new Set(profile.channels.map(c => c.id));
      profile.channels.push(...add.filter(c => !have.has(c.id)));
    });
    guide.refresh();
    const needExt = usingStdSource() ? add.length : 0;
    if (needExt) {
      dialog({
        title: `${add.length} ${pkg.name} channels added`, icon: 'tv',
        text: `You're using the Freeview-EPG listings, which don't include most ${pkg.name} channels. Switch to the Sky TV guide in Settings › Live TV guide to get listings for them. Selecting a channel opens ${pkg.name} either way.`,
        actions: [{ label: 'Open settings', kind: 'ghost', onClick: () => { setTimeout(() => shell.go('settings', { tab: 'live' }), 150); } }, { label: 'OK', kind: 'primary' }]
      });
    } else toast(`${add.length} ${pkg.name} channels added`);
  }

  function packagesMenu(anchor) {
    menu(anchor, PACKAGES.filter(p => p.id !== 'freeview').map(p => {
      const has = lineup().some(c => pkgOf(c) === p.id);
      return { label: `${has ? 'Remove' : 'Add'} ${p.name} channels`, hint: p.note, icon: has ? 'close' : 'plus', onClick: () => togglePackage(p.id) };
    }), { title: 'Streaming services' });
  }

  function regionPrompt() {
    return h('div', { class: 'card region-card' },
      h('h2', { class: 'card-title' }, 'Which TV region are you in?'),
      h('p', { class: 'card-text' }, 'BBC One, ITV1 and Channel 4 show different programmes in different parts of the UK. Pick your region so the guide matches your TV. You can change it later.'),
      h('div', { class: 'region-grid', 'data-nav-group': 'regions' },
        REGIONS.map(r => h('button', { class: 'btn', type: 'button', 'data-k': `r-${r.id}`, onclick: () => setRegion(r.id) }, r.name))));
  }

  function setRegion(id) {
    pendingFocus = true;
    store.update('settings', ({ settings }) => { settings.guide.region = id; });
    guide.refresh();
  }

  function chooseRegion(e) {
    menu(e.currentTarget, REGIONS.map(r => ({ label: r.name, icon: r.id === gs().region ? 'check' : 'globe', onClick: () => setRegion(r.id) })), { title: 'TV region' });
  }

  /* Live Channels: every channel with what's on now, artwork first */
  function channelsView() {
    const wrap = h('div', { class: 'lc-grid-wrap scroller' });
    const list = shown();
    if (!list.length) {
      wrap.append(h('div', { class: 'empty' }, icon('star'), h('h3', {}, gs().filter === 'fav' ? 'No favourites yet' : 'No channels to show'),
        h('p', {}, 'Hold OK on any channel and choose "Add to favourites". Hidden channels can be shown again from Channels.')));
      return wrap;
    }
    const grid = h('div', { class: 'lc-grid', 'data-nav-group': 'lc' });
    for (const { c: ch, i } of list) grid.append(liveCard(ch, i + 1, { onMenu: (el, c, cur, nxt) => channelMenu(el, c, cur, nxt) }));
    wrap.append(grid, foot());
    return wrap;
  }

  /* Watchlist */
  function watchlistView() {
    const wrap = h('div', { class: 'wl-list scroller' });
    const now = Date.now();
    const items = watchlist().filter(w => w.e > now).sort((a, b) => a.s - b.s);
    if (!items.length) {
      wrap.append(h('div', { class: 'empty' }, icon('bookmark'), h('h3', {}, 'Your Watchlist is empty'),
        h('p', {}, 'Open any programme and choose "Add to Watchlist", or "Add every airing" to catch every episode of a show. CalzOS reminds you when they start.')));
      return wrap;
    }
    const list = h('div', { class: 'list', 'data-nav-group': 'wl' });
    for (const w of items) {
      const ch = channelById(w.chId);
      const live = w.s <= now && w.e > now;
      const p = { s: w.s, e: w.e, t: w.title, d: w.d, ep: w.ep, img: w.img };
      const row = h('button', { class: `row wl-row ${live ? 'is-live' : ''}`, type: 'button', 'data-longpress': '', 'data-k': `wl-${w.id}`,
        onclick: () => (live && ch ? watch(ch) : ch ? openProgramme(ch, p) : null) },
        h('span', { class: `wl-art ${w.img ? '' : 'is-empty'}` }, !w.img && ch ? channelIcon(ch, 'md') : null),
        h('span', { class: 'row-main' },
          h('span', { class: 'row-title' }, w.title, live ? h('span', { class: 'tag tag-live' }, 'On now') : null, w.auto ? h('span', { class: 'tag' }, 'Auto') : null),
          h('span', { class: 'row-sub' }, [w.chName, whenText(p), w.ep].filter(Boolean).join(' · ')),
          live ? progressBar(p) : null),
        h('span', { class: 'row-end' }, live ? h('span', { class: 'small' }, leftText(p)) : icon('chevron')));
      if (w.img) row.querySelector('.wl-art').style.setProperty('--img', `url("${w.img.replace(/"/g, '%22')}")`);
      row.addEventListener('longpress', () => menu(row, [
        ch && live && { label: 'Watch live', icon: 'play', onClick: () => watch(ch) },
        ch && { label: 'Programme details', icon: 'info', onClick: () => openProgramme(ch, p) },
        { label: 'Remove from Watchlist', icon: 'trash', danger: true, onClick: () => store.update('profile', ({ profile }) => { profile.watchlist = profile.watchlist.filter(x => x.id !== w.id); }) }
      ], { title: w.title }));
      list.append(row);
    }
    const autos = store.profile().autoAdd || [];
    wrap.append(list);
    if (autos.length) wrap.append(h('section', { class: 'set-section wl-autos' }, h('h3', { class: 'set-h' }, 'Added automatically'),
      h('div', { class: 'row-inline', 'data-nav-group': 'autos' }, autos.map(a => h('button', { class: 'pill-btn', type: 'button', 'data-k': `auto-${a.title}`, onclick: () => import('../ui/tv.js').then(m => m.toggleAuto(a.title)) }, icon('close'), a.title)))));
    wrap.append(h('p', { class: 'guide-foot muted' }, `Reminders appear on this screen while CalzOS is open${store.settings.guide.notify ? ', and as notifications if this browser allows' : ''}. Change timing in Settings › Live TV guide.`));
    return wrap;
  }

  /* Now & Next */
  function nowNextView() {
    const now = Date.now();
    const region = gs().region;
    const list = h('div', { class: 'nn-list scroller', 'data-nav-group': 'nn' });
    shown().forEach(({ c: ch, i }) => {
      const id = epgIdFor(ch, region);
      const [cur, nxt] = guide.data && id ? guide.nowNext(id, now) : [null, null];
      const chBtn = h('button', { class: 'nn-ch', type: 'button', 'data-k': `ch-${ch.id}`, 'data-longpress': '', onclick: () => watch(ch), 'aria-label': `${ch.name}. Watch live.` },
        channelIcon(ch, 'md'),
        h('span', { class: 'nn-name' }, h('span', { class: 'nn-num' }, String(i + 1)), ch.name),
        h('span', { class: 'nn-sub' }, ch.url ? (hostOf(ch.url).includes('bbc.co.uk') ? 'iPlayer live' : hostOf(ch.url)) : 'No live player'));
      chBtn.addEventListener('longpress', () => channelMenu(chBtn, ch));
      const nowBtn = cur
        ? h('button', { class: 'nn-now', type: 'button', 'data-k': `now-${ch.id}`, 'data-longpress': '', onclick: () => watch(ch), 'aria-label': `Now on ${ch.name}: ${cur.t}, ${t(cur.s)} to ${t(cur.e)}. OK to watch live, hold for details.` },
          h('span', { class: 'nn-label' }, h('b', {}, 'Now'), ` ${t(cur.s)}–${t(cur.e)}`, cur.ep ? ` · ${cur.ep}` : ''),
          h('span', { class: 'nn-title' }, cur.t),
          cur.d ? h('span', { class: 'nn-desc' }, cur.d) : null,
          progress(cur))
        : h('button', { class: 'nn-now is-empty', type: 'button', 'data-k': `now-${ch.id}`, onclick: () => watch(ch) },
          h('span', { class: 'nn-label' }, h('b', {}, 'Now')),
          h('span', { class: 'nn-title' }, missingText(id)));
      if (cur) nowBtn.addEventListener('longpress', () => details(ch, cur));
      const nextBtn = nxt
        ? h('button', { class: 'nn-next', type: 'button', 'data-k': `next-${ch.id}`, onclick: () => details(ch, nxt), 'aria-label': `Next on ${ch.name}: ${nxt.t} at ${t(nxt.s)}` },
          h('span', { class: 'nn-label' }, h('b', {}, 'Next'), ` ${t(nxt.s)}`),
          h('span', { class: 'nn-title' }, nxt.t))
        : h('div', { class: 'nn-next is-empty' }, h('span', { class: 'nn-label' }, h('b', {}, 'Next')), h('span', { class: 'nn-title' }, '–'));
      list.append(h('div', { class: 'nn-row' }, chBtn, nowBtn, nextBtn));
    });
    list.append(foot());
    return list;
  }

  /* Full guide grid */
  /** Day picker for the guide grid: Today, Tomorrow, then the next 5 days. */
  function dayLabel(k) {
    if (k === 0) return 'Today';
    if (k === 1) return 'Tomorrow';
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' }).format(new Date(tvDayStart(k)));
  }
  function dayRow() {
    const lastDay = guide.data ? guide.data.to : 0;
    return h('div', { class: 'guide-filter guide-days', role: 'group', 'aria-label': 'Guide day', 'data-nav-group': 'gdays' },
      Array.from({ length: GUIDE_DAYS }, (_, k) => {
        const has = tvDayStart(k) < lastDay;
        return h('button', {
          class: `pill-btn ${gridDay === k ? 'is-on' : ''}`, type: 'button', 'data-k': `gd-${k}`, 'aria-pressed': String(gridDay === k),
          'aria-label': `${dayLabel(k)}${k > 1 ? ', ' + day(tvDayStart(k)) : ''}${has ? '' : ', no listings yet'}`,
          onclick: () => { if (gridDay !== k) { gridDay = k; dayChanged = true; draw(); } }
        }, dayLabel(k));
      }));
  }

  function gridView() {
    const now = Date.now();
    if (gridDay >= GUIDE_DAYS) gridDay = 0;
    const today = gridDay === 0;
    // Today runs from just before now; other days run 06:00 to 06:00 like printed listings
    const start = today ? Math.floor(now / SLOT) * SLOT - SLOT : tvDayStart(gridDay);
    const end = today ? Math.max(tvDayStart(1), start + MIN_TODAY) : tvDayStart(gridDay + 1);
    const rem = (ms) => ((ms - start) / 3600e3) * HOUR_REM;
    const region = gs().region;
    const width = rem(end);

    const ruler = h('div', { class: 'epg-ruler' }, h('div', { class: 'epg-corner' }, today ? 'Today' : day(start)));
    const times = h('div', { class: 'epg-times', vars: { '--w': `${width}rem` } });
    for (let s = start; s < end; s += SLOT) {
      const d = new Date(s);
      times.append(h('span', { class: `epg-time ${d.getHours() === 0 && d.getMinutes() === 0 ? 'is-day' : ''}`, vars: { '--x': `${rem(s)}rem` } }, d.getHours() === 0 && d.getMinutes() === 0 ? `${day(s)} ${t(s)}` : t(s)));
    }
    ruler.append(times);

    const rows = h('div', { class: 'epg-rows' });
    shown().forEach(({ c: ch, i }) => {
      const id = epgIdFor(ch, region);
      const chBtn = h('button', { class: 'epg-ch', type: 'button', 'data-k': `gch-${ch.id}`, 'data-longpress': '', onclick: () => watch(ch), 'aria-label': `${ch.name}. Watch live.` },
        channelIcon(ch, 'sm'), h('span', { class: 'nn-name' }, ch.name));
      chBtn.addEventListener('longpress', () => channelMenu(chBtn, ch));
      const track = h('div', { class: 'epg-track', vars: { '--w': `${width}rem` } });
      const progs = id ? guide.list(id).filter(p => p.e > start && p.s < end) : [];
      if (!progs.length) {
        const beyond = guide.data && start >= guide.data.to;
        track.append(h('button', { class: 'epg-prog is-empty', type: 'button', 'data-k': `gp-${ch.id}-none`, onclick: () => watch(ch), vars: { '--x': `${today ? rem(now) : 0}rem`, '--pw': `${HOUR_REM * 4}rem` } },
          h('span', { class: 'epg-title' }, beyond ? 'Listings for this day aren\'t out yet' : missingText(id))));
      }
      for (const p of progs) {
        const x = Math.max(0, rem(p.s));
        const w = Math.max(1.2, rem(Math.min(p.e, end)) - x);
        const onNow = p.s <= now && p.e > now;
        const past = p.e <= now;
        const el = h('button', {
          class: `epg-prog ${onNow ? 'is-now' : ''} ${past ? 'is-past' : ''} ${w < 5 ? 'is-narrow' : ''}`, type: 'button', 'data-longpress': '',
          'data-k': `gp-${ch.id}-${p.s}`, vars: { '--x': `${x}rem`, '--pw': `${w}rem` },
          'aria-label': `${ch.name}, ${p.t}, ${t(p.s)} to ${t(p.e)}.${onNow ? ' On now: OK to watch live, hold for details.' : ''}`,
          onclick: () => (onNow ? watch(ch) : details(ch, p))
        },
          h('span', { class: 'epg-title' }, p.t),
          h('span', { class: 'epg-when' }, `${p.s < start ? 'Started ' : ''}${t(p.s)}`),
          onNow ? progress(p) : null);
        el.addEventListener('longpress', () => details(ch, p));
        track.append(el);
      }
      rows.append(h('div', { class: 'epg-row' }, chBtn, track));
    });

    const nowLine = today ? h('div', { class: 'epg-nowline', 'aria-hidden': 'true', vars: { '--x': `${rem(now)}rem` } }) : null;
    const epg = h('div', { class: 'epg', 'data-nav-group': 'epg' }, h('div', { class: 'epg-inner', vars: { '--w': `${width}rem` } }, ruler, rows, nowLine));
    return h('div', { class: 'epg-wrap' }, dayRow(), epg, h('div', { class: 'epg-foot' }, foot()));
  }

  function foot() {
    return h('p', { class: 'guide-foot muted' },
      'OK on a channel watches it live. Hold OK for the programme page, favourites and channel options. ',
      platform.capabilities.liveTuner ? '' : 'Watching through your TV\'s own tuner will come with the CalzOS launcher.');
  }

  /* ---------- Channel lineup editing ---------- */
  function channelMenu(anchor, ch, cur, nxt) {
    const i = lineup().findIndex(c => c.id === ch.id);
    if (cur === undefined && guide.data) { const id = epgIdFor(ch, gs().region); if (id) [cur, nxt] = guide.nowNext(id); }
    menu(anchor, [
      { label: 'Watch live', icon: 'play', onClick: () => watch(ch) },
      cur && { label: `About "${cur.t}"`, icon: 'info', onClick: () => openProgramme(ch, cur) },
      nxt && { label: `Next: ${nxt.t}`, icon: 'calendar', hint: tm(nxt.s), onClick: () => openProgramme(ch, nxt) },
      'sep',
      { label: ch.fav ? 'Remove from favourites' : 'Add to favourites', icon: 'star', onClick: () => toggleFav(ch) },
      ch.hidden ? { label: 'Show channel', icon: 'eye', onClick: () => setChannel(ch.id, { hidden: false }) } : { label: 'Hide channel', icon: 'eye-off', onClick: () => hideChannel(ch) },
      { label: 'Edit channel', icon: 'edit', onClick: () => editChannel(ch) },
      { label: 'Listings channel…', icon: 'tv', onClick: () => chooseListings(ch) },
      i > 0 && { label: 'Move up', icon: 'arrow-up', onClick: () => moveChannel(ch, -1) },
      i < lineup().length - 1 && { label: 'Move down', icon: 'arrow-down', onClick: () => moveChannel(ch, 1) },
      'sep',
      { label: 'Remove from guide', icon: 'trash', danger: true, onClick: () => removeChannel(ch) }
    ], { title: ch.name });
  }

  function moveChannel(ch, d) {
    store.update('profile', ({ profile }) => {
      const a = profile.channels; const i = a.findIndex(c => c.id === ch.id); const j = i + d;
      if (j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
    });
  }

  async function removeChannel(ch) {
    if (!await confirm({ title: `Remove ${ch.name}?`, text: 'It disappears from the guide. Restore defaults brings the standard channels back.', confirmLabel: 'Remove', danger: true })) return;
    store.update('profile', ({ profile }) => { profile.channels = profile.channels.filter(c => c.id !== ch.id); });
  }

  async function editChannel(ch) {
    const v = await form({
      title: `Edit ${ch.name}`, icon: 'edit',
      fields: [
        { name: 'name', label: 'Channel name', value: ch.name, required: true, maxlength: 30 },
        { name: 'url', label: 'Live stream web page', value: ch.url || '', placeholder: 'e.g. https://www.bbc.co.uk/iplayer/live/bbcone', hint: 'Opened when you choose a programme that\'s on now. Leave empty if there isn\'t one.', validate: v => !v || normaliseUrl(v) ? null : 'Enter a web address' },
        { name: 'note', label: 'Note shown when opening (optional)', value: ch.note || '', placeholder: 'e.g. Opens ITVX: choose Live', maxlength: 50, hint: `Own icon: put ${channelSlug(ch)}.png in calzos/assets/channels` }
      ]
    });
    if (!v) return;
    store.update('profile', ({ profile }) => { Object.assign(profile.channels.find(c => c.id === ch.id), { name: v.name, url: v.url ? normaliseUrl(v.url) : '', note: v.note }); });
  }

  async function chooseListings(ch, { isNew = false } = {}) {
    const all = guide.data?.channels;
    if (!all?.length) { toast('Listings haven\'t loaded yet. Try again in a moment.', { kind: 'error' }); return null; }
    const v = await form({ title: isNew ? 'Find the channel in the listings' : `Listings for ${ch.name}`, icon: 'search', submitLabel: 'Search', text: 'Search the TV guide\'s channel list by name.', fields: [{ name: 'q', label: 'Channel name', value: isNew ? '' : ch.name, required: true }] });
    if (!v) return null;
    const q = v.q.toLowerCase().replace(/\s+/g, '');
    const hits = all.filter(c => c.name.toLowerCase().replace(/\s+/g, '').includes(q) || c.id.toLowerCase().includes(q)).slice(0, 14);
    if (!hits.length) { toast(`No listings channel matches "${v.q}"`, { kind: 'error' }); return null; }
    return new Promise(resolve => {
      menu(document.activeElement && document.activeElement !== document.body ? document.activeElement : head, hits.map(c => ({
        label: c.name, hint: c.id.replace(/\.uk$/, ''), icon: 'tv',
        onClick: () => {
          if (ch) store.update('profile', ({ profile }) => { profile.channels.find(x => x.id === ch.id).epg = c.id; });
          guide.refresh();
          resolve(c);
        }
      })), { title: 'Choose listings' });
    });
  }

  function editChannels() {
    const list = h('div', { class: 'list', 'data-nav-group': 'lineup' });
    const fill = () => {
      clear(list);
      lineup().forEach((ch, i) => {
        const id = epgIdFor(ch, gs().region);
        const name = guide.data?.channels.find(c => c.id === id)?.name;
        const row = h('button', { class: 'row', type: 'button', 'data-longpress': '', onclick: () => channelMenu(row, ch) },
          h('span', { class: 'row-icon has-ci' }, channelIcon(ch, 'md')),
          h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, ch.name, ch.fav ? h('span', { class: 'tag tag-local' }, '★ Favourite') : null, ch.hidden ? h('span', { class: 'tag' }, 'Hidden') : null), h('span', { class: 'row-sub' }, `${ch.url ? hostOf(ch.url) : 'No live player'} · listings: ${ch.epg?.startsWith('@') ? `${name || id} (follows your region)` : name || id || 'none'}`)),
          h('span', { class: 'row-end' }, icon('chevron')));
        row.addEventListener('longpress', () => channelMenu(row, ch));
        list.append(row);
      });
    };
    fill();
    const off = store.on('profile', fill);
    sheet({
      title: 'Guide channels', onClose: off,
      body: h('div', { class: 'page' }, h('p', { class: 'muted' }, 'Choose a channel to favourite, hide, edit, reorder or remove it. Hidden channels stay here so you can show them again. Changes apply to this profile.'), list),
      actions: [
        { label: 'Streaming services', icon: 'tv', onClick: () => packagesMenu(document.activeElement && document.activeElement !== document.body ? document.activeElement : head) },
        { label: 'Add channel', icon: 'plus', onClick: addChannel },
        { label: 'Restore defaults', icon: 'refresh', onClick: async () => {
          if (await confirm({ title: 'Restore the standard channels?', text: 'Your channel list goes back to the default lineup. Edited links are reset.', confirmLabel: 'Restore' })) {
            store.update('profile', ({ profile }) => { profile.channels = defaultLineup(); });
            guide.refresh();
          }
        } }
      ]
    });
  }

  async function addChannel() {
    const picked = await chooseListings(null, { isNew: true });
    if (!picked) return;
    const v = await form({
      title: `Add ${picked.name}`, icon: 'plus', submitLabel: 'Add to guide',
      fields: [
        { name: 'name', label: 'Channel name', value: picked.name.replace(/ HD$/, ''), required: true, maxlength: 30 },
        { name: 'url', label: 'Live stream web page (optional)', placeholder: 'https://…', validate: v => !v || normaliseUrl(v) ? null : 'Enter a web address' }
      ]
    });
    if (!v) return;
    store.update('profile', ({ profile }) => { profile.channels.push({ id: uid('lc'), name: v.name, epg: picked.id, url: v.url ? normaliseUrl(v.url) : '' }); });
    guide.refresh();
    toast(`${v.name} added to the guide`);
  }

  /* ---------- View lifecycle ---------- */
  const api = {
    id: 'live', title: 'Live TV', scroll: false,
    mount(el) {
      setEditChannelHook(editChannel);
      head = h('div', { class: 'page-head guide-head' });
      body = h('div', { class: 'guide-body' });
      root = h('div', { class: 'guide-page' }, head, body);
      el.append(root);
      store.on('svc:guide', () => { if (shell.current?.id === 'live') draw(); });
      store.on('profile', () => { if (shell.current?.id === 'live') { draw(); guide.refresh(); } });
      store.on('profiles', () => { if (shell.current?.id === 'live') { draw(); guide.refresh(); } });
      store.on('settings', () => { if (shell.current?.id === 'live') draw(); });
    },
    show() {
      guide.load();
      draw();
      if (gs().region) guide.refresh();
      clearInterval(tick);
      tick = setInterval(() => { if (shell.current?.id === 'live' && !document.querySelector('.layer')) draw(); }, 60_000);
    },
    hide() { clearInterval(tick); },
    focusDefault() {
      const target = body.querySelector('.lc-card, .epg-prog.is-now, .nn-now, .wl-row, .region-grid button') || head.querySelector('[aria-pressed="true"]');
      if (target) { focus.set(target); return true; }
      return false;
    },
    refresh: () => draw()
  };
  return api;
}
