/**
 * Media store: user photos for wallpapers, hero slides and tile art.
 * Kept in IndexedDB (localStorage is too small for images). State refers to
 * an image as "media:<id>"; plain https URLs are also accepted anywhere a
 * media ref is used.
 */
import { uid } from './util.js';

const DB = 'calzos';
const STORE = 'media';
let dbp = null;
const urlCache = new Map();

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
  }));
}

export const media = {
  available: async () => { try { await open(); return true; } catch { return false; } },

  /** Store an image, downscaled so a 4K wallpaper stays a reasonable size. Returns "media:<id>". */
  async put(file, maxEdge = 3840) {
    const blob = await downscale(file, maxEdge);
    const id = uid('m');
    await tx('readwrite', s => s.put(blob, id));
    return `media:${id}`;
  },

  async get(ref) {
    const id = ref.slice(6);
    return tx('readonly', s => s.get(id));
  },

  /** Resolve any ref (media:… or URL) to something an <img>/CSS can use. */
  async url(ref) {
    if (!ref) return '';
    if (!ref.startsWith('media:')) return ref;
    if (urlCache.has(ref)) return urlCache.get(ref);
    try {
      const blob = await this.get(ref);
      if (!blob) return '';
      const u = URL.createObjectURL(blob);
      urlCache.set(ref, u);
      return u;
    } catch { return ''; }
  },

  async remove(ref) {
    if (!ref || !ref.startsWith('media:')) return;
    const u = urlCache.get(ref);
    if (u) { URL.revokeObjectURL(u); urlCache.delete(ref); }
    try { await tx('readwrite', s => s.delete(ref.slice(6))); } catch { /* ignore */ }
  },

  async clearAll() {
    for (const u of urlCache.values()) URL.revokeObjectURL(u);
    urlCache.clear();
    try { await tx('readwrite', s => s.clear()); } catch { /* ignore */ }
  },

  /** For export: { id: dataURL } */
  async exportAll(refs) {
    const out = {};
    for (const ref of refs) {
      const blob = await this.get(ref).catch(() => null);
      if (blob) out[ref] = await blobToDataURL(blob);
    }
    return out;
  },

  async importAll(map) {
    for (const [ref, dataUrl] of Object.entries(map || {})) {
      if (!ref.startsWith('media:') || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) continue;
      const blob = await (await fetch(dataUrl)).blob();
      await tx('readwrite', s => s.put(blob, ref.slice(6)));
      urlCache.delete(ref);
    }
  }
};

function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}

async function downscale(file, maxEdge) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 2_500_000) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.88));
  } catch { return file; }
}
