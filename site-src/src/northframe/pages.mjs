// Northframe Aerial — self-contained brand.
// Built at /northframe/ inside calz88.co.uk, or at the root of its own domain
// with `npm run build:northframe`. Every link uses ctx.link()/ctx.url(), so
// nothing here needs changing when it moves.
import { head, skipLink, nav, logo, esc, picture, placeholderBadge, emailCTA } from '../components.mjs';

const navItems = (ctx) => [
  { key: 'photography', label: 'Photography', href: ctx.link('aerial-photography/') },
  { key: 'videography', label: 'Videography', href: ctx.link('aerial-videography/') },
  { key: 'property', label: 'Commercial & Property', href: ctx.link('commercial-property/') },
  { key: 'hospitality', label: 'Hospitality & Tourism', href: ctx.link('hospitality-tourism/') },
  { key: 'portfolio', label: 'Portfolio', href: ctx.link('portfolio/') },
  { key: 'about', label: 'About', href: ctx.link('about/') },
  { key: 'quote', label: 'Request a quote', href: ctx.link('quote/'), cta: true },
];

const nfLogo = (ctx, variant = 'horizontal') =>
  logo({
    ctx,
    file: `brand/northframe-${variant}`,
    text: variant === 'stacked' ? 'NORTHFRAME<br><span>AERIAL</span>' : 'NORTHFRAME <span>AERIAL</span>',
    alt: 'Northframe Aerial',
    className: `nf-logo-${variant}`,
  });

const credsBar = (ctx, cls = '') =>
  `<p class="creds ${cls}"><span class="visually-hidden">Northframe Aerial is: </span>${ctx.config.northframe.credentials
    .map((c) => `<span>${esc(c)}</span>`)
    .join('')}</p>`;

function networkStrip(ctx) {
  if (ctx.standalone) return '';
  return `<div class="nf-network">
  <div class="wrap">
    <p>Northframe Aerial is part of the <a href="${ctx.hubLink()}">Calz88</a> network, alongside <a href="${ctx.digitalLink()}">Calz88 Digital</a>.</p>
  </div>
</div>`;
}

function footer(ctx) {
  const nf = ctx.config.northframe;
  const year = new Date().getFullYear();
  return `<footer class="nf-footer">
  <div class="wrap nf-footer-grid">
    <div class="nf-foot-brand">
      ${nfLogo(ctx, 'stacked')}
      <p class="nf-tagline">${esc(nf.tagline)}</p>
      ${credsBar(ctx, 'creds-stack creds-sm')}
    </div>
    <div><h2>Services</h2><ul>
      <li><a href="${ctx.link('aerial-photography/')}">Aerial photography</a></li>
      <li><a href="${ctx.link('aerial-videography/')}">Aerial videography</a></li>
      <li><a href="${ctx.link('commercial-property/')}">Commercial &amp; property</a></li>
      <li><a href="${ctx.link('hospitality-tourism/')}">Hospitality &amp; tourism</a></li>
    </ul></div>
    <div><h2>Northframe</h2><ul>
      <li><a href="${ctx.link('portfolio/')}">Portfolio</a></li>
      <li><a href="${ctx.link('about/')}">About</a></li>
      <li><a href="${ctx.link('flights-and-permissions/')}">Flights &amp; permissions</a></li>
      <li><a href="${ctx.link('quote/')}">Request a quote</a></li>
    </ul></div>
    <div class="nf-legal">
      <p>© ${year} Northframe Aerial</p>
      <p><a href="${ctx.link('privacy/')}">Privacy</a> &nbsp; No cookies, no tracking.</p>
      <p>Websites by <a href="${ctx.digitalLink()}">Calz88 Digital</a></p>
    </div>
  </div>
</footer>`;
}

export function layout(ctx, page) {
  return `<!doctype html>
<html lang="en-GB">
<head>${head({ ctx, page })}
</head>
<body class="nf${page.bodyClass ? ' ' + page.bodyClass : ''}">
${skipLink()}
${networkStrip(ctx)}
<header class="nf-header${page.overlayHeader ? ' is-overlay' : ''}">
  <div class="wrap">
    <a class="nf-brand-link" href="${ctx.link()}">${nfLogo(ctx)}</a>
    ${nav({ items: navItems(ctx), current: page.nav, label: 'Northframe Aerial menu', id: 'nf-nav' })}
  </div>
</header>
<main id="main" tabindex="-1">
${page.body}
</main>
${footer(ctx)}
</body>
</html>`;
}

