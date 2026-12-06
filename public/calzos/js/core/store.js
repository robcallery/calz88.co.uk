/**
 * CalzOS state store.
 *
 * Shape (see README "Data model"):
 *   state.device            this television (id, name, slot 1–4, sync mode, inputs)
 *   state.profiles[id]      a person: settings, home layout, shortcuts, calendar …
 *   state.device.local[id]  when device.mode === 'custom', this TV's own copy of
 *                           { settings, home } for that profile
 *
 * Every profile carries updatedAt + rev so a future sync server can merge
 * per-record with last-writer-wins (see js/core/sync.js).
 */
import { emptyState, newProfile, defaultSettings, defaultHome, SCHEMA_VERSION } from './defaults.js';
import { clone, debounce } from './util.js';
import { defaultLineup, packageLineup, SKY_SIDS } from '../data/channels.js';
import { DEFAULT_HOME } from '../data/catalog.js';

const KEY = 'calzos:v1';
const listeners = new Map();
let state = null;
let storageOk = true;

function readRaw() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

const persist = debounce(() => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; }
  catch (e) { storageOk = false; emit('storage-error', e); }
}, 150);

function emit(topic, detail) {
  for (const t of [topic, '*']) (listeners.get(t) || []).forEach(fn => { try { fn(detail, topic); } catch (e) { console.error(e); } });
}

/** Fill in any keys missing from older saves without losing user data. */
function deepFill(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (!(k in target) || target[k] === undefined) target[k] = clone(v);
    else if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) deepFill(target[k], v);
  }
  return target;
}

/** Put the default apps in CalzOS's default order, keeping folders, shortcuts and other apps after them. */
function reorderHome(home) {
  if (!home || !Array.isArray(home.items)) return;
  const inFolders = new Set(home.items.filter(it => it.kind === 'folder').flatMap(it => it.items || []));
  const byId = new Map(home.items.filter(it => it.kind === 'app').map(it => [it.id, it]));
  const first = DEFAULT_HOME.filter(id => !inFolders.has(id)).map(id => byId.get(id) || { kind: 'app', id });
  home.items = [...first, ...home.items.filter(it => !first.includes(it))];
  // Pinned apps always sit first, so drop pins that would undo this order
  if (Array.isArray(home.pinned)) home.pinned = home.pinned.filter(id => !DEFAULT_HOME.includes(id));
}

export function migrate(s) {
  if (!s || typeof s !== 'object' || !s.profiles) return emptyState();
  const base = emptyState();
  deepFill(s, { ...base, profiles: {}, order: [] });
  deepFill(s.device, base.device);
  for (const p of Object.values(s.profiles)) {
    const needsLineup = (p.lineupVersion || 0) < 2;
    const needsHome = (p.homeVersion || 0) < 2;
    const fresh = newProfile({ name: p.name || 'Profile' });
    deepFill(p, { ...fresh, id: p.id, name: p.name });
    deepFill(p.settings, defaultSettings());
    deepFill(p.home, defaultHome());
    // v2 lineup: channels gained TV-guide listings. Keep any channels the user added.
    if (needsLineup) {
      const custom = (p.channels || []).filter(c => c && !String(c.id).startsWith('ch-'));
      p.channels = [...defaultLineup(), ...custom.map(c => ({ ...c, epg: c.epg || null }))];
      p.lineupVersion = 2;
    }
    // v3: Sky renamed several channels (Showcase/Max → Sky One, Sky Cinema → Sky Action etc.).
    // Rebuild any streaming package already added, keeping favourites and hidden flags.
    if ((p.lineupVersion || 0) < 3) {
      const old = p.channels || [];
      for (const pkg of [...new Set(old.filter(c => c.pkg && c.pkg !== 'freeview').map(c => c.pkg))]) {
        const flags = new Map(old.filter(c => c.pkg === pkg).map(c => [c.epg, { fav: c.fav, hidden: c.hidden }]));
        const at = old.findIndex(c => c.pkg === pkg);
        const fresh = packageLineup(pkg).map(c => ({ ...c, ...(flags.get(c.epg) || {}) }));
        const rest = old.filter(c => c.pkg !== pkg);
        rest.splice(Math.min(at, rest.length), 0, ...fresh);
        old.splice(0, old.length, ...rest);
      }
      p.channels = old.filter(c => !c.pkg || c.pkg === 'freeview' || SKY_SIDS[c.epg]);
      p.lineupVersion = 3;
    }
    // v4: the guide's own channel order (Dec 2026). The new default lineup comes
    // first, keeping favourites, hidden flags and edited links; any channels the
    // user added themselves (and other streaming-service channels) follow it.
    if ((p.lineupVersion || 0) < 4) {
      const old = p.channels || [];
      const prev = new Map(old.map(c => [c.epg || c.id, c]));
      const oldDefaults = new Set(['lc-bbcone', 'lc-bbctwo', 'lc-itv1', 'lc-c4', 'lc-5', 'lc-itv2', 'lc-bbcthree', 'lc-bbcfour', 'lc-itv3', 'lc-itv4',
        'lc-e4', 'lc-film4', 'lc-more4', 'lc-5usa', 'lc-5star', 'lc-dave', 'lc-drama', 'lc-bbcnews', 'lc-skynews', 'lc-gbnews', 'lc-cbbc',
        'lc-cbeebies', 'lc-parliament']);
      const fresh = defaultLineup().map(c => {
        const o = prev.get(c.epg) || old.find(x => x.id === c.id);
        if (!o) return c;
        const keep = { fav: o.fav, hidden: o.hidden };
        // A link the user edited on a free channel survives; service links are refreshed.
        if (c.pkg === 'freeview' && o.id === c.id && o.url && o.url !== c.url) Object.assign(keep, { url: o.url, note: o.note });
        return { ...c, ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v !== undefined)) };
      });
      const taken = new Set(fresh.flatMap(c => [c.id, c.epg]));
      const rest = old.filter(c => !oldDefaults.has(c.id) && !taken.has(c.id) && !(c.epg && taken.has(c.epg)));
      p.channels = [...fresh, ...rest];
      p.lineupVersion = 4;
    }
    // v2 home: UK TV apps first (iPlayer, ITVX, Channel 4, 5), then streaming, then music.
    if (needsHome) {
      reorderHome(p.home);
      const loc = s.device?.local?.[p.id];
      if (loc?.home) reorderHome(loc.home);
      p.homeVersion = 2;
    }
  }
  for (const loc of Object.values(s.device.local || {})) {
    if (loc.settings) deepFill(loc.settings, defaultSettings());
    if (loc.home) deepFill(loc.home, defaultHome());
  }
  s.order = (s.order || []).filter(id => s.profiles[id]);
  for (const id of Object.keys(s.profiles)) if (!s.order.includes(id)) s.order.push(id);
  if (!s.profiles[s.activeProfileId]) s.activeProfileId = s.order[0] || null;
  s.schema = SCHEMA_VERSION;
  return s;
}

