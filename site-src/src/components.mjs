// Reusable HTML components shared by all three brands.
// Each brand passes its own context (ctx) so links and assets resolve
// correctly whether Northframe is built under /northframe/ or at a domain root.

export const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Join template fragments, dropping false/null/undefined. */
export const join = (arr, sep = '') => arr.filter((x) => x !== false && x != null).join(sep);

/** <head> metadata block — every page gets its own title, description, canonical and OG tags. */
export function head({ ctx, page }) {
  const canonical = ctx.absolute(page.path);
  const title = page.title;
  const ogImage = page.ogImage ? ctx.absolute(page.ogImage) : null;
  return `
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="${ctx.themeColor}">
${ctx.favicon ? `<link rel="icon" href="${ctx.favicon}" type="image/svg+xml">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(ctx.siteName)}">
<meta property="og:title" content="${esc(page.ogTitle || title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:locale" content="en_GB">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ''}
<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">
${page.noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="stylesheet" href="${ctx.asset(ctx.cssBundle)}">
<script src="${ctx.asset('site.js')}" defer></script>
${page.jsonld ? `<script type="application/ld+json">${JSON.stringify(page.jsonld)}</script>` : ''}`;
}

export const skipLink = () => `<a class="skip-link" href="#main">Skip to content</a>`;

/**
 * Logo slot. If the brand's logo file has been supplied (detected at build time)
 * an <img> is used; otherwise a plain text wordmark stands in.
 * The text fallback is deliberately unstyled as a "mark" — it is NOT a replacement logo.
 */
export function logo({ ctx, file, text, alt, className = '' }) {
  // `file` is a path without extension; .svg, .png and .webp are tried in that order.
  const found = ['svg', 'png', 'webp'].map((ext) => `${file}.${ext}`).find((f) => ctx.hasFile(f));
  if (found) {
    return `<img class="logo-img ${className}" src="${ctx.url(found)}" alt="${esc(alt)}">`;
  }
  return `<span class="logo-text ${className}" data-logo-placeholder="${esc(file)}.svg">${text}</span>`;
}

/** Primary navigation with mobile toggle. items: [{label, href, key}] */
export function nav({ items, current, label = 'Main', id = 'site-nav' }) {
  return `
<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="${id}">
  <span class="nav-toggle-bars" aria-hidden="true"></span><span class="nav-toggle-label">Menu</span>
</button>
<nav class="site-nav" id="${id}" aria-label="${esc(label)}">
  <ul>
    ${items
      .map(
        (i) =>
          `<li><a href="${esc(i.href)}"${i.key === current ? ' aria-current="page"' : ''}${
            i.cta ? ' class="nav-cta"' : i.className ? ` class="${i.className}"` : ''
          }>${esc(i.label)}</a></li>`,
      )
      .join('\n    ')}
  </ul>
</nav>`;
}

/**
 * Responsive image. If the optimiser has produced width variants
 * (name-800.webp, name-1600.webp …) they are used automatically.
 */
export function picture({ ctx, src, alt, width, height, sizes = '100vw', className = '', loading = 'lazy', fetchpriority }) {
  const variants = ctx.imageVariants(src);
  const dims = ctx.imageDims(src) || { width, height };
  // With WebP sizes available, the fallback <img> is the largest WebP too, so the original JPG/PNG is never sent
  const fallback = variants.length ? variants.reduce((a, b) => (b.w > a.w ? b : a)).file : src;
  const attrs = join([
    `src="${esc(ctx.url(fallback))}"`,
    `alt="${esc(alt)}"`,
    dims.width && `width="${dims.width}"`,
    dims.height && `height="${dims.height}"`,
    `loading="${loading}"`,
    `decoding="async"`,
    fetchpriority && `fetchpriority="${fetchpriority}"`,
    className && `class="${className}"`,
  ], ' ');
  if (!variants.length) return `<img ${attrs}>`;
  const srcset = variants.map((v) => `${ctx.url(v.file)} ${v.w}w`).join(', ');
  return `<picture><source type="image/webp" srcset="${srcset}" sizes="${sizes}"><img ${attrs}></picture>`;
}

/** Placeholder notice overlaid on any image that is not yet real work. */
export const placeholderBadge = (text = 'Placeholder image — replace') =>
  `<span class="ph-badge">${esc(text)}</span>`;

/* ── Email enquiries ───────────────────────────────── */

/** mailto: link with a pre-filled subject and an optional prompt in the body. */
export function mailto(email, { subject = '', body = '' } = {}) {
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`].filter(Boolean).join('&');
  return `mailto:${email}${q ? '?' + q : ''}`;
}

/**
 * Email button plus the address written out, for visitors whose device has
 * no email app set up (they can copy it instead).
 */
export function emailCTA({ email, subject, body, label, btnClass = 'btn btn-primary', noteClass = 'email-alt' }) {
  return `<div class="email-cta">
  <a class="${btnClass}" href="${esc(mailto(email, { subject, body }))}">${esc(label)}</a>
  <p class="${noteClass}">Opens your email app. Or write to <a href="${esc(mailto(email, { subject }))}">${esc(email)}</a></p>
</div>`;
}
