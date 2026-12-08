#!/usr/bin/env node
// Makes web-sized versions of your photos and records their dimensions,
// so pages load quickly and don't jump while images arrive.
//
//   1. Put original JPG/PNG files in:
//        src/northframe/static/media/work/   (Northframe photos)
//        src/c88/static/media/work/          (Calz88 / Calz88 Digital screenshots)
//   2. npm install --no-save sharp     (once per machine)
//   3. npm run images
//
// For each photo.jpg it writes photo-800.webp, photo-1600.webp, photo-2400.webp
// beside it, and media/manifest.json, which the build reads automatically.
// Originals larger than 2400px are left untouched; the page serves the WebP sizes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('This script needs sharp. Run:  npm install --no-save sharp');
  process.exit(1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATIC_ROOTS = ['src/northframe/static', 'src/c88/static'].map((p) => path.join(ROOT, p));
const WIDTHS = [800, 1600, 2400];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

for (const staticRoot of STATIC_ROOTS) {
  const mediaDir = path.join(staticRoot, 'media');
  const manifestPath = path.join(mediaDir, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const sources = walk(path.join(mediaDir, 'work')).filter((f) => /\.(jpe?g|png)$/i.test(f));

  for (const file of sources) {
    const rel = path.relative(staticRoot, file).split(path.sep).join('/');
    const img = sharp(file, { failOn: 'none' }).rotate();
    const meta = await img.metadata();
    const width = meta.orientation >= 5 ? meta.height : meta.width;
    const height = meta.orientation >= 5 ? meta.width : meta.height;
    const variants = [];
    for (const w of WIDTHS.filter((w) => w < width).concat(width < WIDTHS.at(-1) ? [width] : [])) {
      const out = file.replace(/\.(jpe?g|png)$/i, `-${w}.webp`);
      if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(file).mtimeMs) {
        await sharp(file).rotate().resize({ width: w }).webp({ quality: 80 }).toFile(out);
      }
      variants.push({ file: path.relative(staticRoot, out).split(path.sep).join('/'), w });
    }
    manifest[rel] = { width, height, variants };
    console.log(`  ✓ ${rel} (${width}×${height}) → ${variants.map((v) => v.w).join(', ')}`);
  }

  // Drop entries whose source file has gone
  for (const key of Object.keys(manifest)) {
    if (!fs.existsSync(path.join(staticRoot, key))) delete manifest[key];
  }
  if (sources.length || Object.keys(manifest).length) {
    fs.mkdirSync(mediaDir, { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
}
console.log('Done. Reference originals (e.g. media/work/photo.jpg) in the data files; the build adds the WebP sizes.');
