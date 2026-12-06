/**
 * App tiles: resolving apps, rendering the grid, opening apps, the options
 * menu, folders, remote-control reordering and pointer drag-and-drop.
 */
import { h, icon, uid, clear, hostOf, normaliseUrl, contrastText } from '../core/util.js';
import { store } from '../core/store.js';
import { media } from '../core/media.js';
import { catalogById } from '../data/catalog.js';
import { platform } from '../platform/index.js';
import { focus } from './focus.js';
import { dialog, menu, form, confirm, toast, sheet, closeLayer } from './layers.js';

/* ---------- Resolving ---------- */

/** Turn an app id (catalog or custom shortcut) into a display/launch record. */
export function resolveApp(id) {
  const p = store.profile();
  const renamed = p?.renamed?.[id];
  const cat = catalogById.get(id);
  if (cat) {
    return {
      id, kind: 'catalog', name: renamed || cat.name, baseName: cat.name, category: cat.category,
      web: cat.web, native: cat.native, tile: { ...cat.tile, text: renamed || cat.tile.text }
    };
  }
  const c = p?.custom?.[id];
  if (c) {
    const bg = c.color || '#2a2c33';
    return {
      id, kind: 'web', name: c.name, baseName: c.name, category: 'Website', web: c.url, native: null,
      tile: { bg, bg2: shade(bg, -18), fg: contrastText(bg), mark: 'plain', text: c.name }
    };
  }
  return null;
}

function shade(hex, pct) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (pct / 100) * 255)));
  return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/** Where an app can open right now, for honest labelling. */
export function availability(app) {
  const caps = platform.capabilities;
  const pkg = app.native && (app.native.fire || app.native.android);
  if (caps.launchNative && pkg) return { mode: 'native', label: 'TV app' };
  if (app.web) return { mode: 'web', label: app.kind === 'web' ? 'Website shortcut' : 'Opens web player' };
  return { mode: 'unavailable', label: 'TV app: launcher only' };
}

/** All app ids currently on the home screen (top level and inside folders). */
export function homeAppIds(home = store.home) {
  const ids = [];
  for (const it of home.items) {
    if (it.kind === 'app') ids.push(it.id);
    else if (it.kind === 'folder') ids.push(...it.items);
  }
  return ids;
}

/* ---------- Opening ---------- */

export async function openApp(id) {
  const app = resolveApp(id);
  if (!app) return;
  const av = availability(app);
  if (av.mode === 'native') {
    const pkg = app.native.fire || app.native.android;
    const r = await platform.launchApp(pkg);
    if (r?.ok) return;
    if (app.web) { platform.openUrl(app.web, store.settings.web.openIn); return; }
    toast(`${app.name} isn't installed on this TV`, { kind: 'error' });
    return;
  }
  if (av.mode === 'web') {
    toast(`Opening ${app.name}${app.kind === 'catalog' ? ' web player' : ''}…`);
    setTimeout(() => platform.openUrl(app.web, store.settings.web.openIn), 250);
    return;
  }
  dialog({
    title: `${app.name} is a TV app`, icon: 'lock',
    text: `The browser version of CalzOS can't start apps installed on your TV, and ${app.name} has no web player. This tile is ready for the CalzOS launcher for Android TV and Fire TV, which will open it directly.`,
    actions: [{ label: 'OK', kind: 'primary' }]
  });
}

/* ---------- Tile elements ---------- */

