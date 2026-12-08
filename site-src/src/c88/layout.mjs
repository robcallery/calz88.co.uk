// Shell shared by the Calz88 hub and Calz88 Digital.
import { head, skipLink, nav, logo, esc } from '../components.mjs';

export function networkStrip(ctx, current) {
  const items = [
    { key: 'hub', label: 'Calz88', href: ctx.hubLink() },
    { key: 'digital', label: 'Calz88 Digital', href: ctx.digitalLink() },
    { key: 'northframe', label: 'Northframe Aerial', href: ctx.nfLink() },
  ];
  return `<div class="network">
  <div class="wrap">
    <p id="network-label">The Calz88 network</p>
    <ul aria-labelledby="network-label">
      ${items
        .map((i) => `<li><a href="${i.href}" data-net="${i.key}"${i.key === current ? ' aria-current="true"' : ''}>${i.label}</a></li>`)
        .join('')}
    </ul>
  </div>
</div>`;
}

export function shell(ctx, page, { brandKey, logoHtml, homeHref, navItems, footer }) {
  return `<!doctype html>
<html lang="en-GB">
<head>${head({ ctx, page })}
</head>
<body class="brand-${brandKey}${page.bodyClass ? ' ' + page.bodyClass : ''}">
${skipLink()}
${networkStrip(ctx, brandKey)}
<header class="site-header">
  <div class="wrap">
    <a class="brand-link" href="${homeHref}">${logoHtml}</a>
    ${nav({ items: navItems, current: page.nav, label: `${ctx.siteName} menu` })}
  </div>
</header>
<main id="main" tabindex="-1">
${page.body}
</main>
${footer}
</body>
</html>`;
}

export function c88Logo(ctx, variant) {
  if (variant === 'digital') {
    // A dedicated Calz88 Digital logo wins if supplied; otherwise the
    // Calz88 wordmark plus a "Digital" label.
    if (['svg', 'png', 'webp'].some((e) => ctx.hasFile(`brand/calz88-digital-logo.${e}`))) {
      return logo({ ctx, file: 'brand/calz88-digital-logo', text: '', alt: 'Calz88 Digital' });
    }
    return `<span class="logo-lockup">${logo({ ctx, file: 'brand/calz88-logo', text: 'CALZ88', alt: 'Calz88' })}<span class="logo-sub">Digital</span></span>`;
  }
  return logo({ ctx, file: 'brand/calz88-logo', text: 'CALZ88', alt: 'Calz88' });
}

export { esc };
