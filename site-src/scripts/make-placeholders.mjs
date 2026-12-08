#!/usr/bin/env node
// Generates the clearly-labelled SVG placeholder images used until real
// photography and screenshots are supplied. Safe to re-run; it only writes
// files whose names start with "placeholder-".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NF = path.join(ROOT, 'src/northframe/static/media/placeholders');
const C88 = path.join(ROOT, 'src/c88/static/media/placeholders');
fs.mkdirSync(NF, { recursive: true });
fs.mkdirSync(C88, { recursive: true });

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const pick = (r, a) => a[Math.floor(r() * a.length)];

// Large faint watermark in the centre: survives any crop. The visible
// yellow "Placeholder" badge is added by the page templates.
function label(w, h, text) {
  const size = Math.round(w / 9);
  return `<text x="${w / 2}" y="${h / 2 + size / 3}" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Arial,sans-serif" font-weight="800" font-size="${size}" fill="#fff" fill-opacity=".14" letter-spacing="${size / 12}">PLACEHOLDER</text>`;
}
function labelOld(w, h, text) {
  const fs = Math.round(Math.max(18, w / 55));
  const pad = Math.round(fs * 0.8);
  const bw = Math.round(text.length * fs * 0.56 + pad * 2);
  const bh = Math.round(fs * 2.1);
  return `<g font-family="system-ui,-apple-system,Segoe UI,Arial,sans-serif" font-weight="700">
  <rect x="${w - bw - pad}" y="${pad}" width="${bw}" height="${bh}" rx="4" fill="#ffd84a"/>
  <text x="${w - bw / 2 - pad}" y="${pad + bh * 0.66}" font-size="${fs}" text-anchor="middle" fill="#111">${text}</text>
</g>`;
}

/* ── Northframe: abstract top-down "aerial" scenes in navy / slate / amber ── */
const fields = ['#55624f', '#6a7356', '#7d7a55', '#8f8459', '#4d5b4c', '#a08d5b', '#6f6a4f'];
function patchwork(r, w, h) {
  let out = '';
  const cols = 6 + Math.floor(r() * 4), rows = 4 + Math.floor(r() * 3);
  const cw = w / cols, rh = h / rows;
  const jit = () => (r() - 0.5) * cw * 0.5;
  const pts = [];
  for (let y = 0; y <= rows; y++) { pts[y] = []; for (let x = 0; x <= cols; x++) pts[y][x] = [x * cw + (x && x < cols ? jit() : 0), y * rh + (y && y < rows ? jit() : 0)]; }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const p = [pts[y][x], pts[y][x + 1], pts[y + 1][x + 1], pts[y + 1][x]].map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ');
    const fill = pick(r, fields);
    out += `<polygon points="${p}" fill="${fill}" stroke="#3b4436" stroke-width="${(w / 400).toFixed(1)}"/>`;
    if (r() > 0.55) { // crop lines
      const c = pts[y][x];
      for (let i = 1; i < 6; i++) out += `<line x1="${c[0]}" y1="${c[1] + i * rh / 6}" x2="${c[0] + cw}" y2="${c[1] + i * rh / 6 + jit() * .2}" stroke="#000" stroke-opacity=".08" stroke-width="${w / 600}"/>`;
    }
  }
  return out;
}
function road(r, w, h, color = '#c9c2b0') {
  const y0 = h * (0.2 + r() * 0.6);
  return `<path d="M-20 ${y0} C ${w * .3} ${y0 + (r() - .5) * h * .5}, ${w * .6} ${y0 + (r() - .5) * h * .5}, ${w + 20} ${h * (0.2 + r() * 0.6)}" fill="none" stroke="${color}" stroke-width="${w / 120}"/>`;
}
function trees(r, w, h, n = 60) {
  let o = '';
  for (let i = 0; i < n; i++) o += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(w / 120 + r() * w / 90).toFixed(1)}" fill="${pick(r, ['#2f3d2e', '#36452f', '#3e4a32'])}"/>`;
  return o;
}
function warmLight(w, h, id) {
  return `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3a23b" stop-opacity=".38"/><stop offset=".55" stop-color="#e3a23b" stop-opacity="0"/><stop offset="1" stop-color="#0d1620" stop-opacity=".55"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g${id})"/>`;
}