export function appTile(id, { wide = false, inFolder = null, pinned = false } = {}) {
  const app = resolveApp(id);
  if (!app) return null;
  const av = availability(app);
  const t = app.tile;
  const el = h('button', {
    class: `tile ${wide ? 'is-wide' : ''}`, type: 'button',
    'data-longpress': '', 'data-app': id, 'data-kind': 'app',
    'aria-label': `${app.name}${pinned ? ', pinned' : ''}. ${av.label}. Hold OK for options.`,
    vars: { '--bg': t.bg, '--bg2': t.bg2 || t.bg, '--fg': t.fg }
  },
    h('span', { class: `tile-mark mark-${t.mark || 'plain'}` }, t.text || app.name),
    h('span', { class: 'tile-label' }, app.name),
    h('span', { class: 'tile-badges' },
      pinned ? h('span', { class: 'badge badge-icon', title: 'Pinned' }, icon('pin')) : null,
      av.mode === 'web' ? h('span', { class: 'badge badge-icon', title: av.label }, icon('globe')) : null,
      av.mode === 'unavailable' ? h('span', { class: 'badge badge-warn' }, icon('lock'), 'TV app') : null)
  );
  applyTileArt(el, id);
  el.addEventListener('click', () => { if (!grid.reordering) openApp(id); });
  el.addEventListener('longpress', () => { if (!grid.reordering) appMenu(el, id, inFolder); });
  return el;
}

/**
 * Tile artwork, in priority order:
 *   1. an image the user set on this tile (Tile image… option, per profile)
 *   2. a file in assets/tiles/ named after the app id (e.g. netflix.png), shared by every TV and profile
 *   3. nothing: the brand-colour tile with the name in type
 */
export function applyTileArt(el, id) {
  const own = store.profile()?.tileArt?.[id];
  const p = own ? media.url(own).then(u => (u ? { u, kind: 'own' } : null)) : folderArt(id).then(u => (u ? { u, kind: 'file' } : null));
  p.then(r => {
    if (!r || !el.isConnected && !el.parentNode) return;
    el.classList.add('has-art', r.kind === 'file' ? 'art-file' : 'art-own');
    el.prepend(h('span', { class: 'tile-art', vars: { '--art': `url("${r.u}")` } }));
  });
}

const TILE_EXTS = ['svg', 'png', 'webp', 'jpg'];
const folderCache = new Map();
const MISS_KEY = 'calzos:tiles:miss';
const MISS_TTL = 12 * 3600e3;   // a newly added file shows within 12 h, or at once via Settings › Home screen
const readMisses = () => { try { return JSON.parse(localStorage.getItem(MISS_KEY) || '{}'); } catch { return {}; } };
const saveMiss = (id) => { try { const m = readMisses(); m[id] = Date.now(); localStorage.setItem(MISS_KEY, JSON.stringify(m)); } catch { /* ignore */ } };
export function forgetTileMisses() { try { localStorage.removeItem(MISS_KEY); } catch { /* ignore */ } folderCache.clear(); }
/** Finds assets/tiles/<id>.<ext>. Results are cached so each file is checked once per visit. */
export function folderArt(id) {
  if (!/^[a-z0-9-]+$/.test(id)) return Promise.resolve(null); // custom shortcuts use their own Tile image
  if (!folderCache.has(id)) {
    const missedAt = readMisses()[id];
    if (missedAt && Date.now() - missedAt < MISS_TTL) return Promise.resolve(null);
    folderCache.set(id, (async () => {
      for (const ext of TILE_EXTS) {
        const url = `assets/tiles/${id}.${ext}`;
        const ok = await new Promise(res => { const img = new Image(); img.onload = () => res(true); img.onerror = () => res(false); img.src = url; });
        if (ok) return url;
      }
      saveMiss(id);
      return null;
    })());
  }
  return folderCache.get(id);
}

function folderTile(folder) {
  const minis = folder.items.slice(0, 4).map(id => {
    const a = resolveApp(id);
    return a ? h('span', { class: 'folder-mini', vars: { '--bg': a.tile.bg, '--bg2': a.tile.bg2 || a.tile.bg } }) : null;
  });
  while (minis.length < 4) minis.push(h('span', { class: 'folder-mini is-empty' }));
  const el = h('button', {
    class: 'tile tile-folder', type: 'button', 'data-longpress': '', 'data-folder': folder.id, 'data-kind': 'folder',
    'aria-label': `Folder ${folder.name}, ${folder.items.length} apps. Hold OK for options.`
  },
    h('span', { class: 'folder-inner' },
      h('span', { class: 'folder-minis', 'aria-hidden': 'true' }, minis),
      h('span', { class: 'folder-text' },
        h('span', { class: 'folder-name' }, folder.name),
        h('span', { class: 'folder-count' }, `${folder.items.length} app${folder.items.length === 1 ? '' : 's'}`)))
  );
  el.addEventListener('click', () => { if (!grid.reordering) openFolder(folder.id); });
  el.addEventListener('longpress', () => { if (!grid.reordering) folderMenu(el, folder.id); });
  return el;
}