/* ── gallery ───────────────────────────────────────── */
function galleryItem(ctx, item, labels, { large = false, eager = false } = {}) {
  const cats = item.categories.join(' ');
  const caption = `${item.title}${item.location ? ', ' + item.location : ''}`;
  const isVideo = item.type === 'video' || item.type === 'embed';
  const videoMissing = item.type === 'video' && !ctx.hasFile(item.src);
  const thumbSrc = isVideo ? item.poster : item.src;
  const sizes = large ? '(min-width: 900px) 66vw, 100vw' : '(min-width: 1100px) 33vw, (min-width: 640px) 50vw, 100vw';
  let attrs;
  if (item.type === 'embed') {
    attrs = `href="${esc(item.url || item.embed)}" data-lightbox data-type="embed" data-embed="${esc(item.embed)}"`;
  } else if (item.type === 'video' && !videoMissing) {
    attrs = `href="${esc(ctx.url(item.src))}" data-lightbox data-type="video" data-poster="${esc(ctx.url(item.poster))}"`;
  } else {
    attrs = `href="${esc(ctx.url(thumbSrc))}" data-lightbox data-type="photo"`;
  }
  return `<li class="g-item${large ? ' g-large' : ''}" data-filter-item="${esc(cats)}">
  <a ${attrs} data-alt="${esc(item.alt)}" data-caption="${esc(caption)}">
    <figure>
      <div class="g-img${item.placeholder ? ' ph-wrap' : ''}">
        ${picture({ ctx, src: thumbSrc, alt: item.alt, sizes, loading: eager ? 'eager' : 'lazy' })}
        ${isVideo ? `<span class="g-play" aria-hidden="true"></span>` : ''}
        ${item.placeholder ? placeholderBadge(isVideo ? 'Placeholder video — replace' : 'Placeholder image — replace') : ''}
      </div>
      <figcaption><span class="g-title">${esc(item.title)}</span><span class="g-meta">${esc(item.categories.map((c) => labels[c] || c).join(', '))}${item.location ? ` <span class="g-loc">${esc(item.location)}</span>` : ''}</span></figcaption>
    </figure>
  </a>
</li>`;
}

function gallery(ctx, items, { id, mosaic = false } = {}) {
  const labels = ctx.data.northframeGallery.categoryLabels;
  return `<ul class="gallery${mosaic ? ' gallery-mosaic' : ''}" id="${id}" data-lightbox-gallery role="list">
  ${items.map((it, i) => galleryItem(ctx, it, labels, { large: mosaic && i === 0, eager: i < 2 })).join('\n')}
</ul>`;
}

