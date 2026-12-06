/**
 * CalzOS channel icons: original badges, not broadcaster logos.
 * Each badge shows a small network label (BBC, ITV, SKY SPORTS…) and the
 * channel in large type, tinted by network from CalzOS's own palette.
 *
 * Your own image wins if you add one: calzos/assets/channels/<slug>.svg|png|webp,
 * where <slug> is shown in assets/channels/README.md (e.g. bbcone, itv1,
 * now-skyatlantic). Missing files are remembered for 12 hours.
 */
import { h } from '../core/util.js';

// Network families: label + CalzOS colour pair (deliberately not brand colours)
const FAM = {
  bbc: { label: 'BBC', a: '#3d4d73', b: '#232c45' },
  itv: { label: 'ITV', a: '#5a467d', b: '#30254a' },
  c4: { label: 'C4', a: '#2f6658', b: '#1a3b33' },
  five: { label: 'FIVE', a: '#7a3f55', b: '#43212f' },
  u: { label: 'U&', a: '#6e5a33', b: '#3c311b' },
  sky: { label: 'SKY', a: '#2f5a8a', b: '#1a3350' },
  skysports: { label: 'SKY SPORTS', a: '#24496b', b: '#132a3f' },
  skyfilm: { label: 'SKY FILMS', a: '#5a3a6e', b: '#311f3d' },
  tnt: { label: 'TNT SPORTS', a: '#6b3434', b: '#3b1b1b' },
  wbd: { label: '', a: '#3f6136', b: '#22361d' },
  news: { label: 'NEWS', a: '#4b4f57', b: '#2a2d32' },
  kids: { label: 'KIDS', a: '#7a6534', b: '#45391c' },
  other: { label: '', a: '#3e4350', b: '#23262e' }
};

const SKY_FILMS = /^Sky (Premiere|Family|Action|Greats|Thriller|Drama|Sci-Fi\/Horror|Comedy \(films\)|Christmas)$/;

