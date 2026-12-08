/**
 * TV guide data.
 *
 * Default source: Sky's public TV guide, read directly by the TV. Only this
 * profile's channels are requested (in batches of 20, a few at a time), from
 * yesterday to 7 days ahead.
 * Other sources: an XMLTV file (Freeview-EPG or your own), parsed in a
 * background worker. If Sky can't be reached, Freeview-EPG is tried instead.
 * The compact result (today plus the next 6 days) is cached in IndexedDB for
 * quick opening; it's too big for localStorage.
 */
import { store } from '../core/store.js';
import { GUIDE_SOURCE, SKY_GUIDE, epgIdFor, skySidFor } from '../data/channels.js';

const KEY = 'calzos:cache:guide';
const MAX_AGE = 3 * 3600e3;      // late schedule changes show up within a few hours
const BEHIND = 2 * 3600e3;
export const GUIDE_DAYS = 7;     // today and the next 6 days
export const DAY_START_HOUR = 6; // a TV day runs 06:00 to 06:00, like printed listings

/** Local 06:00 on the day `offset` days from today (0 = today). */
export function tvDayStart(offset = 0, at = Date.now()) {
  const d = new Date(at);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);   // 01:00 still belongs to last night
  d.setDate(d.getDate() + offset);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}
const horizon = () => tvDayStart(GUIDE_DAYS);