/* ── service definitions ───────────────────────────── */
const services = [
  {
    path: 'aerial-photography/',
    nav: 'photography',
    title: 'Aerial Photography',
    short: 'High-resolution stills of sites, venues and landscapes.',
    image: 'media/placeholders/placeholder-fields.svg',
    intro: 'High-resolution stills that show a place the way people can’t see it from the ground: its setting, its scale and how everything fits together.',
    goodFor: ['Property and land marketing', 'Venue and attraction imagery', 'Landscape and location photography', 'Records of a site at a point in time'],
    receive: ['A selection of edited, high-resolution photographs', 'Web-sized versions ready for your site and social media', 'Delivery by private download link'],
    notes: ['Final images depend on weather and light on the day; shoots can be rescheduled if conditions aren’t right.'],
    cats: ['landscape', 'property', 'hospitality'],
    description: 'Aerial photography in Yorkshire for property, venues, tourism and landscapes. CAA registered and commercially insured.',
  },
  {
    path: 'aerial-videography/',
    nav: 'videography',
    title: 'Aerial Videography',
    short: '4K footage for websites, social media and promotion.',
    image: 'media/placeholders/placeholder-video-poster.svg',
    intro: 'Smooth aerial footage that gives viewers a sense of arriving: reveals, fly-alongs and slow orbits that set the scene for your story.',
    goodFor: ['Website hero videos', 'Social media clips', 'Venue and tourism promotion', 'Establishing shots for wider video projects'],
    receive: ['Edited clips in 4K and web-friendly sizes', 'Landscape and vertical versions on request', 'Raw footage available by arrangement'],
    notes: ['Flight paths are planned around people, roads and airspace, which can shape which shots are possible at a location.'],
    cats: ['video'],
    description: 'Aerial video in Yorkshire for websites, social media, venues and tourism. CAA registered and commercially insured.',
  },
  {
    path: 'commercial-property/',
    nav: 'property',
    title: 'Commercial & Property',
    short: 'Imagery that shows a site, its access and its surroundings.',
    image: 'media/placeholders/placeholder-estate.svg',
    intro: 'Aerial imagery that sells a location: plot boundaries, access, surroundings and the view buyers and tenants will care about.',
    goodFor: ['Estate agents and property marketing', 'Commercial units, business parks and land', 'Developers recording progress', 'Holiday lets and rural property'],
    receive: ['Edited photographs and/or video', 'Images framed for listings and brochures', 'Optional overview shots showing nearby amenities'],
    notes: ['Sites in town centres, near airports or close to busy roads may have restrictions. These are checked before a booking is confirmed.', 'Permission from the landowner or occupier is needed for take-off and landing.'],
    cats: ['property'],
    description: 'Aerial photography and video for commercial property, land and estate agents across Yorkshire.',
  },
  {
    path: 'hospitality-tourism/',
    nav: 'hospitality',
    title: 'Hospitality & Tourism',
    short: 'Show guests the setting that makes the trip worthwhile.',
    image: 'media/placeholders/placeholder-venue.svg',
    intro: 'Show guests what makes your place worth the trip: the grounds, the setting, the coastline or countryside on the doorstep.',
    goodFor: ['Hotels, pubs and restaurants', 'Wedding and event venues', 'Holiday parks and lodges', 'Attractions and tourism organisations'],
    receive: ['Edited photographs and/or video', 'Seasonal shoots to keep imagery fresh', 'Crops sized for websites, booking platforms and social media'],
    notes: ['Flights near or over gatherings of people are restricted. Event coverage is planned around this and may not be possible at busy times.'],
    cats: ['hospitality'],
    description: 'Aerial photography and video for hotels, venues, holiday parks and tourism across Yorkshire.',
  },
];

const shootSteps = [
  ['Tell me what you need', 'Location, what you want to show, and how you’ll use the images.'],
  ['Site and airspace check', 'I check the location against airspace restrictions, the take-off site and anything that could limit the flight, and confirm what’s possible.'],
  ['Flight day', 'Shoots are booked with a weather window. If wind or rain would compromise safety or quality, we reschedule.'],
  ['Edit and delivery', 'Edited photographs and video delivered by private download link.'],
];

