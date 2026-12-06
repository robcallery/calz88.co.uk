/**
 * Small base for live data sources. Each service keeps:
 *   status: 'off' | 'unconfigured' | 'loading' | 'ok' | 'error'
 *   data, fetchedAt, error, source
 * Results are cached in localStorage so a TV that has just woken up shows the
 * last real result (clearly labelled with its age) rather than nothing.
 * Nothing is ever invented: on failure the UI says so.
 */
import { store } from '../core/store.js';

export function createService({ name, source, ttl, cacheKey, fetcher, isConfigured = () => true, isEnabled = () => true }) {
  const svc = {
    name, source,
    status: 'idle', data: null, fetchedAt: 0, error: null, key: null,
    timer: null,

    load() {
      try {
        const c = JSON.parse(localStorage.getItem(`calzos:cache:${name}`) || 'null');
        if (c && c.key === cacheKey()) { this.data = c.data; this.fetchedAt = c.fetchedAt; this.key = c.key; this.status = 'ok'; }
      } catch { /* ignore */ }
    },

    save() {
      try { localStorage.setItem(`calzos:cache:${name}`, JSON.stringify({ key: this.key, data: this.data, fetchedAt: this.fetchedAt })); } catch { /* ignore */ }
    },

    async refresh(force = false) {
      if (!isEnabled()) { this.status = 'off'; this.emit(); return; }
      if (!isConfigured()) { this.status = 'unconfigured'; this.data = null; this.emit(); return; }
      const key = cacheKey();
      if (key !== this.key) { this.data = null; this.fetchedAt = 0; this.key = key; }
      if (!force && this.data && Date.now() - this.fetchedAt < ttl) { this.status = 'ok'; this.emit(); return; }
      if (!navigator.onLine) { this.status = this.data ? 'ok' : 'error'; this.error = 'This TV is offline'; this.emit(); return; }
      this.status = this.data ? 'ok' : 'loading';
      this.emit();
      try {
        const data = await fetcher();
        if (cacheKey() !== key) return; // settings changed while loading
        this.data = data; this.fetchedAt = Date.now(); this.status = 'ok'; this.error = null;
        this.save();
      } catch (e) {
        this.error = e?.message || 'Request failed';
        this.status = this.data ? 'ok' : 'error';
        this.stale = !!this.data;
      }
      this.emit();
    },

    start() {
      this.load();
      this.refresh();
      clearInterval(this.timer);
      this.timer = setInterval(() => this.refresh(), Math.min(ttl, 15 * 60_000));
    },

    emit() { store.emit(`svc:${name}`, this); }
  };
  return svc;
}

export async function getJSON(url, { timeout = 12000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`Server answered ${r.status}`);
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Timed out');
    if (e instanceof TypeError) throw new Error('Couldn\'t connect');
    throw e;
  } finally { clearTimeout(t); }
}
