/**
 * TV guide data.
 *
 * Default source: Sky's public TV guide, read directly by the TV. Only this
 * profile's channels are requested (in batches), for yesterday, today and
 * tomorrow: a few small requests rather than one big file.
 * Other sources: an XMLTV file (Freeview-EPG or your own), parsed in a
 * background worker. If Sky can't be reached, Freeview-EPG is tried instead.
 * The compact result (about the next 30 hours) is cached for quick opening.
 */
import { store } from '../core/store.js';
import { GUIDE_SOURCE, SKY_GUIDE, epgIdFor, skySidFor } from '../data/channels.js';

const KEY = 'calzos:cache:guide';
const MAX_AGE = 3 * 3600e3;      // late schedule changes show up within a few hours
const AHEAD = 30 * 3600e3;
const BEHIND = 2 * 3600e3;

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

  load() {
    if (this.data) return;
    try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c?.progs) { this.data = c; this.status = 'ok'; } } catch { /* ignore */ }
  },

  covers(ids) {
    const d = this.data;
    if (!d || d.source !== this.sourceUrl()) return false;
    return ids.every(id => d.ids.includes(id));
  },

  fresh() {
    const d = this.data;
    return d && Date.now() - d.fetchedAt < MAX_AGE && d.to - Date.now() > 12 * 3600e3;
  },

  async refresh(force = false) {
    this.load();
    const ids = this.wantedIds();
    if (!force && this.covers(ids) && this.fresh() && this.hasArtwork()) { this.status = 'ok'; this.emit(); return; }
    if (this.busy) return;
    if (!navigator.onLine) { this.error = 'This TV is offline'; this.status = this.data ? 'ok' : 'error'; this.emit(); return; }
    this.busy = true;
    if (!this.data || !this.covers(ids)) this.status = 'loading';
    this.emit();
    const from = Date.now() - BEHIND, to = Date.now() + AHEAD;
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
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full: keep in memory */ }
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

async function fetchSky(ids, from, to) {
  try {
    const bySid = new Map();
    for (const id of ids) { const sid = skySidFor(id); if (sid) (bySid.get(sid) || bySid.set(sid, []).get(sid)).push(id); }
    const sids = [...bySid.keys()];
    const days = [new Date(from - 24 * 3600e3), new Date(from), new Date(Date.now()), new Date(Date.now() + 24 * 3600e3)].map(ymd).filter((v, i, a) => a.indexOf(v) === i);
    const jobs = [];
    for (const day of days) for (let i = 0; i < sids.length; i += BATCH) jobs.push(`${SKY_GUIDE}/schedule/${day}/${sids.slice(i, i + BATCH).join(',')}`);
    const results = await Promise.allSettled(jobs.map(getJSON));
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
