#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  Calz88 network — static site builder (zero dependencies)
//
//  node build.mjs                    → dist/  (calz88.co.uk: hub + /digital/ + /northframe/)
//  node build.mjs --target=northframe → dist-northframe/  (Northframe on its own domain)
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import config from './site.config.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const DATA = path.join(ROOT, 'data');
const target = (process.argv.find((a) => a.startsWith('--target=')) || '--target=all').split('=')[1];
const OUT = path.join(ROOT, target === 'northframe' ? 'dist-northframe' : 'dist');

/* ── small fs helpers ─────────────────────────────── */
const read = (p) => fs.readFileSync(p, 'utf8');
const readJSON = (p) => JSON.parse(read(p));
const write = (p, s) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
};
const copyDir = (from, to) => {
  if (!fs.existsSync(from)) return;
  fs.cpSync(from, to, { recursive: true, filter: (f) => !path.basename(f).startsWith('.') });
};
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

/* ── fonts: only declared if the woff2 files exist (see scripts/fetch-fonts.mjs) ── */
const FONT_DIR = path.join(SRC, 'fonts');
const fontFaces = {
  c88: [
    { family: 'Unbounded', file: 'unbounded-latin-wght-normal.woff2', weight: '200 900' },
    { family: 'Instrument Sans', file: 'instrument-sans-latin-wght-normal.woff2', weight: '400 700' },
  ],
  northframe: [
    { family: 'Barlow Condensed', file: 'barlow-condensed-latin-500-normal.woff2', weight: '500' },
    { family: 'Barlow Condensed', file: 'barlow-condensed-latin-700-normal.woff2', weight: '700' },
    { family: 'Source Serif 4', file: 'source-serif-4-latin-wght-normal.woff2', weight: '200 900' },
    { family: 'Source Serif 4', file: 'source-serif-4-latin-wght-italic.woff2', weight: '200 900', style: 'italic' },
  ],
};
function fontCSS(sets, assetsOut) {
  return sets.flatMap((s) => fontFaces[s])
    .filter((f) => fs.existsSync(path.join(FONT_DIR, f.file)))
    .map((f) => {
      fs.mkdirSync(path.join(assetsOut, 'fonts'), { recursive: true });
      fs.copyFileSync(path.join(FONT_DIR, f.file), path.join(assetsOut, 'fonts', f.file));
      return `@font-face{font-family:"${f.family}";src:url("fonts/${f.file}") format("woff2");font-weight:${f.weight};font-style:${f.style || 'normal'};font-display:swap}`;
    })
    .join('\n');
}

/* ── brand definitions ────────────────────────────── */
const hubOrigin = config.hub.origin;
const nfStandalone = target === 'northframe';
const nfBase = nfStandalone ? '/' : config.northframe.basePath;
const nfOrigin = nfStandalone ? config.northframe.standaloneOrigin : hubOrigin;

// Cross-brand links: absolute when Northframe is on its own domain.
const hubLink = (p = '') => (nfStandalone ? `${hubOrigin}/${p}` : `/${p}`);
const digitalLink = (p = '') => (nfStandalone ? `${hubOrigin}${config.digital.path}${p}` : `${config.digital.path}${p}`);
const nfLink = (p = '') => `${nfBase}${p}`;

const brands = {
  hub: {
    siteName: 'Calz88',
    themeColor: '#07101d',
    base: '/',
    staticRoot: '/',
    staticSrc: path.join(SRC, 'c88', 'static'),
    origin: hubOrigin,
    css: ['shared/base.css', 'c88/c88.css', 'hub/hub.css'],
    fonts: ['c88', 'northframe'], // the Northframe door on the hub uses Northframe's type
    pages: 'hub/pages.mjs',
  },
  digital: {
    siteName: 'Calz88 Digital',
    themeColor: '#07101d',
    base: config.digital.path,
    staticRoot: '/',
    staticSrc: path.join(SRC, 'c88', 'static'),
    origin: hubOrigin,
    css: ['shared/base.css', 'c88/c88.css', 'digital/digital.css'],
    fonts: ['c88', 'northframe'], // cross-promotion strip uses Northframe's type
    pages: 'digital/pages.mjs',
  },
  northframe: {
    siteName: 'Northframe Aerial',
    themeColor: '#14202e',
    base: nfBase,
    staticRoot: nfBase,
    staticSrc: path.join(SRC, 'northframe', 'static'),
    origin: nfOrigin,
    css: ['shared/base.css', 'northframe/northframe.css'],
    fonts: ['northframe'],
    pages: 'northframe/pages.mjs',
  },
};

const build = nfStandalone ? ['northframe'] : ['hub', 'digital', 'northframe'];

/* ── data ─────────────────────────────────────────── */
const data = {
  hubProjects: readJSON(path.join(DATA, 'hub-projects.json')),
  digitalPortfolio: readJSON(path.join(DATA, 'digital-portfolio.json')),
  northframeGallery: readJSON(path.join(DATA, 'northframe-gallery.json')),
};

