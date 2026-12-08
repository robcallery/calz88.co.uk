// Calz88 hub — calz88.co.uk
import { shell, c88Logo } from '../c88/layout.mjs';
import { esc, picture, placeholderBadge, emailCTA } from '../components.mjs';

const navItems = (ctx) => [
  { key: 'home', label: 'Home', href: ctx.hubLink() },
  { key: 'digital', label: 'Calz88 Digital', href: ctx.digitalLink() },
  { key: 'northframe', label: 'Northframe Aerial', href: ctx.nfLink(), className: 'nav-nf' },
  { key: 'projects', label: 'Projects', href: ctx.hubLink('projects/') },
  { key: 'about', label: 'About', href: ctx.hubLink('about/') },
  { key: 'contact', label: 'Contact', href: ctx.hubLink('contact/') },
];

function footer(ctx) {
  const year = new Date().getFullYear();
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="foot-brand">${c88Logo(ctx)}<p>Technology, digital work and photography projects by ${esc(ctx.config.owner.name)}.</p></div>
    <div><h2>Explore</h2><ul>
      <li><a href="${ctx.hubLink('projects/')}">Projects</a></li>
      <li><a href="${ctx.hubLink('about/')}">About</a></li>
      <li><a href="${ctx.hubLink('contact/')}">Contact</a></li>
    </ul></div>
    <div><h2>Calz88 Digital</h2><ul>
      <li><a href="${ctx.digitalLink()}">Websites &amp; digital</a></li>
      <li><a href="${ctx.digitalLink('portfolio/')}">Portfolio</a></li>
      <li><a href="${ctx.digitalLink('contact/')}">Start a project</a></li>
    </ul></div>
    <div><h2>Northframe Aerial</h2><ul>
      <li><a href="${ctx.nfLink()}">Aerial photography &amp; video</a></li>
      <li><a href="${ctx.nfLink('portfolio/')}">Portfolio</a></li>
      <li><a href="${ctx.nfLink('quote/')}">Request a quote</a></li>
    </ul></div>
    <div class="legal">
      <p>© ${year} Calz88</p>
      <p><a href="${ctx.hubLink('privacy/')}">Privacy</a> &nbsp; No cookies, no tracking.</p>
    </div>
  </div>
</footer>`;
}

export function layout(ctx, page) {
  return shell(ctx, page, {
    brandKey: 'hub',
    logoHtml: c88Logo(ctx),
    homeHref: ctx.hubLink(),
    navItems: navItems(ctx),
    footer: footer(ctx),
  });
}

/* ── shared bits ── */
const projectRow = (ctx, p, areas) => `<li class="proj-row" data-filter-item="${esc(p.area)}">
  <p class="proj-area">${esc(areas[p.area] || p.area)}</p>
  <div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></div>
  <a class="proj-link" href="${esc(p.url)}">${esc(p.linkLabel || 'View')}<span class="visually-hidden">: ${esc(p.title)}</span></a>
</li>`;

const branchSVG = `<svg class="branch" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <path d="M600 0 V40 C600 80 560 80 520 80 H340 C310 80 300 95 300 120" fill="none" stroke="#22d3ee" stroke-width="2" vector-effect="non-scaling-stroke"/>
  <path d="M600 40 C600 80 640 80 680 80 H860 C890 80 900 95 900 120" fill="none" stroke="#e3a23b" stroke-width="2" vector-effect="non-scaling-stroke"/>
</svg>`;

export default function pages(ctx) {
  const { hubProjects } = ctx.data;
  const owner = ctx.config.owner;
  const nf = ctx.config.northframe;

  const home = {
    path: '',
    nav: 'home',
    title: 'Calz88 — technology, digital work and photography',
    description: `Calz88 is the home of ${owner.name}'s technology and creative projects, and the gateway to Calz88 Digital (websites) and Northframe Aerial (aerial photography).`,
    bodyClass: 'is-home',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Calz88',
      url: ctx.config.hub.origin + '/',
      hasPart: [
        { '@type': 'WebPage', name: 'Calz88 Digital', url: ctx.config.hub.origin + ctx.config.digital.path },
        { '@type': 'WebPage', name: 'Northframe Aerial', url: ctx.config.hub.origin + nf.basePath },
      ],
    },
    body: `
<section class="hub-hero" aria-labelledby="hub-title">
  <div class="wrap">
    <h1 id="hub-title" class="hub-mark">${
      ctx.hasFile('brand/calz88-logo.svg')
        ? `<img class="hub-mark-img" src="${ctx.url('brand/calz88-logo.svg')}" alt="Calz88" width="675" height="144" fetchpriority="high">`
        : '<span class="hub-mark-word">CALZ88</span>'
    }<span class="visually-hidden"> — technology, digital work and photography</span></h1>
    <div class="hub-intro">
      <p class="hub-lede">Technology, digital creativity and photography. This is where my projects live, and where you’ll find the two businesses that grew out of them.</p>
      <ul class="interests" role="list" aria-label="Interests">
        <li>Web development</li><li>Interactive ideas</li><li>Travel writing</li><li>Aerial photography</li>
      </ul>
    </div>
  </div>
</section>

<section class="doors" aria-label="Businesses">
  <div class="wrap">${branchSVG}</div>
  <div class="wrap doors-grid">
    <article class="door door-digital" aria-labelledby="door-digital-title">
      <div class="door-art" aria-hidden="true">
        <div class="ui-stack"><span></span><span></span><span></span><span></span><span></span></div>
      </div>
      <div class="door-body">
        <p class="door-brand">${c88Logo(ctx, 'digital')}</p>
        <h2 id="door-digital-title">Websites that work harder.</h2>
        <p>Modern websites, clever digital solutions and creative ideas for small businesses, hospitality venues and independent organisations.</p>
        <ul class="door-list" role="list">
          <li>Website design and development</li>
          <li>Interactive digital experiences</li>
          <li>Maintenance and hosting</li>
        </ul>
        <a class="btn btn-primary" href="${ctx.digitalLink()}">Visit Calz88 Digital</a>
      </div>
    </article>

    <article class="door door-nf" aria-labelledby="door-nf-title">
      <div class="door-photo ph-wrap">
        ${picture({ ctx, src: '/northframe/media/placeholders/placeholder-hero.svg', alt: '', width: 2400, height: 1350, sizes: '(min-width: 900px) 50vw, 100vw' })}
        ${placeholderBadge()}
      </div>
      <div class="door-body">
        <p class="door-brand"><img class="nf-door-logo" src="${ctx.nfLink('brand/northframe-horizontal.svg')}" alt="Northframe Aerial" width="246" height="60"></p>
        <h2 id="door-nf-title">A different perspective.</h2>
        <p>Aerial photography and video for property, hospitality, tourism and landscape, flown from Yorkshire.</p>
        <p class="nf-creds">${nf.credentials.map((c) => `<span>${esc(c)}</span>`).join('')}</p>
        <a class="btn btn-amber" href="${ctx.nfLink()}">Visit Northframe Aerial</a>
      </div>
    </article>
  </div>
</section>

<section class="section hub-projects" aria-labelledby="proj-title">
  <div class="wrap">
    <div class="split-head">
      <h2 id="proj-title">Projects</h2>
      <a href="${ctx.hubLink('projects/')}">All projects</a>
    </div>
    <ul class="proj-list" role="list">
      ${hubProjects.projects.slice(0, 4).map((p) => projectRow(ctx, p, hubProjects.areas)).join('')}
    </ul>
  </div>
</section>

<section class="section hub-routes" aria-labelledby="routes-title">
  <div class="wrap">
    <h2 id="routes-title">Get in touch</h2>
    <ul class="routes" role="list">
      <li><a href="${ctx.digitalLink('contact/')}"><strong>A website or digital project</strong><span>Talk to Calz88 Digital</span></a></li>
      <li class="route-nf"><a href="${ctx.nfLink('quote/')}"><strong>Aerial photography or video</strong><span>Request a quote from Northframe Aerial</span></a></li>
      <li><a href="${ctx.hubLink('contact/')}"><strong>Something else</strong><span>Send a general message</span></a></li>
    </ul>
  </div>
</section>`,
  };

  const projects = {
    path: 'projects/',
    nav: 'projects',
    title: 'Projects — Calz88',
    description: 'Personal and creative projects from Calz88: web development, travel writing, interactive features and photography.',
    body: `
<header class="page-head"><div class="wrap">
  <h1>Projects</h1>
  <p class="lede">Things I’ve built, written and photographed. Client work lives with each business: see the <a href="${ctx.digitalLink('portfolio/')}">Calz88 Digital portfolio</a> and the <a href="${ctx.nfLink('portfolio/')}">Northframe Aerial portfolio</a>.</p>
</div></header>
<section class="section"><div class="wrap">
  <div class="filter-bar" data-filter-bar="proj-all" hidden role="group" aria-label="Filter projects">
    <button type="button" data-filter="all" aria-pressed="true">All</button>
    ${Object.entries(hubProjects.areas).map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="false">${esc(v)}</button>`).join('')}
  </div>
  <p class="filter-status" data-filter-status aria-live="polite"></p>
  <ul class="proj-list" id="proj-all" role="list">
    ${hubProjects.projects.map((p) => projectRow(ctx, p, hubProjects.areas)).join('')}
  </ul>