/* Tiny IndexedDB key-value store for the listings cache */
const idb = {
  db: null,
  open() {
    if (this.db) return this.db;
    this.db = new Promise((res, rej) => {
      if (!('indexedDB' in self)) return rej(new Error('IndexedDB unavailable'));
      const r = indexedDB.open('calzos-cache', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    this.db.catch(() => { this.db = null; });
    return this.db;
  },
  async get(k) {
    const db = await this.open();
    return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  },
  async set(k, v) {
    const db = await this.open();
    return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  }
};

export const guide = {
  status: 'idle', error: null, data: null, busy: false,

  /** 'sky' (default), the Freeview-EPG URL, or a custom XMLTV URL. */
  sourceUrl() {
    const src = store.settings?.guide?.source;
    return !src || src === 'sky' ? 'sky' : src === 'freeview' ? GUIDE_SOURCE : src;
  },
  sourceName(src = this.data?.source || this.sourceUrl()) {
    return src === 'sky' ? 'Sky\'s TV guide' : src === GUIDE_SOURCE ? 'Freeview-EPG' : 'your XMLTV file';
  },

  /** Listings ids for the current lineup and region. */
  wantedIds() {
    const region = store.settings?.guide?.region;
    return [...new Set((store.profile()?.channels || []).map(c => epgIdFor(c, region)).filter(Boolean))].sort();
  },

  /** Read the cache once. Safe to call often; resolves when the cache has been read. */
  load() {
    if (this.data) return Promise.resolve();
    if (!this.loading) {
      // The old 30-hour cache lived in localStorage: use it once, then free the space
      try {
        const old = JSON.parse(localStorage.getItem(KEY) || 'null');
        localStorage.removeItem(KEY);
        if (old?.progs) { this.data = old; this.status = 'ok'; }
      } catch { /* ignore */ }
      this.loading = idb.get(KEY).then(c => {
        if (c?.progs && !this.data) { this.data = c; this.status = 'ok'; this.emit(); }
      }).catch(() => { /* no cache: listings load from the network */ });
    }
    return this.loading;
  },

  covers(ids) {
    const d = this.data;
    if (!d || d.source !== this.sourceUrl()) return false;
    return ids.every(id => d.ids.includes(id));
  },

  fresh() {
    const d = this.data;
    // Refresh every few hours, and once a day so the 7th day appears
    return d && Date.now() - d.fetchedAt < MAX_AGE && d.to >= horizon();
  },

  async refresh(force = false) {
    await this.load();
    const ids = this.wantedIds();
    if (!force && this.covers(ids) && this.fresh() && this.hasArtwork()) { this.status = 'ok'; this.emit(); return; }
    if (this.busy) return;
    if (!navigator.onLine) { this.error = 'This TV is offline'; this.status = this.data ? 'ok' : 'error'; this.emit(); return; }
    this.busy = true;
    if (!this.data || !this.covers(ids)) this.status = 'loading';
    this.emit();
    const from = Math.min(Date.now() - BEHIND, tvDayStart(0)), to = horizon();
    try {
      let src = this.sourceUrl();
      let r = src === 'sky' ? await fetchSky(ids, from, to) : await runWorker({ url: src, ids, from, to });
      if (!r.ok && src === 'sky') {
        // Sky unreachable: fall back to the Freeview listings file
        const fb = await runWorker({ url: GUIDE_SOURCE, ids, from, to });
        if (fb.ok) { r = fb; src = GUIDE_SOURCE; this.fallback = `Sky guide unavailable (${r.error || 'error'}), using Freeview-EPG`; }
      } else this.fallback = null;
      if (!r.ok) throw new Error(r.error);
      this.data = { source: this.sourceUrl(), loadedFrom: src, ids, from, to, fetchedAt: r.fetchedAt, channels: r.channels, progs: r.progs };
      this.status = 'ok'; this.error = null; this.stale = false;
      idb.set(KEY, this.data).catch(() => { /* no IndexedDB: keep in memory */ });
    } catch (e) {
      this.error = e.message || 'Listings unavailable';
      this.stale = !!this.data;
      this.status = this.data ? 'ok' : 'error';
    }
    this.busy = false;
    this.emit();
  },

  /** Programmes for a listings id: [{ s, e, t, d, ep, img, movie }] */
  list(id) {
    return (this.data?.progs?.[id] || []).map(p => ({ s: p[0], e: p[1], t: p[2], d: p[3], ep: p[4], img: p[5] || '', movie: !!p[6] }));
  },

  /** Older caches (before artwork was kept) are refreshed once. */
  hasArtwork() { const any = Object.values(this.data?.progs || {})[0]; return !any || any[0]?.length >= 7; },

  nowNext(id, at = Date.now()) {
    const l = this.list(id);
    const i = l.findIndex(p => p.s <= at && p.e > at);
    if (i >= 0) return [l[i], l[i + 1] || null];
    const nxt = l.find(p => p.s > at);
    return [null, nxt || null];
  },

  emit() { store.emit('svc:guide', this); }
};

/* ---------- Sky TV guide ---------- */
const BATCH = 20;
const ymd = (d) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
const tidy = (sy) => (sy || '').replace(/\s*\((S\d+,?\s*)?ep\s*\d+(\/\d+)?\)\s*$/i, '').replace(/\s*\[(S|AD|HD|SL)(,\s*(S|AD|HD|SL))*\]\s*$/i, '').trim();

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { credentials: 'omit', signal: ctl.signal });
    if (!r.ok) throw new Error(`Sky guide answered ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

/** Run fn over items, at most `n` at a time. Results are like Promise.allSettled's. */
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      try { out[i] = { status: 'fulfilled', value: await fn(items[i]) }; } catch (reason) { out[i] = { status: 'rejected', reason }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

async function fetchSky(ids, from, to) {
  try {
    const bySid = new Map();
    for (const id of ids) { const sid = skySidFor(id); if (sid) (bySid.get(sid) || bySid.set(sid, []).get(sid)).push(id); }
    const sids = [...bySid.keys()];
    // Sky's schedule days are UTC dates: cover every one from the day before `from` to `to`
    const days = [];
    for (let d = from - 6 * 3600e3; d < to; d += 24 * 3600e3) days.push(ymd(new Date(d)));
    days.push(ymd(new Date(to)));
    const jobs = [];
    for (const day of [...new Set(days)]) for (let i = 0; i < sids.length; i += BATCH) jobs.push(`${SKY_GUIDE}/schedule/${day}/${sids.slice(i, i + BATCH).join(',')}`);
    const results = await pool(jobs, 6, getJSON);
    if (jobs.length && results.every(r => r.status === 'rejected')) {
      const e = results[0].reason;
      return { ok: false, error: e?.name === 'AbortError' ? 'Sky guide timed out' : e instanceof TypeError ? 'Couldn\'t reach the Sky guide' : (e?.message || 'Sky guide error') };
    }
    const progs = {};
    const seen = new Set();
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      for (const sch of r.value.schedule || []) {
        for (const ev of sch.events || []) {
          const s = ev.st * 1000, e = (ev.st + ev.d) * 1000;
          if (e <= from || s >= to) continue;
          const key = `${sch.sid}|${ev.st}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const ep = ev.seasonnumber && ev.episodenumber ? `S${ev.seasonnumber}E${ev.episodenumber}` : ev.episodenumber ? `Ep ${ev.episodenumber}` : '';
          const img = ev.programmeuuid ? `https://images.metadata.sky.com/pd-image/${ev.programmeuuid}/cover` : '';
          const row = [s, e, ev.t || '', tidy(ev.sy).slice(0, 400), ep, img, 0];
          for (const id of bySid.get(String(sch.sid)) || []) (progs[id] || (progs[id] = [])).push(row);
        }
      }
    }
    for (const k in progs) progs[k].sort((a, b) => a[0] - b[0]);
    // Channel catalogue for "Add channel": Sky's UK channel list (radio left out)
    let channels = ids.map(id => ({ id, name: id }));
    try {
      const list = await getJSON(`${SKY_GUIDE}/services/4101/1`);
      const cat = (list.services || []).filter(x => x.c && !String(x.c).startsWith('0') && !/\+1$/.test(x.t)).map(x => ({ id: `sky:${x.sid}`, name: x.t, num: x.c }));
      channels = [...channels, ...cat];
    } catch { /* catalogue is optional */ }
    return { ok: true, fetchedAt: Date.now(), channels, progs };
  } catch (e) {
    return { ok: false, error: e?.message || 'Sky guide error' };
  }
}

function runWorker(msg) {
  return new Promise((resolve) => {
    let w;
    try { w = new Worker(new URL('../workers/xmltv.js', import.meta.url)); }
    catch { resolve({ ok: false, error: 'This browser can\'t run the listings worker' }); return; }
    const t = setTimeout(() => { w.terminate(); resolve({ ok: false, error: 'Listings took too long to load' }); }, 90_000);
    w.onmessage = (e) => { clearTimeout(t); w.terminate(); resolve(e.data); };
    w.onerror = (e) => { clearTimeout(t); w.terminate(); resolve({ ok: false, error: e.message || 'Listings worker failed' }); };
    w.postMessage(msg);
  });
}