export default function pages(ctx) {
  const nf = ctx.config.northframe;
  const g = ctx.data.northframeGallery;
  const featured = g.items.filter((i) => i.featured);

  const home = {
    path: '',
    nav: 'home',
    overlayHeader: true,
    bodyClass: 'nf-home',
    title: 'Northframe Aerial — aerial photography and videography in Yorkshire',
    ogTitle: 'Northframe Aerial: A Different Perspective.',
    ogImage: 'media/placeholders/placeholder-hero.svg',
    description: 'Professional aerial photography and videography for businesses, properties and landscapes. CAA registered, commercially insured, Yorkshire based.',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      name: 'Northframe Aerial',
      slogan: nf.tagline,
      url: ctx.absolute(''),
      areaServed: 'Yorkshire',
      address: { '@type': 'PostalAddress', addressRegion: 'Yorkshire', addressCountry: 'GB' },
      serviceType: ['Aerial photography', 'Aerial videography', 'Commercial property imagery', 'Hospitality and tourism photography'],
    },
    body: `
<section class="nf-hero" aria-labelledby="nf-title">
  <div class="nf-hero-img ph-wrap">
    ${picture({ ctx, src: 'media/placeholders/placeholder-hero.svg', alt: 'Placeholder: aerial view across Yorkshire farmland at golden hour', sizes: '100vw', loading: 'eager', fetchpriority: 'high' })}
    ${placeholderBadge()}
  </div>
  <div class="altimeter" aria-hidden="true"><span>120 m</span><span>90</span><span>60</span><span>30</span><span>0</span></div>
  <div class="wrap nf-hero-body">
    <h1 id="nf-title" class="nf-headline">A different<br> perspective.</h1>
    <p class="nf-hero-copy">Professional aerial photography and videography, capturing businesses, properties and landscapes from a whole new perspective.</p>
    <div class="nf-actions">
      <a class="nf-btn nf-btn-amber" href="${ctx.link('quote/')}">Request a quote</a>
      <a class="nf-btn nf-btn-line" href="${ctx.link('portfolio/')}">View the portfolio</a>
    </div>
  </div>
  <div class="creds-band">${credsBar(ctx, 'creds-lg')}</div>
</section>

<section class="nf-section" aria-labelledby="feat-title">
  <div class="wrap">
    <div class="nf-split-head">
      <h2 id="feat-title">Selected work</h2>
      <a href="${ctx.link('portfolio/')}">Full portfolio</a>
    </div>
    ${gallery(ctx, featured, { id: 'nf-featured', mosaic: true })}
  </div>
</section>

<section class="nf-section nf-services" aria-labelledby="svc-title">
  <div class="wrap">
    <h2 id="svc-title">What Northframe flies</h2>
    <ul class="nf-svc-grid" role="list">
      ${services
        .map(
          (s) => `<li><a href="${ctx.link(s.path)}">
        <div class="ph-wrap">${picture({ ctx, src: s.image, alt: '', sizes: '(min-width: 900px) 25vw, 50vw' })}${placeholderBadge('Placeholder')}</div>
        <h3>${esc(s.title)}</h3><p>${esc(s.short)}</p></a></li>`,
        )
        .join('')}
    </ul>
  </div>
</section>

<section class="nf-section nf-process" aria-labelledby="proc-title">
  <div class="wrap">
    <h2 id="proc-title">How a shoot works</h2>
    <ol class="nf-steps">${shootSteps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="nf-section nf-safety" aria-labelledby="safe-title">
  <div class="wrap nf-safety-inner">
    <div>
      <h2 id="safe-title">Flown legally, planned carefully</h2>
      <p>Every job starts with a check of the location’s airspace and surroundings. If a site needs a permission or authorisation that Northframe doesn’t hold, you’ll be told before booking, not on the day.</p>
    </div>
    <a class="nf-btn nf-btn-line" href="${ctx.link('flights-and-permissions/')}">Flights &amp; permissions</a>
  </div>
</section>

${quoteBand(ctx)}`,
  };

  const servicePages = services.map((s) => {
    const items = g.items.filter((i) => i.categories.some((c) => s.cats.includes(c)));
    return {
      path: s.path,
      nav: s.nav,
      title: `${s.title} — Northframe Aerial`,
      description: s.description,
      ogImage: s.image,
      body: `
<section class="nf-page-hero" aria-labelledby="h-${s.nav}">
  <div class="nf-page-hero-img ph-wrap">${picture({ ctx, src: s.image, alt: '', sizes: '100vw', loading: 'eager' })}${placeholderBadge()}</div>
  <div class="wrap">
    <h1 id="h-${s.nav}">${esc(s.title)}</h1>
    <p class="nf-lede">${esc(s.intro)}</p>
  </div>
</section>
<section class="nf-section"><div class="wrap nf-svc-detail">
  <div><h2>Good for</h2><ul class="nf-list">${s.goodFor.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <div><h2>What you receive</h2><ul class="nf-list">${s.receive.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <aside class="nf-note" aria-labelledby="n-${s.nav}">
    <h2 id="n-${s.nav}">Worth knowing</h2>
    ${s.notes.map((n) => `<p>${esc(n)}</p>`).join('')}
    <p><a href="${ctx.link('flights-and-permissions/')}">How flights are planned and what can limit them</a></p>
  </aside>
</div></section>
${items.length ? `<section class="nf-section nf-related" aria-labelledby="r-${s.nav}"><div class="wrap">
  <div class="nf-split-head"><h2 id="r-${s.nav}">${esc(s.title)} work</h2><a href="${ctx.link('portfolio/')}">Full portfolio</a></div>
  ${gallery(ctx, items.slice(0, 6), { id: `g-${s.nav}` })}
</div></section>` : ''}
${quoteBand(ctx)}`,
    };
  });

  const portfolio = {
    path: 'portfolio/',
    nav: 'portfolio',
    title: 'Portfolio — Northframe Aerial',
    description: 'Aerial photography and video by Northframe Aerial: commercial and property, hospitality and tourism, and landscape work.',
    body: `
<header class="nf-page-head"><div class="wrap">
  <h1>Portfolio</h1>
  <p class="nf-lede">Aerial photography and video. Select any image to view it larger.</p>
</div></header>
<section class="nf-section nf-section-tight"><div class="wrap">
  <div class="filter-bar nf-filter" data-filter-bar="nf-all" hidden role="group" aria-label="Filter by category">
    <button type="button" data-filter="all" aria-pressed="true">All work</button>
    ${Object.entries(g.categoryLabels)
      .filter(([k]) => g.items.some((i) => i.categories.includes(k)))
      .map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="false">${esc(v)}</button>`)
      .join('')}
  </div>
  <p class="filter-status" data-filter-status aria-live="polite"></p>
  ${gallery(ctx, g.items, { id: 'nf-all' })}