function addTile(onClick) {
  return h('button', { class: 'tile tile-add', type: 'button', 'data-kind': 'add', 'data-fixed': '', onclick: onClick, 'aria-label': 'Add apps' },
    h('span', { class: 'tile-util' }, icon('apps-add'), 'Add Apps'));
}

/* ---------- Home grid ---------- */

export const grid = {
  el: null,
  reordering: false,
  lifted: null,
  snapshot: null,
  onAdd: null,
  onReorderChange: null
};

/** Items in display order: pinned first (in pin order), then the rest. */
export function displayItems(home = store.home) {
  const byKey = new Map(home.items.map(it => [it.kind === 'app' ? it.id : it.id, it]));
  const pinned = home.pinned.filter(id => byKey.has(id) && byKey.get(id).kind === 'app').map(id => byKey.get(id));
  const rest = home.items.filter(it => !(it.kind === 'app' && home.pinned.includes(it.id)));
  return [...pinned, ...rest];
}

export function renderGrid(container, { onAdd }) {
  grid.el = container;
  grid.onAdd = onAdd;
  const home = store.home;
  const focusedKey = document.activeElement?.closest?.('.app-grid') === container ? keyOf(document.activeElement) : null;
  clear(container);
  container.append(addTile(onAdd));
  for (const it of displayItems(home)) {
    let el;
    if (it.kind === 'app') el = appTile(it.id, { wide: home.wide.includes(it.id), pinned: home.pinned.includes(it.id) });
    else if (it.kind === 'folder') el = folderTile(it);
    if (el) { el.dataset.key = it.id; container.append(el); }
  }
  if (focusedKey) {
    const again = container.querySelector(`[data-key="${CSS.escape(focusedKey)}"]`) || container.querySelector('[data-kind="add"]');
    if (again) focus.set(again, { scroll: false });
  }
  setupDrag(container);
}

const keyOf = (el) => el?.dataset?.key || null;

/* ---------- Reorder mode (remote + pointer) ---------- */

export function startReorder(liftKey = null) {
  if (!grid.el) return;
  grid.reordering = true;
  grid.snapshot = JSON.stringify({ items: store.home.items, pinned: store.home.pinned });
  grid.el.closest('.home-apps')?.classList.add('is-reordering');
  grid.onReorderChange?.(true);
  focus.setInterceptor(reorderKeys);
  const target = liftKey ? grid.el.querySelector(`[data-key="${CSS.escape(liftKey)}"]`) : grid.el.querySelector('[data-key]');
  if (target) {
    focus.set(target);
    if (liftKey) lift(target);
  }
  toast('Reorder: OK picks up an app, arrows move it, OK drops it');
}

export function endReorder(save = true) {
  if (!grid.reordering) return;
  if (grid.lifted) drop(save);
  grid.reordering = false;
  focus.setInterceptor(null);
  grid.el.closest('.home-apps')?.classList.remove('is-reordering');
  grid.onReorderChange?.(false);
  if (save) {
    toast('App order saved');
  } else if (grid.snapshot) {
    const snap = JSON.parse(grid.snapshot);
    store.update('home', ({ home }) => { home.items = snap.items; home.pinned = snap.pinned; });
  }
  grid.snapshot = null;
}

function lift(el) {
  grid.lifted = el;
  el.classList.add('is-lifted');
  el.setAttribute('aria-grabbed', 'true');
}

function drop(commit = true) {
  const el = grid.lifted;
  if (!el) return;
  el.classList.remove('is-lifted');
  el.removeAttribute('aria-grabbed');
  grid.lifted = null;
  if (commit) commitDomOrder();
}

function movable() { return [...grid.el.querySelectorAll('[data-key]')]; }