/* ── per-brand asset pipeline ─────────────────────── */
const assetCache = {};
function prepareAssets(key) {
  const b = brands[key];
  const staticOut = path.join(OUT, b.staticRoot);
  const assetsOut = path.join(staticOut, 'assets');
  const cacheKey = `${b.staticRoot}|${b.css.join()}`;
  if (assetCache[cacheKey]) return assetCache[cacheKey];

  copyDir(b.staticSrc, staticOut);
  const map = assetCache[b.staticRoot]?.map ? { ...assetCache[b.staticRoot].map } : {};

  const css = [fontCSS(b.fonts, assetsOut), ...b.css.map((f) => read(path.join(SRC, f)))].join('\n');
  const cssName = `${key}.${hash(css)}.css`;
  write(path.join(assetsOut, cssName), css);
  map[`${key}.css`] = cssName;

  const js = read(path.join(SRC, 'shared', 'site.js'));
  const jsName = `site.${hash(js)}.js`;
  write(path.join(assetsOut, jsName), js);
  map['site.js'] = jsName;

  const result = { map, staticOut };
  assetCache[cacheKey] = result;
  assetCache[b.staticRoot] = result;
  return result;
}

/* image helpers: dimensions from SVG viewBox or media/manifest.json written by the optimiser */
function makeImageHelpers(staticOut) {
  let manifest = {};
  const mPath = path.join(staticOut, 'media', 'manifest.json');
  if (fs.existsSync(mPath)) manifest = readJSON(mPath);
  return {
    imageDims(src) {
      if (manifest[src]) return { width: manifest[src].width, height: manifest[src].height };
      const file = path.join(staticOut, src);
      if (src.endsWith('.svg') && fs.existsSync(file)) {
        const m = read(file).match(/viewBox="0 0 (\d+) (\d+)"/);
        if (m) return { width: +m[1], height: +m[2] };
      }
      return null;
    },
    imageVariants(src) {
      if (manifest[src]?.variants) return manifest[src].variants;
      return [];
    },
  };
}

/* ── render pages ─────────────────────────────────── */
const sitemap = [];

for (const key of build) {
  const b = brands[key];
  const { map, staticOut } = prepareAssets(key);
  const imgs = makeImageHelpers(staticOut);

  const ctx = {
    key,
    config,
    data,
    siteName: b.siteName,
    themeColor: b.themeColor,
    favicon: key === 'northframe' ? `${b.staticRoot}brand/northframe-icon.svg` : '/brand/calz88-mark.svg',
    base: b.base,
    origin: b.origin,
    cssBundle: `${key}.css`,
    standalone: nfStandalone,
    link: (p = '') => `${b.base}${p}`,
    url: (p) => (/^(https?:)?\/\//.test(p) || p.startsWith('/') ? p : `${b.staticRoot}${p}`),
    asset: (name) => `${b.staticRoot}assets/${map[name] || name}`,
    absolute: (p = '') => `${b.origin}${b.base}${p.replace(/index\.html$/, '')}`,
    hasFile: (p) => fs.existsSync(path.join(b.staticSrc, p)),
    hubLink,
    digitalLink,
    nfLink,
    ...imgs,
  };

  const mod = await import(pathToFileURL(path.join(SRC, b.pages)).href);
  const pages = mod.default(ctx);
  const layout = mod.layout;

  for (const page of pages) {
    const html = layout(ctx, page);
    const rel = page.path.endsWith('.html') ? page.path : `${page.path}index.html`;
    write(path.join(OUT, b.base, rel), html);
    if (!page.noindex) sitemap.push(ctx.absolute(page.path));
  }
  console.log(`  ✓ ${b.siteName}: ${pages.length} pages at ${b.base}`);
}

/* ── sitemap, robots, Cloudflare _headers / _redirects ── */
const siteOrigin = nfStandalone ? nfOrigin : hubOrigin;
write(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
    .map((u) => `  <url><loc>${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
write(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`);

const csp = [
  "default-src 'self'",
  "img-src 'self' data: https://i.ytimg.com https://i.vimeocdn.com",
  "style-src 'self'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  'frame-src https://www.youtube-nocookie.com https://player.vimeo.com',
  'media-src \'self\'',
  "form-action 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

write(
  path.join(OUT, '_headers'),
  `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
  X-Frame-Options: DENY

/assets/*
  Cache-Control: public, max-age=31536000, immutable
${nfStandalone ? '' : `
${config.northframe.basePath}assets/*
  Cache-Control: public, max-age=31536000, immutable
`}
/*.webp
  Cache-Control: public, max-age=2592000
/*.jpg
  Cache-Control: public, max-age=2592000
/*.svg
  Cache-Control: public, max-age=2592000
/*.mp4
  Cache-Control: public, max-age=2592000
`,
);

write(
  path.join(OUT, '_redirects'),
  nfStandalone
    ? `# Northframe standalone build\n/northframe/* /:splat 301\n`
    : `# Friendly short links\n/aerial ${config.northframe.basePath} 301\n/drone ${config.northframe.basePath} 301\n/web ${config.digital.path} 301\n`,
);

console.log(`\nBuilt ${target === 'northframe' ? 'Northframe standalone' : 'calz88.co.uk'} → ${path.relative(ROOT, OUT)}/`);