</div></section>
${quoteBand(ctx)}`,
  };

  const about = {
    path: 'about/',
    nav: 'about',
    title: 'About Northframe Aerial',
    description: 'Northframe Aerial is a Yorkshire-based aerial photography and videography business. CAA registered and commercially insured.',
    body: `
<header class="nf-page-head"><div class="wrap">
  <h1>About Northframe</h1>
  <p class="nf-lede">Northframe Aerial is an aerial photography and videography business based in Yorkshire, run by ${esc(ctx.config.owner.name)}.</p>
</div></header>
<section class="nf-section"><div class="wrap nf-about">
  <div class="nf-prose">
    <p>Northframe exists for one reason: some places only make sense from above. The shape of a coastline, the setting of a venue, the way a site connects to the roads and land around it. <!-- EDIT: add a few sentences in your own words about why you started Northframe and what you enjoy shooting. --></p>
    <h2>How I work</h2>
    <p>Every job is planned before the drone leaves the bag: the location, the airspace, where to take off, who and what is nearby, and the light. On the day, safety decides what gets flown. If conditions aren’t right, the shoot moves.</p>
    <h2>Equipment</h2>
    <p>Northframe currently flies a ${esc(nf.aircraft)}: a small, quiet drone that records 4K video and high-resolution stills, suited to property, venue and landscape work.</p>
    <h2>Where</h2>
    <p>Based in Yorkshire. Jobs further afield can be arranged.</p>
  </div>
  <aside class="nf-facts" aria-labelledby="facts-title">
    <h2 id="facts-title">At a glance</h2>
    <dl>
      ${nf.credentials.map((c) => `<div><dt>${esc(c)}</dt></div>`).join('')}
      ${nf.operatorId ? `<div><dt>CAA Operator ID</dt><dd>${esc(nf.operatorId)}</dd></div>` : ''}
      <div><dt>Aircraft</dt><dd>${esc(nf.aircraft)}</dd></div>
    </dl>
    <p><a href="${ctx.link('flights-and-permissions/')}">Flights &amp; permissions</a></p>
  </aside>
</div></section>
<section class="nf-section nf-portrait-band"><div class="wrap nf-about">
  <div class="ph-wrap nf-portrait">${picture({ ctx, src: 'media/placeholders/placeholder-portrait.svg', alt: 'Placeholder for a photo of the pilot or the drone in the field' })}${placeholderBadge('Placeholder — add a photo of you or your kit')}</div>
  <div class="nf-prose"><h2>A separate business</h2><p>Northframe Aerial is part of the Calz88 network of businesses, but it runs independently with its own services, pricing and bookings. If you also need a website, that’s handled separately by <a href="${ctx.digitalLink()}">Calz88 Digital</a>.</p></div>