function columns() {
  const tiles = movable();
  if (tiles.length < 2) return 1;
  const top = tiles[0].getBoundingClientRect().top;
  let n = 0;
  for (const t of [grid.el.querySelector('[data-kind="add"]'), ...tiles]) { if (t && Math.abs(t.getBoundingClientRect().top - top) < 4) n++; }
  return Math.max(1, n);
}

function reorderKeys(e, action) {
  const cur = document.activeElement;
  if (!grid.lifted) {
    if (action === 'back') { endReorder(true); return true; }
    if (action === 'enter' && cur?.dataset?.key && grid.el.contains(cur)) { if (!e.repeat) lift(cur); return true; }
    return false; // normal navigation (can also reach the Done button)
  }
  if (action === 'enter') { if (!e.repeat) { const el = grid.lifted; drop(true); focus.set(el); } return true; }
  if (action === 'back') {
    // Cancel this move only
    const snap = grid.snapshot;
    drop(false);
    if (snap) {
      const s = JSON.parse(snap);
      store.update('home', ({ home }) => { home.items = s.items; home.pinned = s.pinned; });
    }
    return true;
  }
  if (['left', 'right', 'up', 'down'].includes(action)) {
    const tiles = movable();
    const i = tiles.indexOf(grid.lifted);
    const layoutRow = document.querySelector('.home-apps')?.classList.contains('layout-row');
    const cols = layoutRow ? 1 : columns();
    let j = i;
    if (action === 'left') j = i - 1;
    if (action === 'right') j = i + 1;
    if (action === 'up') j = layoutRow ? i : i - cols;
    if (action === 'down') j = layoutRow ? i : i + cols;
    const [lo, hi] = boundary(tiles, grid.lifted);
    j = Math.max(lo, Math.min(hi, j));
    if (j !== i) {
      const ref = tiles[j];
      if (j > i) ref.after(grid.lifted); else ref.before(grid.lifted);
      focus.set(grid.lifted);
    }
    return true;
  }
  return true;
}

/** Pinned apps stay in front of unpinned ones; clamp moves to the item's own zone. */
function boundary(tiles, el) {
  const pinned = store.home.pinned;
  const isPinned = (t) => t.dataset.kind === 'app' && pinned.includes(t.dataset.app);
  const nPinned = tiles.filter(isPinned).length;
  return isPinned(el) ? [0, nPinned - 1] : [nPinned, tiles.length - 1];
}

function commitDomOrder() {
  const keys = movable().map(t => t.dataset.key);
  store.update('home', ({ home }) => {
    const map = new Map(home.items.map(it => [it.id, it]));
    home.items = keys.map(k => map.get(k)).filter(Boolean);
    // Keep anything not rendered (shouldn't happen) at the end
    for (const it of map.values()) if (!home.items.includes(it)) home.items.push(it);
    home.pinned = keys.filter(k => home.pinned.includes(k));
  });
}

