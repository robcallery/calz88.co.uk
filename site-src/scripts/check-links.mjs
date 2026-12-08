#!/usr/bin/env node
// Checks every internal link, image and asset in the built site exists.
//   node scripts/check-links.mjs dist
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'dist');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    e.isDirectory() ? walk(p) : p.endsWith('.html') && files.push(p);
  }
})(root);

let bad = 0;
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  const refs = [...html.matchAll(/(?:href|src|data-poster)="([^"]+)"/g)].map((m) => m[1]);
  for (let ref of refs) {
    if (/^(https?:|mailto:|tel:|#|data:)/.test(ref)) continue;
    ref = ref.split('#')[0].split('?')[0];
    if (!ref) continue;
    const abs = ref.startsWith('/') ? path.join(root, ref) : path.join(path.dirname(f), ref);
    const ok = fs.existsSync(abs) && (fs.statSync(abs).isFile() || fs.existsSync(path.join(abs, 'index.html')));
    if (!ok && !ref.startsWith('/api/')) {
      bad++;
      console.log(`✗ ${path.relative(root, f)} → ${ref}`);
    }
  }
}
console.log(`${files.length} pages checked, ${bad} broken reference${bad === 1 ? '' : 's'}.`);
process.exit(bad ? 1 : 0);