</div></section>`,
  };

  const about = {
    path: 'about/',
    nav: 'about',
    title: 'About — Calz88',
    description: `About ${owner.name}, Calz88, and the two businesses it connects: Calz88 Digital and Northframe Aerial.`,
    body: `
<header class="page-head"><div class="wrap">
  <h1>About Calz88</h1>
  <p class="lede">Calz88 is my name online and the place I keep everything I make: websites, interactive experiments, travel writing and photography.</p>
</div></header>
<section class="section"><div class="wrap about-grid">
  <div class="prose">
    <p>I’m ${esc(owner.name)}, based in ${esc(owner.location)}. <!-- EDIT: a few sentences about your background and what got you into technology and photography. --> I enjoy building things for the web and seeing places from new angles, and over time both turned into work I do for other people.</p>
    <h2>Two businesses, kept separate</h2>
    <p><a href="${ctx.digitalLink()}">Calz88 Digital</a> designs, builds and looks after websites and digital tools for small businesses, hospitality venues and independent organisations.</p>
    <p><a href="${ctx.nfLink()}">Northframe Aerial</a> is my aerial photography and videography business, with its own identity, its own customers and its own way of working.</p>
    <p>They share a home here, but each has its own services, portfolio and enquiry route, so you always reach the right one.</p>
    <h2 id="built">How this site is built</h2>
    <p>calz88.co.uk is a static site: plain HTML, CSS and a small amount of JavaScript, generated by a short build script and served from Cloudflare Pages. There are no cookies, no analytics and no advertising scripts. Fonts and images are served from this site, not from third parties.</p>
  </div>
  <aside class="about-side" aria-label="At a glance">
    <dl>
      <div><dt>Based in</dt><dd>${esc(owner.location)}</dd></div>
      <div><dt>Web &amp; digital</dt><dd><a href="${ctx.digitalLink()}">Calz88 Digital</a></dd></div>
      <div><dt>Aerial imaging</dt><dd><a href="${ctx.nfLink()}">Northframe Aerial</a></dd></div>
      <div><dt>Personal site</dt><dd><a href="https://callery.co.uk">callery.co.uk</a></dd></div>
    </dl>
  </aside>