/* Pointer drag: mouse any time, touch/pen in reorder mode. */
function setupDrag(container) {
  if (container._dragReady) return;
  container._dragReady = true;
  let st = null;
  container.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('[data-key]');
    if (!tile || e.button !== 0) return;
    if (e.pointerType !== 'mouse' && !grid.reordering) return;
    st = { tile, x: e.clientX, y: e.clientY, id: e.pointerId, active: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.active) {
      if (Math.hypot(dx, dy) < 10) return;
      st.active = true;
      const r = st.tile.getBoundingClientRect();
      st.off = { x: st.x - r.left, y: st.y - r.top };
      st.ghost = st.tile.cloneNode(true);
      st.ghost.classList.add('drag-ghost');
      st.ghost.removeAttribute('data-key');
      st.ghost.style.setProperty('width', `${r.width}px`);
      st.ghost.style.setProperty('height', `${r.height}px`);
      document.body.append(st.ghost);
      st.tile.classList.add('is-dragging');
      st.snap = JSON.stringify({ items: store.home.items, pinned: store.home.pinned });
    }
    e.preventDefault();
    st.ghost.style.setProperty('--dx', `${e.clientX - st.off.x}px`);
    st.ghost.style.setProperty('--dy', `${e.clientY - st.off.y}px`);
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-key]');
    if (over && over !== st.tile && container.contains(over)) {
      const tiles = movable();
      const [lo, hi] = boundary(tiles, st.tile);
      const j = tiles.indexOf(over);
      if (j >= lo && j <= hi) {
        const i = tiles.indexOf(st.tile);
        if (j > i) over.after(st.tile); else over.before(st.tile);
      }
    }
  }, { passive: false });
  const end = (e) => {
    if (!st || (e && e.pointerId !== st.id)) return;
    if (st.active) {
      st.ghost.remove();
      st.tile.classList.remove('is-dragging');
      st.tile.dataset.suppressClick = '1';
      setTimeout(() => { if (st?.tile) delete st.tile.dataset.suppressClick; }, 0);
      const t = st.tile;
      setTimeout(() => delete t.dataset.suppressClick, 50);
      commitDomOrder();
      if (!grid.reordering) toast('App moved');
    }
    st = null;
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/* ---------- Options menus ---------- */

function appMenu(anchor, id, inFolder) {
  const app = resolveApp(id);
  if (!app) return;
  const home = store.home;
  const isPinned = home.pinned.includes(id);
  const isWide = home.wide.includes(id);
  const folders = home.items.filter(i => i.kind === 'folder' && i.id !== inFolder);
  const hasArt = !!store.profile().tileArt[id];
  menu(anchor, [
    { label: 'Open', icon: 'play', onClick: () => openApp(id) },
    !inFolder && { label: isPinned ? 'Unpin' : 'Pin to front', icon: 'pin', onClick: () => togglePin(id) },
    !inFolder && { label: 'Move', icon: 'move', hint: 'Reorder', onClick: () => startReorder(id) },
    !inFolder && { label: isWide ? 'Standard size' : 'Wide tile', icon: 'resize', onClick: () => toggleWide(id) },
    'sep',
    { label: app.kind === 'web' ? 'Edit shortcut' : 'Rename', icon: 'edit', onClick: () => app.kind === 'web' ? editShortcut(id) : renameApp(id) },
    { label: hasArt ? 'Change tile image' : 'Tile image…', icon: 'image', onClick: () => tileImage(id) },
    hasArt && { label: 'Remove tile image', icon: 'close', onClick: () => removeTileImage(id) },
    folders.length || !inFolder ? { label: 'Add to folder…', icon: 'folder', onClick: () => chooseFolder(anchor, id, inFolder) } : null,
    inFolder && { label: 'Move out of folder', icon: 'arrow-up', onClick: () => moveOutOfFolder(id, inFolder) },
    'sep',
    { label: 'App info', icon: 'info', onClick: () => appInfo(id) },
    { label: 'Hide from Home', icon: 'eye-off', onClick: () => hideApp(id) },
    app.kind === 'web' && { label: 'Delete shortcut', icon: 'trash', danger: true, onClick: () => deleteShortcut(id) }
  ], { title: app.name });
}

function folderMenu(anchor, fid) {
  const f = store.home.items.find(i => i.id === fid);
  if (!f) return;
  menu(anchor, [
    { label: 'Open', icon: 'folder', onClick: () => openFolder(fid) },
    { label: 'Rename folder', icon: 'edit', onClick: () => renameFolder(fid) },
    { label: 'Move', icon: 'move', onClick: () => startReorder(fid) },
    'sep',
    { label: 'Ungroup', icon: 'apps-add', hint: 'Keeps apps', onClick: () => ungroup(fid) }
  ], { title: f.name });
}

export function togglePin(id) {
  store.update('home', ({ home }) => {
    if (home.pinned.includes(id)) home.pinned = home.pinned.filter(x => x !== id);
    else home.pinned.push(id);
  });
  toast(store.home.pinned.includes(id) ? 'Pinned to the front' : 'Unpinned');
}

function toggleWide(id) {
  store.update('home', ({ home }) => {
    if (home.wide.includes(id)) home.wide = home.wide.filter(x => x !== id);
    else home.wide.push(id);
  });
}

async function renameApp(id) {
  const app = resolveApp(id);
  const v = await form({
    title: `Rename ${app.baseName}`, icon: 'edit', submitLabel: 'Rename',
    fields: [{ name: 'name', label: 'Name on tile', value: app.name, maxlength: 24, hint: 'Leave empty to use the original name.' }]
  });
  if (!v) return;
  store.update('home', ({ profile }) => {
    if (v.name && v.name !== app.baseName) profile.renamed[id] = v.name;
    else delete profile.renamed[id];
  });
}

export async function addShortcut() {
  const v = await form({
    title: 'Add website shortcut', icon: 'globe', submitLabel: 'Add to Home',
    text: 'Any website can sit on your home screen as a tile. It opens in the browser.',
    fields: [
      { name: 'name', label: 'Name', placeholder: 'e.g. Leeds United', required: true, maxlength: 24 },
      { name: 'url', label: 'Web address', placeholder: 'e.g. leedsunited.com', required: true, type: 'text', validate: v => normaliseUrl(v) ? null : 'Enter a web address like example.com' },
      { name: 'color', label: 'Tile colour (hex)', placeholder: '#1d4ed8', value: randomColour(), validate: v => !v || /^#[0-9a-f]{6}$/i.test(v) ? null : 'Use a colour like #1d4ed8' }
    ]
  });
  if (!v) return null;
  const id = uid('web');
  store.update('home', ({ profile, home }) => {
    profile.custom[id] = { id, kind: 'web', name: v.name, url: normaliseUrl(v.url), color: v.color || '#2a2c33' };
    home.items.push({ kind: 'app', id });
  });
  toast(`${v.name} added to Home`);
  return id;
}

async function editShortcut(id) {
  const c = store.profile().custom[id];
  const v = await form({
    title: 'Edit shortcut', icon: 'edit',
    fields: [
      { name: 'name', label: 'Name', value: c.name, required: true, maxlength: 24 },
      { name: 'url', label: 'Web address', value: c.url, required: true, validate: v => normaliseUrl(v) ? null : 'Enter a web address like example.com' },
      { name: 'color', label: 'Tile colour (hex)', value: c.color, validate: v => !v || /^#[0-9a-f]{6}$/i.test(v) ? null : 'Use a colour like #1d4ed8' }
    ]
  });
  if (!v) return;
  store.update('home', ({ profile }) => { Object.assign(profile.custom[id], { name: v.name, url: normaliseUrl(v.url), color: v.color || c.color }); });
}

async function deleteShortcut(id) {
  const c = store.profile().custom[id];
  if (!await confirm({ title: `Delete ${c.name}?`, text: 'The shortcut is removed from this profile.', confirmLabel: 'Delete', danger: true })) return;
  store.update('home', ({ profile, home }) => {
    removeEverywhere(home, id);
    delete profile.custom[id];
    profile.saved = profile.saved.filter(s => s.appId !== id);
  });
  toast('Shortcut deleted');
}

function removeEverywhere(home, id) {
  home.items = home.items.filter(it => !(it.kind === 'app' && it.id === id));
  for (const f of home.items) if (f.kind === 'folder') f.items = f.items.filter(x => x !== id);
  home.pinned = home.pinned.filter(x => x !== id);
  home.wide = home.wide.filter(x => x !== id);
}

export function hideApp(id) {
  const app = resolveApp(id);
  store.update('home', ({ home }) => {
    removeEverywhere(home, id);
    if (!home.hidden.includes(id)) home.hidden.push(id);
  });
  toast(`${app.name} hidden. Show it again from Add Apps or Settings.`);
}

export function showApp(id) {
  store.update('home', ({ home }) => {
    home.hidden = home.hidden.filter(x => x !== id);
    if (!homeAppIds(home).includes(id)) home.items.push({ kind: 'app', id });
  });
}

export function addToHome(id) {
  store.update('home', ({ home }) => {
    home.hidden = home.hidden.filter(x => x !== id);
    if (!homeAppIds(home).includes(id)) home.items.push({ kind: 'app', id });
  });
  toast(`${resolveApp(id).name} added to Home`);
}

export function removeFromHome(id) {
  store.update('home', ({ home }) => removeEverywhere(home, id));
  toast(`${resolveApp(id).name} removed from Home`);
}

function tileImage(id) {
  const app = resolveApp(id);
  const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'file-input' });
  const urlInput = h('input', { class: 'input', type: 'url', placeholder: 'https://… image address', autocomplete: 'off' });
  const d = dialog({
    title: `Tile image for ${app.name}`, icon: 'image',
    text: 'Use your own artwork or logo image for this tile, for this profile on this TV. Images with a 16:9 shape look best. To set logos for every TV at once, put files in the site\'s calzos/assets/tiles folder instead (see the README there).',
    body: h('div', { class: 'form' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Image address'), urlInput),
      fileInput),
    actions: [
      { label: 'Choose file…', kind: 'ghost', icon: 'upload', onClick: () => { fileInput.click(); return false; } },
      { label: 'Cancel', kind: 'ghost' },
      {
        label: 'Use address', kind: 'primary', onClick: () => {
          const u = normaliseUrl(urlInput.value);
          if (!u) { toast('Enter an https:// image address', { kind: 'error' }); return false; }
          setArt(id, u);
        }
      }
    ]
  });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    try {
      const ref = await media.put(f, 1280);
      setArt(id, ref);
      d.close();
    } catch { toast('Couldn\'t save that image on this TV', { kind: 'error' }); }
  });
}