const scenes = {
  fields(r, w, h) { return patchwork(r, w, h) + road(r, w, h) + trees(r, w, h, 40); },
  coast(r, w, h) {
    const x = w * (0.45 + r() * 0.2);
    let wave = '';
    for (let i = 1; i < 6; i++) wave += `<path d="M ${x + i * w / 40} -10 C ${x + i * w / 40 + w * .08} ${h * .3}, ${x + i * w / 40 - w * .06} ${h * .7}, ${x + i * w / 40 + w * .04} ${h + 10}" fill="none" stroke="#fff" stroke-opacity="${.25 - i * .035}" stroke-width="${w / 300}"/>`;
    return `<rect width="${w}" height="${h}" fill="#2d4a5c"/><rect width="${w}" height="${h}" fill="#1f3a4d" opacity=".5"/>` +
      `<clipPath id="land"><path d="M0 0 H ${x} C ${x + w * .08} ${h * .3}, ${x - w * .06} ${h * .7}, ${x + w * .04} ${h} H 0 Z"/></clipPath>` +
      `<g clip-path="url(#land)">${patchwork(r, w, h)}${trees(r, w, h, 30)}</g>` +
      `<path d="M ${x} 0 C ${x + w * .08} ${h * .3}, ${x - w * .06} ${h * .7}, ${x + w * .04} ${h}" fill="none" stroke="#d8c9a3" stroke-width="${w / 70}"/>` + wave;
  },
  moor(r, w, h) {
    let o = `<rect width="${w}" height="${h}" fill="#5d5a4c"/>`;
    const cx = w * r(), cy = h * r();
    for (let i = 30; i > 0; i--) o += `<ellipse cx="${cx}" cy="${cy}" rx="${i * w / 26}" ry="${i * h / 30}" fill="${i % 2 ? '#6b6352' : '#5e5a49'}" stroke="#4a473b" stroke-opacity=".5" stroke-width="${w / 900}"/>`;
    for (let i = 0; i < 90; i++) o += `<circle cx="${r() * w}" cy="${r() * h}" r="${w / 200 + r() * w / 160}" fill="#6e4f5e" opacity=".55"/>`;
    return o + road(r, w, h, '#a49c86');
  },
  town(r, w, h) {
    let o = `<rect width="${w}" height="${h}" fill="#7b7f7f"/>`;
    const s = w / 22;
    for (let y = 0; y < h; y += s * 1.35) for (let x = 0; x < w; x += s * 1.35) {
      if (r() < 0.15) { o += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#5c6b4f"/>`; continue; }
      const c = pick(r, ['#8a4b3c', '#7a5446', '#596570', '#9a6a4f', '#6f7a83']);
      o += `<rect x="${x}" y="${y}" width="${s}" height="${s * (0.6 + r() * .4)}" fill="${c}"/><line x1="${x}" y1="${y + s * .3}" x2="${x + s}" y2="${y + s * .3}" stroke="#000" stroke-opacity=".2" stroke-width="${s / 18}"/>`;
    }
    return o;
  },
  venue(r, w, h) {
    const bx = w * .3, by = h * .25, bw = w * .4, bh = h * .4;
    return patchwork(r, w, h) +
      `<rect x="${bx - w * .06}" y="${by - h * .08}" width="${bw + w * .12}" height="${bh + h * .2}" fill="#b9b19c"/>` +
      `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#5f6b73"/><rect x="${bx + bw * .3}" y="${by + bh * .25}" width="${bw * .4}" height="${bh * .5}" fill="#8f9a6d"/>` +
      `<rect x="${bx + bw * .05}" y="${by + bh + h * .03}" width="${bw * .9}" height="${h * .06}" fill="#e3a23b" opacity=".75"/>` + trees(r, w, h, 25);
  },
  river(r, w, h) {
    const y0 = h * (0.3 + r() * 0.4);
    return patchwork(r, w, h) + trees(r, w, h, 70) +
      `<path d="M -20 ${y0} C ${w * .25} ${y0 - h * .35}, ${w * .5} ${y0 + h * .35}, ${w * .75} ${y0 - h * .1} S ${w + 20} ${y0 + h * .2}, ${w + 20} ${y0 + h * .2}" fill="none" stroke="#3b5868" stroke-width="${w / 35}" stroke-linecap="round"/>` +
      `<path d="M -20 ${y0} C ${w * .25} ${y0 - h * .35}, ${w * .5} ${y0 + h * .35}, ${w * .75} ${y0 - h * .1} S ${w + 20} ${y0 + h * .2}, ${w + 20} ${y0 + h * .2}" fill="none" stroke="#e3a23b" stroke-opacity=".35" stroke-width="${w / 140}"/>`;
  },
  estate(r, w, h) {
    let o = patchwork(r, w, h);
    for (let i = 0; i < 4; i++) {
      const x = w * (.1 + i * .22), y = h * (.25 + r() * .2);
      o += `<rect x="${x}" y="${y}" width="${w * .16}" height="${h * .3}" fill="#6f7a83" stroke="#4f5d6b" stroke-width="${w / 300}"/>` +
        `<rect x="${x}" y="${y + h * .32}" width="${w * .16}" height="${h * .1}" fill="#3e4a52"/>`;
    }
    return o + road(r, w, h, '#2f363c');
  },
};

const nfImages = [
  ['hero', 'fields', 2400, 1350, 11],
  ['fields', 'fields', 1600, 1067, 21],
  ['coast', 'coast', 1600, 1067, 32],
  ['moor', 'moor', 1600, 1067, 43],
  ['town', 'town', 1600, 1067, 54],
  ['venue', 'venue', 1600, 1067, 65],
  ['river', 'river', 1600, 1067, 76],
  ['estate', 'estate', 1600, 1067, 87],
  ['venue-2', 'venue', 1600, 1067, 98],
  ['coast-2', 'coast', 1600, 2000, 109],
  ['video-poster', 'river', 1600, 900, 120],
  ['portrait', 'moor', 1200, 1500, 131],
];

for (const [name, scene, w, h, seed] of nfImages) {
  const r = rng(seed);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Placeholder aerial image">
<rect width="${w}" height="${h}" fill="#4f5d6b"/>
${scenes[scene](r, w, h)}
${warmLight(w, h, seed)}
${label(w, h, 'PLACEHOLDER — replace with your aerial photo')}
</svg>`;
  fs.writeFileSync(path.join(NF, `placeholder-${name}.svg`), svg);
}

/* ── Calz88 Digital: project screen placeholders ── */
function screen(seed, title, w = 1600, h = 1000) {
  const r = rng(seed);
  let blocks = '';
  const m = w * .06, top = h * .16;
  blocks += `<rect x="${m}" y="${top}" width="${w * .5}" height="${h * .07}" rx="6" fill="#e6f1f7" opacity=".9"/>`;
  blocks += `<rect x="${m}" y="${top + h * .11}" width="${w * .38}" height="${h * .025}" rx="4" fill="#8fa3b8"/>`;
  blocks += `<rect x="${m}" y="${top + h * .16}" width="${w * .32}" height="${h * .025}" rx="4" fill="#8fa3b8"/>`;
  blocks += `<rect x="${m}" y="${top + h * .23}" width="${w * .14}" height="${h * .06}" rx="6" fill="#22d3ee"/>`;
  const cols = 3, cw = (w - m * 2 - 40) / cols;
  for (let i = 0; i < cols; i++) {
    const x = m + i * (cw + 20), y = top + h * .38;
    blocks += `<rect x="${x}" y="${y}" width="${cw}" height="${h * .3}" rx="8" fill="#11223a" stroke="#22d3ee" stroke-opacity="${.15 + r() * .4}"/>`;
    blocks += `<rect x="${x + 20}" y="${y + h * .2}" width="${cw * (.4 + r() * .4)}" height="${h * .022}" rx="4" fill="#5eead4" opacity=".6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Placeholder screenshot">
<rect width="${w}" height="${h}" fill="#0a1628"/>
<rect width="${w}" height="${h * .07}" fill="#11223a"/>
<circle cx="${w * .025}" cy="${h * .035}" r="${h * .011}" fill="#8fa3b8"/><circle cx="${w * .045}" cy="${h * .035}" r="${h * .011}" fill="#8fa3b8"/><circle cx="${w * .065}" cy="${h * .035}" r="${h * .011}" fill="#8fa3b8"/>
<rect x="${w * .1}" y="${h * .018}" width="${w * .45}" height="${h * .034}" rx="${h * .017}" fill="#07101d"/>
${blocks}
<text x="${w - m}" y="${h - m * .7}" text-anchor="end" font-family="system-ui,sans-serif" font-size="${w / 40}" font-weight="700" fill="#22d3ee" opacity=".55">${title}</text>
${label(w, h, 'PLACEHOLDER — replace with a screenshot')}
</svg>`;
}
const c88Images = [
  ['travel-guides', 'Travel guides', 201],
  ['beer-passport', 'Beer Passport', 202],
  ['interactive', 'Interactive features', 203],
  ['calz88-site', 'calz88.co.uk', 204],
];
for (const [name, title, seed] of c88Images) fs.writeFileSync(path.join(C88, `placeholder-${name}.svg`), screen(seed, title));

console.log(`Placeholders written: ${nfImages.length} Northframe, ${c88Images.length} Calz88.`);
