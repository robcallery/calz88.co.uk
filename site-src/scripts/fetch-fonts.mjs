#!/usr/bin/env node
// Downloads the site's fonts once so they can be served from your own domain
// (no Google Fonts requests, nothing for the privacy notice to declare).
// Run:  npm run fonts   — then commit the files in src/fonts/.
// All four families are open-source (SIL Open Font License) via Fontsource.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src', 'fonts');
const pkgs = {
  '@fontsource-variable/unbounded': ['unbounded-latin-wght-normal.woff2'],
  '@fontsource-variable/instrument-sans': ['instrument-sans-latin-wght-normal.woff2'],
  '@fontsource/barlow-condensed': ['barlow-condensed-latin-500-normal.woff2', 'barlow-condensed-latin-700-normal.woff2'],
  '@fontsource-variable/source-serif-4': ['source-serif-4-latin-wght-normal.woff2', 'source-serif-4-latin-wght-italic.woff2'],
};

const tmp = fs.mkdtempSync(path.join(ROOT, '.fonts-'));
try {
  execSync(`npm install --no-save --no-package-lock --prefix "${tmp}" ${Object.keys(pkgs).join(' ')}`, { stdio: 'inherit' });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [pkg, files] of Object.entries(pkgs)) {
    for (const f of files) {
      const src = path.join(tmp, 'node_modules', pkg, 'files', f);
      if (!fs.existsSync(src)) { console.warn(`  ! ${f} not found in ${pkg}`); continue; }
      fs.copyFileSync(src, path.join(OUT, f));
      console.log(`  ✓ ${f}`);
    }
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log('Fonts saved to src/fonts/. Rebuild to include them.');