function setArt(id, ref) {
  const old = store.profile().tileArt[id];
  store.update('home', ({ profile }) => { profile.tileArt[id] = ref; });
  if (old && old !== ref) media.remove(old);
  toast('Tile image updated');
}

function removeTileImage(id) {
  const old = store.profile().tileArt[id];
  store.update('home', ({ profile }) => { delete profile.tileArt[id]; });
  media.remove(old);
}

export function appInfo(id) {
  const app = resolveApp(id);
  const av = availability(app);
  const pkg = app.native ? [app.native.android && `Android TV: ${app.native.android}`, app.native.fire && `Fire TV: ${app.native.fire}`].filter(Boolean) : [];
  dialog({
    title: app.name, icon: 'info',
    body: h('dl', { class: 'kv' },
      h('dt', {}, 'Type'), h('dd', {}, app.kind === 'web' ? 'Website shortcut' : `${app.category} app`),
      h('dt', {}, 'On this screen'), h('dd', {}, av.label),
      h('dt', {}, 'Web address'), h('dd', { class: 'code' }, app.web || 'None: TV app only'),
      app.kind === 'catalog' ? [h('dt', {}, 'TV app ID'), h('dd', { class: 'code' }, pkg.length ? pkg.join(' · ') : 'Not listed')] : null,
      h('dt', {}, 'Running on'), h('dd', {}, platform.label)),
    text: av.mode === 'native' ? null : app.kind === 'catalog' ? 'In the browser this tile opens the service\'s website. In the CalzOS launcher it will start the installed TV app instead.' : null,
    actions: [{ label: 'Close', kind: 'primary' }]
  });
}

