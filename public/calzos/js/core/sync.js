/**
 * Settings export/import and the sync contract for a future server.
 *
 * Today: settings move between TVs as a JSON file ("CalzOS backup").
 * Later: a SyncAdapter can push/pull the same records automatically. CalzOS
 * ships with NullSync only. Nothing leaves the TV unless the user exports it.
 *
 * SyncAdapter contract (implement in a server build):
 *   name: string
 *   async pull(sinceTs) -> { profiles: Profile[], deletedProfileIds: string[], serverTime }
 *   async push({ deviceId, profiles: Profile[], deletedProfileIds }) -> { ok, serverTime }
 * Merge rule: per profile, the record with the higher `updatedAt` wins
 * (ties: higher `rev`). Device-only data (state.device, including a TV's own
 * "custom" copy) is never overwritten by sync.
 */
import { store, migrate } from './store.js';
import { media } from './media.js';
import { SCHEMA_VERSION } from './defaults.js';

export const NullSync = {
  name: 'Off (this TV only)',
  async pull() { return { profiles: [], deletedProfileIds: [], serverTime: Date.now() }; },
  async push() { return { ok: true, serverTime: Date.now() }; }
};

/** Merge remote profiles into local state using last-writer-wins. Exported for the future adapter and tests. */
export function mergeProfiles(local, remote) {
  for (const rp of remote) {
    const lp = local.profiles[rp.id];
    if (!lp || rp.updatedAt > lp.updatedAt || (rp.updatedAt === lp.updatedAt && rp.rev > lp.rev)) {
      local.profiles[rp.id] = rp;
      if (!local.order.includes(rp.id)) local.order.push(rp.id);
    }
  }
  return local;
}

function collectMediaRefs(s) {
  const refs = new Set();
  const walk = (v) => {
    if (typeof v === 'string' && v.startsWith('media:')) refs.add(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(s);
  return [...refs];
}

export async function buildExport({ includeMedia = true, includeDevice = true } = {}) {
  const s = store.snapshot();
  if (!includeDevice) { delete s.device; }
  const out = {
    format: 'calzos-backup',
    schema: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state: s
  };
  if (includeMedia) out.media = await media.exportAll(collectMediaRefs(s));
  return out;
}

export function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Validate and apply an import.
 * mode 'replace': backup replaces everything except this TV's identity (unless keepDevice false).
 * mode 'merge': profiles merged by id with last-writer-wins.
 */
export async function applyImport(text, { mode = 'replace', keepDevice = true } = {}) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('That isn\'t valid JSON.'); }
  if (!data || data.format !== 'calzos-backup' || !data.state || typeof data.state.profiles !== 'object') {
    throw new Error('This file isn\'t a CalzOS backup.');
  }
  if (data.schema > SCHEMA_VERSION) throw new Error('This backup was made by a newer version of CalzOS.');
  const incoming = migrate(data.state);
  if (!Object.keys(incoming.profiles).length) throw new Error('The backup contains no profiles.');
  if (data.media) await media.importAll(data.media);

  const cur = store.snapshot();
  let next;
  if (mode === 'merge') {
    next = mergeProfiles(cur, Object.values(incoming.profiles));
  } else {
    next = incoming;
    if (keepDevice || !data.state.device) next.device = cur.device;
  }
  store.replaceState(next);
  return { profiles: Object.keys(incoming.profiles).length };
}