export const store = {
  load() {
    state = migrate(readRaw());
    try { localStorage.setItem(KEY + ':probe', '1'); localStorage.removeItem(KEY + ':probe'); } catch { storageOk = false; }
    return state;
  },
  get state() { return state; },
  get storageOk() { return storageOk; },

  on(topic, fn) {
    if (!listeners.has(topic)) listeners.set(topic, new Set());
    listeners.get(topic).add(fn);
    return () => listeners.get(topic).delete(fn);
  },
  emit,

  profile(id = state.activeProfileId) { return state.profiles[id] || null; },
  profiles() { return state.order.map(id => state.profiles[id]); },

  /** True when this TV keeps its own settings/home for the active profile. */
  isCustomTV() { return state.device.mode === 'custom'; },

  /** The settings + home actually in effect on this TV. */
  eff(pid = state.activeProfileId) {
    const p = state.profiles[pid];
    if (!p) return null;
    if (state.device.mode === 'custom') {
      const loc = state.device.local[pid] ||= { settings: clone(p.settings), home: clone(p.home) };
      return { settings: loc.settings, home: loc.home, profile: p };
    }
    return { settings: p.settings, home: p.home, profile: p };
  },
  get settings() { return this.eff()?.settings; },
  get home() { return this.eff()?.home; },

  /**
   * Mutate state. `fn` receives helpers; return value is passed through.
   * topic: what changed ('settings', 'home', 'profile', 'device', …) for re-render.
   */
  update(topic, fn) {
    const e = this.eff();
    const res = fn({ state, profile: e?.profile, settings: e?.settings, home: e?.home, device: state.device });
    const p = e?.profile;
    if (p) { p.updatedAt = Date.now(); p.rev = (p.rev || 0) + 1; }
    state.updatedAt = Date.now();
    persist();
    emit(topic);
    return res;
  },

  addProfile({ name, color }) {
    const p = newProfile({ name, color });
    state.profiles[p.id] = p;
    state.order.push(p.id);
    if (!state.activeProfileId) state.activeProfileId = p.id;
    persist();
    emit('profiles');
    return p;
  },

  removeProfile(id) {
    if (state.order.length <= 1) return false;
    delete state.profiles[id];
    delete state.device.local[id];
    state.order = state.order.filter(x => x !== id);
    if (state.activeProfileId === id) state.activeProfileId = state.order[0];
    persist();
    emit('profiles');
    emit('settings');
    emit('home');
    return true;
  },

  switchProfile(id) {
    if (!state.profiles[id]) return;
    state.activeProfileId = id;
    persist();
    emit('profiles');
    emit('settings');
    emit('home');
  },

  /** Change sync mode for this TV. 'custom' takes a copy; 'shared' discards it. */
  setDeviceMode(mode) {
    const d = state.device;
    if (mode === d.mode) return;
    if (mode === 'custom') {
      d.local = {};
      for (const p of this.profiles()) d.local[p.id] = { settings: clone(p.settings), home: clone(p.home) };
    } else {
      d.local = {};
    }
    d.mode = mode;
    persist();
    emit('device'); emit('settings'); emit('home');
  },

  /** Copy this TV's custom settings up to the shared profile (keeps custom mode). */
  pushLocalToProfile() {
    const pid = state.activeProfileId;
    const loc = state.device.local[pid];
    if (!loc) return;
    const p = state.profiles[pid];
    p.settings = clone(loc.settings); p.home = clone(loc.home);
    p.updatedAt = Date.now(); p.rev++;
    persist(); emit('profiles');
  },

  replaceState(next) {
    state = migrate(next);
    persist();
    emit('profiles'); emit('settings'); emit('home'); emit('device');
  },

  resetAll() {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    state = emptyState();
    emit('reset');
  },

  flush() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } },

  snapshot() { return clone(state); }
};

window.addEventListener('pagehide', () => store.flush());