/* ---------- Folders ---------- */

function chooseFolder(anchor, id, fromFolder) {
  const folders = store.home.items.filter(i => i.kind === 'folder' && i.id !== fromFolder);
  menu(anchor, [
    ...folders.map(f => ({ label: f.name, icon: 'folder', hint: `${f.items.length}`, onClick: () => moveToFolder(id, f.id, fromFolder) })),
    folders.length ? 'sep' : null,
    { label: 'New folder…', icon: 'plus', onClick: () => newFolder(id, fromFolder) }
  ], { title: 'Add to folder' });
}

async function newFolder(firstAppId, fromFolder) {
  const v = await form({ title: 'New folder', icon: 'folder', submitLabel: 'Create', fields: [{ name: 'name', label: 'Folder name', placeholder: 'e.g. Kids, Sport, Music', required: true, maxlength: 20 }] });
  if (!v) return;
  const fid = uid('fd');
  store.update('home', ({ home }) => {
    // Put the folder where the app was
    const idx = home.items.findIndex(it => it.kind === 'app' && it.id === firstAppId);
    removeFromContainers(home, firstAppId, fromFolder);
    const folder = { kind: 'folder', id: fid, name: v.name, items: [firstAppId] };
    if (idx >= 0) home.items.splice(Math.min(idx, home.items.length), 0, folder); else home.items.push(folder);
  });
  toast(`Folder "${v.name}" created`);
}