</div></section>`,
  };

  const contact = {
    path: 'contact/',
    nav: 'contact',
    title: 'Contact — Calz88',
    description: 'Get in touch with Calz88. Website enquiries go to Calz88 Digital; aerial photography quotes go to Northframe Aerial.',
    body: `
<header class="page-head"><div class="wrap">
  <h1>Contact</h1>
  <p class="lede">Choose the route that fits, so your message reaches the right business.</p>
</div></header>
<section class="section"><div class="wrap">
  <ul class="routes routes-lg" role="list">
    <li><a href="${ctx.digitalLink('contact/')}"><strong>A website or digital project</strong><span>New sites, redesigns, hosting, interactive features and technical help.</span></a></li>
    <li class="route-nf"><a href="${ctx.nfLink('quote/')}"><strong>Aerial photography or video</strong><span>Property, hospitality, tourism and landscape shoots with Northframe Aerial.</span></a></li>
  </ul>
  <div class="general-form">
    <h2>Something else</h2>
    <p class="muted">For anything that isn’t a website or aerial job, such as a question about a project or a collaboration idea.</p>
    ${emailCTA({ email: ctx.config.contactEmail, subject: 'Calz88: general enquiry', label: 'Email me' })}
  </div>
</div></section>`,
  };

  const privacy = {
    path: 'privacy/',
    nav: '',
    title: 'Privacy notice — Calz88 and Calz88 Digital',
    description: 'How Calz88 and Calz88 Digital handle personal information. No cookies, no analytics, no tracking.',
    body: privacyBody(ctx),
  };

  const notFound = {
    path: '404.html',
    nav: '',
    noindex: true,
    title: 'Page not found — Calz88',
    description: 'The page you were looking for isn’t here.',
    body: `<header class="page-head"><div class="wrap">
  <h1>That page isn’t here</h1>
  <p class="lede">It may have moved. Try one of these instead.</p>
  <ul class="routes" role="list">
    <li><a href="${ctx.hubLink()}"><strong>Calz88 home</strong><span>Projects and everything else</span></a></li>
    <li><a href="${ctx.digitalLink()}"><strong>Calz88 Digital</strong><span>Websites and digital work</span></a></li>
    <li class="route-nf"><a href="${ctx.nfLink()}"><strong>Northframe Aerial</strong><span>Aerial photography and video</span></a></li>
  </ul>
