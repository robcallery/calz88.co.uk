#!/usr/bin/env node
// Generates the CALZ88 wordmark and mark as SVG.
// Letters are built on a 120-unit grid from one stroke weight, rounded
// corners and straight runs. Two cyan "nodes" carry the network idea:
// a node at the end of the C, and a trace linking the two 8s.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src/c88/static/brand');
fs.mkdirSync(OUT, { recursive: true });

const S = 20;              // stroke weight
const T = 10, B = 110;     // centreline top/bottom (outer 0–120)
const R = 30;              // corner radius on centreline
const CYAN = '#22d3ee';

// Each glyph: centreline paths at origin x, plus its advance width.
const glyphs = {
  C: (x) => ({
    d: `M${x + 72} ${T}H${x + 10 + R}A${R} ${R} 0 0 0 ${x + 10} ${T + R}V${B - R}A${R} ${R} 0 0 0 ${x + 10 + R} ${B}H${x + 86}`,
    node: [x + 86, T],
    adv: 112,
  }),
  A: (x) => ({
    d: `M${x + 10} ${B + S / 2}V${T + 38}A38 38 0 0 1 ${x + 86} ${T + 38}V${B + S / 2}M${x + 10} 74H${x + 86}`,
    adv: 112,
  }),
  L: (x) => ({ d: `M${x + 10} ${T - S / 2}V${B}H${x + 78}`, adv: 104 }),
  Z: (x) => ({ d: `M${x + 6} ${T}H${x + 86}L${x + 10} ${B}H${x + 90}`, adv: 112 }),
  8: (x) => ({
    d: `M${x + 30} ${T}H${x + 66}A20 20 0 0 1 ${x + 86} ${T + 20}V${40}A20 20 0 0 1 ${x + 66} 60H${x + 30}A20 20 0 0 1 ${x + 10} 40V${T + 20}A20 20 0 0 1 ${x + 30} ${T}Z` +
       `M${x + 32} 60H${x + 64}A25 25 0 0 1 ${x + 89} 85A25 25 0 0 1 ${x + 64} ${B}H${x + 32}A25 25 0 0 1 ${x + 7} 85A25 25 0 0 1 ${x + 32} 60Z`,
    adv: 112,
  }),
};

function wordmark(ink, accent = CYAN, { title = 'Calz88' } = {}) {
  let x = 0;
  let paths = '';
  let accents = '';
  const eights = [];
  for (const ch of 'CALZ88') {
    const g = glyphs[ch](x);
    paths += `<path d="${g.d}"/>`;
    if (g.node) accents += `<circle cx="${g.node[0]}" cy="${g.node[1]}" r="${S * 0.62}" fill="${accent}"/>`;
    if (ch === '8') eights.push(x);
    x += g.adv;
  }
  // trace between the 8s, on their shared waist
  const [a, b] = eights;
  accents += `<path d="M${a + 86} 60H${b + 10}" stroke="${accent}" stroke-width="${S * 0.55}"/>`;
  const w = x - 112 + 99;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 ${w + 24} 144" width="${w + 24}" height="144" role="img" aria-labelledby="t">
<title id="t">${title}</title>
<g fill="none" stroke="${ink}" stroke-width="${S}" stroke-linejoin="round" stroke-linecap="butt">${paths}</g>
<g fill="none" stroke-linecap="round">${accents}</g>
</svg>
`;
}

function mark(ink, bg) {
  // Square mark: the C with its node, for favicons and avatars.
  const g = glyphs.C(0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 -22 140 164" width="140" height="164" role="img" aria-labelledby="t">
<title id="t">Calz88</title>
${bg ? `<rect x="-22" y="-22" width="140" height="164" rx="28" fill="${bg}"/>` : ''}
<path d="${g.d}" fill="none" stroke="${ink}" stroke-width="${S}" stroke-linejoin="round"/>
<circle cx="${g.node[0]}" cy="${g.node[1]}" r="${S * 0.62}" fill="${CYAN}"/>
</svg>
`;
}

const files = {
  'calz88-logo.svg': wordmark('#e6f1f7'),            // for dark backgrounds (used on the site)
  'calz88-logo-dark.svg': wordmark('#0a1628', '#0b9fb8'), // for light backgrounds, print, documents
  'calz88-logo-mono-white.svg': wordmark('#ffffff', '#ffffff'),
  'calz88-logo-mono-black.svg': wordmark('#000000', '#000000'),
  'calz88-mark.svg': mark('#e6f1f7', '#0a1628'),       // favicon / social avatar
};
for (const [name, svg] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), svg);
console.log('Logo files written:', Object.keys(files).join(', '));