function removeFromContainers(home, id, fromFolder) {
  if (fromFolder) {
    const f = home.items.find(i => i.id === fromFolder);
    if (f) f.items = f.items.filter(x => x !== id);
  } else {
    home.items = home.items.filter(it => !(it.kind === 'app' && it.id === id));
  }
  home.pinned = home.pinned.filter(x => x !== id);
  home.wide = home.wide.filter(x => x !== id);
}

function moveToFolder(id, fid, fromFolder) {
  store.update('home', ({ home }) => {
    removeFromContainers(home, id, fromFolder);
    const f = home.items.find(i => i.id === fid);
    if (f && !f.items.includes(id)) f.items.push(id);
  });
  toast('Moved to folder');
  if (fromFolder) refreshFolderSheet(fromFolder);
}

function moveOutOfFolder(id, fid) {
  store.update('home', ({ home }) => {
    const f = home.items.find(i => i.id === fid);
    if (!f) return;
    f.items = f.items.filter(x => x !== id);
    const idx = home.items.indexOf(f);
    home.items.splice(idx + 1, 0, { kind: 'app', id });
  });
  refreshFolderSheet(fid);
}

async function renameFolder(fid) {
  const f = store.home.items.find(i => i.id === fid);
  const v = await form({ title: 'Rename folder', icon: 'edit', fields: [{ name: 'name', label: 'Folder name', value: f.name, required: true, maxlength: 20 }] });
  if (!v) return;
  store.update('home', ({ home }) => { home.items.find(i => i.id === fid).name = v.name; });
  refreshFolderSheet(fid);
}

function ungroup(fid) {
  store.update('home', ({ home }) => {
    const idx = home.items.findIndex(i => i.id === fid);
    if (idx < 0) return;
    const f = home.items[idx];
    home.items.splice(idx, 1, ...f.items.map(id => ({ kind: 'app', id })));
  });
  toast('Folder removed. Its apps are back on Home.');
}

let openFolderSheet = null;
export function openFolder(fid) {
  const f = store.home.items.find(i => i.id === fid);
  if (!f) return;
  const body = h('div', { class: 'app-grid', 'data-nav-group': 'folder' });
  const s = sheet({
    title: f.name, body, className: 'folder-sheet',
    onClose: () => { openFolderSheet = null; },
    actions: [{ label: 'Rename', icon: 'edit', onClick: () => renameFolder(fid) }]
  });
  openFolderSheet = { fid, body, s };
  fillFolder(fid);
}

function fillFolder(fid) {
  if (!openFolderSheet || openFolderSheet.fid !== fid) return;
  const f = store.home.items.find(i => i.id === fid);
  const { body, s } = openFolderSheet;
  if (!f) { closeLayer(s.el); return; }
  s.panel.querySelector('.sheet-title').textContent = f.name;
  clear(body);
  if (!f.items.length) {
    body.append(h('div', { class: 'empty' }, icon('folder'), h('h3', {}, 'This folder is empty'), h('p', {}, 'Hold OK on any app and choose "Add to folder".')));
  }
  for (const id of f.items) {
    const t = appTile(id, { inFolder: fid });
    if (t) body.append(t);
  }
  requestAnimationFrame(() => { if (!s.el.contains(document.activeElement)) focus.first(s.panel); });
}

function refreshFolderSheet(fid) { setTimeout(() => fillFolder(fid), 30); }
store.on('home', () => { if (openFolderSheet) fillFolder(openFolderSheet.fid); });

function randomColour() {
  const c = ['#1d4ed8', '#7c3aed', '#be185d', '#047857', '#b45309', '#0e7490', '#4b5563'];
  return c[Math.floor(Math.random() * c.length)];
}

export { hostOf };