</div></section>
${quoteBand(ctx)}`,
  };

  const flights = {
    path: 'flights-and-permissions/',
    nav: 'about',
    title: 'Flights & permissions — Northframe Aerial',
    description: 'How Northframe Aerial plans flights, the credentials it holds, and what can restrict where and when a drone can fly.',
    body: `
<header class="nf-page-head"><div class="wrap">
  <h1>Flights &amp; permissions</h1>
  <p class="nf-lede">Plain answers about what Northframe holds, what rules every flight follows, and what can stop a flight from going ahead.</p>
</div></header>
<section class="nf-section"><div class="wrap nf-prose nf-prose-wide">
  <h2>What Northframe holds</h2>
  <ul class="nf-list">
    <li><strong>CAA registration.</strong> Northframe is registered with the UK Civil Aviation Authority.${nf.operatorId ? ` Operator ID: ${esc(nf.operatorId)}.` : ''}</li>
    <li><strong>Commercial drone insurance.</strong> Insurance for commercial drone work is held. Policy details are available on request.</li>
  </ul>
  <p>These are the credentials Northframe holds. If a job would need a permission, authorisation or qualification that isn’t listed here, you’ll be told before booking and the job won’t be flown under those conditions.</p>

  <h2>Rules every flight follows</h2>
  <p>All flights follow the UK drone rules that apply to the aircraft and the operator, as set out by the Civil Aviation Authority. In practice that means, among other things:</p>
  <ul class="nf-list">
    <li>Keeping the drone in direct sight throughout the flight.</li>
    <li>Staying within the legal maximum height, normally 120 m (400 ft) above the ground.</li>
    <li>Not flying over crowds, and keeping a safe distance from people who aren’t involved.</li>
    <li>Respecting restricted airspace, including zones around airports and other protected sites.</li>
  </ul>
  <p>You can read the CAA’s guidance at <a href="https://www.caa.co.uk/drones/">caa.co.uk/drones</a>.</p>

  <h2>What can restrict or stop a flight</h2>
  <ul class="nf-list">
    <li><strong>Airspace.</strong> Some locations sit inside restricted zones, for example near airports and airfields, or under temporary restrictions. Some can’t be flown at all; others need permissions in advance.</li>
    <li><strong>People and events.</strong> Busy places and gatherings limit where the drone can go. Event coverage is planned around this.</li>
    <li><strong>Weather.</strong> Wind, rain and low cloud affect safety and image quality. Shoots are rescheduled when conditions aren’t suitable.</li>
    <li><strong>Land and take-off.</strong> Permission is needed from the landowner or occupier for take-off and landing, and sometimes to film a property.</li>
    <li><strong>Privacy.</strong> Flights are planned to avoid capturing people and private spaces that aren’t part of the job.</li>
  </ul>

  <h2>Before you book</h2>
  <p>When you <a href="${ctx.link('quote/')}">request a quote</a>, include the address or postcode. The location is checked before anything is confirmed, and you’ll be told plainly if it can’t be flown or needs adjustments.</p>
</div></section>
${quoteBand(ctx)}`,
  };

  const quote = {
    path: 'quote/',
    nav: 'quote',
    title: 'Request a quote — Northframe Aerial',
    description: 'Email Northframe Aerial for an aerial photography or videography quote. Include the location so airspace can be checked.',
    body: `
<header class="nf-page-head"><div class="wrap">
  <h1>Request a quote</h1>
  <p class="nf-lede">Email where, what and when. The location is checked for airspace and access before your quote is confirmed.</p>