</div></header>`,
  };

  return [home, projects, about, contact, privacy, notFound];
}

function privacyBody(ctx) {
  const owner = ctx.config.owner;
  const email = ctx.config.contactEmail;
  return `
<header class="page-head"><div class="wrap">
  <h1>Privacy notice</h1>
  <p class="lede">This notice covers calz88.co.uk and Calz88 Digital. Northframe Aerial has <a href="${ctx.nfLink('privacy/')}">its own privacy notice</a>.</p>
</div></header>
<section class="section"><div class="wrap prose">
  <p><em>Last updated: 29 October 2026</em></p>
  <h2>Who is responsible</h2>
  <p>${esc(owner.name)}, trading as Calz88 and Calz88 Digital, is responsible for personal information you send. Contact: <a href="mailto:${esc(email)}">${esc(email)}</a>.</p>

  <h2>What this site collects</h2>
  <p>Nothing directly. This site has no forms, no cookies, no analytics, no advertising and no social media tracking. Fonts and images are served from this site.</p>
  <p>The “Email” buttons open your own email app. If you choose to send a message, I receive whatever you include, usually your name, email address and details of your enquiry.</p>
  <p>The site is hosted on Cloudflare, which processes technical data such as IP addresses to deliver pages and protect against abuse.</p>

  <h2>How your email is used</h2>
  <ul>
    <li>To reply to your enquiry and, if you ask, to prepare a quote.</li>
    <li>If you become a client, to deliver and support the work you’ve asked for.</li>
  </ul>
  <p>The lawful basis is taking steps at your request before entering into a contract, or legitimate interests in replying to messages sent to me. Your details are never sold or added to marketing lists.</p>

  <h2>How long it is kept</h2>
  <p>Emails are kept only as long as needed to deal with your enquiry, and longer only where needed for client records. <!-- EDIT: confirm your retention period. --></p>

  <h2>Your rights</h2>
  <p>You can ask to see, correct or delete the information I hold about you, or object to how it is used. If you’re unhappy with how your information has been handled, you can complain to the Information Commissioner’s Office at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>.</p>

  <h2>Links to other sites</h2>
  <p>This site links to other sites, such as callery.co.uk. Their own privacy notices apply when you visit them.</p>
</div></section>`;
}
