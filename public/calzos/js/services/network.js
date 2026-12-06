/**
 * Network status. Browsers expose very little: online/offline everywhere,
 * and on Chromium-based browsers (including Fire TV's Silk) a rough
 * connection type, speed estimate and round-trip time. CalzOS also times a
 * tiny request to its own server. Wi-Fi name and signal strength are not
 * available to web pages.
 */
import { store } from '../core/store.js';

export const network = {
  online: navigator.onLine,
  info: null,
  ping: null,
  pingAt: 0,

  start() {
    const upd = () => { this.online = navigator.onLine; this.read(); this.emit(); };
    addEventListener('online', () => { upd(); this.measure(); });
    addEventListener('offline', upd);
    navigator.connection?.addEventListener?.('change', upd);
    this.read();
    this.measure();
    setInterval(() => this.measure(), 5 * 60_000);
  },

  read() {
    const c = navigator.connection;
    this.info = c ? { type: c.type || null, effective: c.effectiveType || null, downlink: c.downlink ?? null, rtt: c.rtt ?? null, saveData: !!c.saveData } : null;
  },

  async measure() {
    if (!navigator.onLine) { this.ping = null; this.emit(); return; }
    try {
      const t0 = performance.now();
      const r = await fetch(`manifest.webmanifest?ping=${Date.now()}`, { cache: 'no-store' });
      await r.text();
      this.ping = Math.round(performance.now() - t0);
      this.pingAt = Date.now();
    } catch { this.ping = null; }
    this.emit();
  },

  emit() { store.emit('svc:network', this); }
};