/** Work out { fam, big } for a channel name. */
export function iconParts(name) {
  const n = (name || '').trim();
  let m;
  if ((m = /^BBC (One|Two|Three|Four|News|Parliament|Scotland|Alba)\b/i.exec(n))) return { fam: m[1] === 'News' ? 'news' : 'bbc', big: { One: '1', Two: '2', Three: '3', Four: '4', Parliament: 'Parl' }[cap(m[1])] || cap(m[1]), lbl: 'BBC' };
  if (/^CBBC$/i.test(n)) return { fam: 'kids', big: 'CBBC' };
  if (/^CBeebies$/i.test(n)) return { fam: 'kids', big: 'Cbeebies', small: true };
  if ((m = /^ITV ?(\d)$/i.exec(n))) return { fam: 'itv', big: m[1] };
  if (/^ITV Quiz$/i.test(n)) return { fam: 'itv', big: 'Quiz' };
  if (/^S4C$/i.test(n)) return { fam: 'other', big: 'S4C' };
  if (/^4seven$/i.test(n)) return { fam: 'c4', big: '4', suffix: '7' };
  if (/^STV$/i.test(n)) return { fam: 'itv', big: 'STV' };
  if (/^Channel 4$/i.test(n)) return { fam: 'c4', big: '4' };
  if ((m = /^(E4|More4|Film4)$/i.exec(n))) return { fam: 'c4', big: m[1].replace(/4$/i, ''), suffix: '4' };
  if (/^5$/.test(n)) return { fam: 'five', big: '5' };
  if ((m = /^5 ?(USA|STAR|ACTION|DRAMA)$/i.exec(n))) return { fam: 'five', big: m[1].toUpperCase() };
  if ((m = /^U&\s?(.+)$/i.exec(n))) return { fam: 'u', big: m[1] };
  if ((m = /^Sky Sports\+?\s*(.*)$/i.exec(n))) return { fam: 'skysports', big: /\+$/.test(n) || /^Sky Sports\+$/i.test(n) ? '+' : shorten(m[1] || 'Sports') };
  if (SKY_FILMS.test(n)) return { fam: 'skyfilm', big: shorten(n.replace(/^Sky /, '').replace(' (films)', '')) };
  if (/^Sky Kids$/i.test(n)) return { fam: 'kids', big: 'Kids', lbl: 'SKY' };
  if (/^Sky News$/i.test(n)) return { fam: 'news', big: 'News', lbl: 'SKY' };
  if ((m = /^Sky (.+)$/i.exec(n))) return { fam: 'sky', big: shorten(m[1]) };
  if ((m = /^TNT Sports (\d)$/i.exec(n))) return { fam: 'tnt', big: m[1] };
  if ((m = /^(Nickelodeon|Nicktoons|Nick Jr\.?)$/i.exec(n))) return { fam: 'kids', big: { nickelodeon: 'Nick', nicktoons: 'Toons', 'nick jr.': 'Nick Jr', 'nick jr': 'Nick Jr' }[m[1].toLowerCase()], lbl: m[1].toLowerCase() === 'nicktoons' ? 'NICK' : 'KIDS' };
  if (/^Cartoon Network$/i.test(n)) return { fam: 'kids', big: 'CN' };
  if (/^Boomerang$/i.test(n)) return { fam: 'kids', big: 'Boom' };
  if (/^HGTV$/i.test(n)) return { fam: 'wbd', big: 'HGTV' };
  if (/^GB News$/i.test(n)) return { fam: 'news', big: 'GB' };
  if (/^(Discovery|TLC|Quest|Quest Red|Really|DMAX|Food Network|Animal Planet|ID|Discovery History|Discovery Science|Discovery Turbo)$/i.test(n)) {
    if ((m = /^Discovery (History|Science|Turbo)$/i.exec(n))) return { fam: 'wbd', big: m[1], lbl: 'DISCOVERY' };
    return { fam: 'wbd', big: n === 'Food Network' ? 'Food' : n === 'Animal Planet' ? 'Animal' : n };
  }
  if (/^(MTV|National Geographic|Nat Geo Wild|Crime\+Investigation|Comedy Central)$/i.test(n)) {
    return { fam: 'other', big: { 'National Geographic': 'Nat Geo', 'Nat Geo Wild': 'Wild', 'Crime+Investigation': 'C+I', 'Comedy Central': 'Comedy' }[n] || n, lbl: n === 'Nat Geo Wild' ? 'NAT GEO' : '' };
  }
  // Anything else: initials or a short name
  const words = n.replace(/\b(HD|UHD|\+1)\b/g, '').trim().split(/\s+/);
  return { fam: 'other', big: n.length <= 6 ? n : words.length > 1 ? words.map(w => w[0]).join('').slice(0, 3).toUpperCase() : n.slice(0, 6) };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();
function shorten(s) {
  const map = { 'Main Event': 'Main Event', 'Premier League': 'PL', 'Sci-Fi/Horror': 'Horror', Documentaries: 'Docs' };
  return map[s] || s;
}

/* Your own images in assets/channels/ */
const EXTS = ['svg', 'png', 'webp'];
const cache = new Map();
const MISS_KEY = 'calzos:chan:miss';
const TTL = 12 * 3600e3;
const misses = () => { try { return JSON.parse(localStorage.getItem(MISS_KEY) || '{}'); } catch { return {}; } };
export const channelSlug = (ch) => String(ch.id || '').replace(/^lc-/, '').replace(/[^a-z0-9-]/gi, '').toLowerCase();
export function forgetChannelMisses() { try { localStorage.removeItem(MISS_KEY); } catch { /* ignore */ } cache.clear(); }

function ownImage(slug) {
  if (!slug) return Promise.resolve(null);
  if (!cache.has(slug)) {
    const at = misses()[slug];
    if (at && Date.now() - at < TTL) return Promise.resolve(null);
    cache.set(slug, (async () => {
      for (const ext of EXTS) {
        const url = `assets/channels/${slug}.${ext}`;
        if (await new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = url; })) return url;
      }
      try { const m = misses(); m[slug] = Date.now(); localStorage.setItem(MISS_KEY, JSON.stringify(m)); } catch { /* ignore */ }
      return null;
    })());
  }
  return cache.get(slug);
}

/**
 * Channel icon element. size: 'sm' | 'md' | 'lg'
 */
export function channelIcon(ch, size = 'md') {
  const p = iconParts(ch.name);
  const f = FAM[p.fam] || FAM.other;
  const label = p.lbl ?? f.label;
  const len = String(p.big).length + (p.suffix ? 1 : 0);
  const el = h('span', {
    class: `ci ci-${size} ${len <= 2 ? '' : len <= 7 ? 'len-' + len : 'len-long'} ${label ? (label.length > 6 ? 'label-long' : '') : 'no-label'}`, 'aria-hidden': 'true',
    vars: { '--ci-a': f.a, '--ci-b': f.b }
  },
    label ? h('span', { class: 'ci-label' }, label) : null,
    h('span', { class: 'ci-big' }, p.big, p.suffix ? h('span', { class: 'ci-suffix' }, p.suffix) : null));
  ownImage(channelSlug(ch)).then(u => {
    if (!u) return;
    el.classList.add('has-img');
    el.style.setProperty('--ci-img', `url("${u}")`);
  });
  return el;
}