</div></header>
<section class="nf-section nf-section-tight"><div class="wrap nf-quote">
  <div class="nf-email-brief">
    <h2>What to include</h2>
    <p>The button opens a new email with these prompts already in it:</p>
    <ul class="nf-list">
      <li><strong>Location</strong>: address or postcode, so airspace and access can be checked</li>
      <li><strong>What you need</strong>: photography, video or both, and what you want to show</li>
      <li><strong>Type of site</strong>: commercial, residential, venue, land or something else</li>
      <li><strong>Preferred dates</strong>: a range helps, as shoots need a weather window</li>
      <li><strong>Permission</strong>: whether you own or manage the site</li>
      <li><strong>Use</strong>: website, listing, social media, print</li>
    </ul>
    ${emailCTA({
      email: ctx.config.contactEmail,
      subject: 'Northframe Aerial: quote request',
      body: 'Name:\nBusiness or organisation:\nPhone (optional):\n\nLocation (address or postcode):\nWhat I need (photography / video / both):\nType of site:\nPreferred dates:\nDo I own or manage the site?:\nHow the images or video will be used:\n\nAnything else:\n',
      label: 'Email for a quote',
      btnClass: 'nf-btn nf-btn-amber',
      noteClass: 'email-alt nf-small',
    })}
  </div>
  <aside class="nf-quote-side">
    ${credsBar(ctx, 'creds-stack')}
    <p>Your quote sets out exactly what’s included. If the location can’t be flown, you’ll be told why.</p>
    <p class="nf-small">Need a website rather than aerial work? <a href="${ctx.digitalLink('contact/')}">Contact Calz88 Digital</a>.</p>
  </aside>
</div></section>`,
  };

  const privacy = {
    path: 'privacy/',
    nav: '',
    title: 'Privacy notice — Northframe Aerial',
    description: 'How Northframe Aerial handles personal information from quote requests and during flights.',
    body: privacyBody(ctx),
  };

  const pages = [home, ...servicePages, portfolio, about, flights, quote, privacy];
  if (ctx.standalone) {
    pages.push({
      path: '404.html', nav: '', noindex: true,
      title: 'Page not found — Northframe Aerial', description: 'Page not found.',
      body: `<header class="nf-page-head"><div class="wrap"><h1>That page isn’t here</h1><p class="nf-lede">Try the <a href="${ctx.link()}">home page</a> or the <a href="${ctx.link('portfolio/')}">portfolio</a>.</p></div></header>`,
    });
  }
  return pages;
}

function quoteBand(ctx, href) {
  return `<section class="nf-quote-band" aria-labelledby="qb-title">
  <div class="wrap nf-quote-band-inner">
    <h2 id="qb-title">Have a location in mind?</h2>
    <a class="nf-btn nf-btn-amber" href="${href || ctx.link('quote/')}">Request a quote</a>
  </div>
</section>`;
}

function privacyBody(ctx) {
  const email = ctx.config.contactEmail;
  return `
<header class="nf-page-head"><div class="wrap">
  <h1>Privacy notice</h1>
  <p class="nf-lede">How Northframe Aerial handles personal information.</p>
</div></header>
<section class="nf-section"><div class="wrap nf-prose">
  <p><em>Last updated: 29 October 2026</em></p>
  <h2>Who is responsible</h2>
  <p>${esc(ctx.config.owner.name)}, trading as Northframe Aerial, is responsible for personal information collected by Northframe. Contact: <a href="mailto:${esc(email)}">${esc(email)}</a>.</p>

  <h2>Quote requests</h2>
  <p>Quotes are requested by email. The “Email for a quote” button opens your own email app; if you send a message, Northframe receives what you include, such as your name, email address, phone number, the location of the job and the details of your request. This is used to check the location, reply to you and prepare a quote. The lawful basis is taking steps at your request before entering into a contract.</p>

  <h2>This website</h2>
  <p>This site has no forms, cookies, analytics or advertising trackers. It is hosted on Cloudflare, which processes technical data such as IP addresses to deliver pages and protect against abuse. Videos hosted on YouTube or Vimeo only load if you choose to play them; those services’ own privacy policies then apply.</p>

  <h2>During flights</h2>
  <p>Aerial work can capture people, vehicles or property that aren’t the subject of the job. Flights are planned to avoid this where possible, and imagery is reviewed before delivery so that identifiable people or private details that aren’t needed for the work can be removed or obscured. If you believe you appear in Northframe imagery and want it reviewed or removed, get in touch.</p>

  <h2>How long information is kept</h2>
  <p>Emails are kept only as long as needed to deal with your enquiry. Raw footage is kept only as long as needed to deliver and support the job. <!-- EDIT: confirm your retention periods. --></p>

  <h2>Your rights</h2>
  <p>You can ask to see, correct or delete information held about you, or object to how it is used. You can complain to the Information Commissioner’s Office at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>.</p>
</div></section>`;
}
