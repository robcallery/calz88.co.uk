// Calz88 Digital — calz88.co.uk/digital/
import { shell, c88Logo } from '../c88/layout.mjs';
import { esc, picture, placeholderBadge, emailCTA } from '../components.mjs';

const navItems = (ctx) => [
  { key: 'home', label: 'Overview', href: ctx.link() },
  { key: 'services', label: 'Services', href: ctx.link('services/') },
  { key: 'portfolio', label: 'Portfolio', href: ctx.link('portfolio/') },
  { key: 'process', label: 'How it works', href: ctx.link('#process') },
  { key: 'contact', label: 'Start a project', href: ctx.link('contact/'), cta: true },
];

function footer(ctx) {
  const year = new Date().getFullYear();
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="foot-brand">${c88Logo(ctx, 'digital')}<p>${esc(ctx.config.digital.tagline)}<br>Websites and digital work for small businesses, venues and independent organisations.</p></div>
    <div><h2>Calz88 Digital</h2><ul>
      <li><a href="${ctx.link('services/')}">Services</a></li>
      <li><a href="${ctx.link('portfolio/')}">Portfolio</a></li>
      <li><a href="${ctx.link('contact/')}">Start a project</a></li>
    </ul></div>
    <div><h2>Services</h2><ul>
      <li><a href="${ctx.link('services/#design-build')}">Design &amp; build</a></li>
      <li><a href="${ctx.link('services/#interactive')}">Interactive experiences</a></li>
      <li><a href="${ctx.link('services/#care')}">Maintenance &amp; hosting</a></li>
    </ul></div>
    <div><h2>Also from Calz88</h2><ul>
      <li><a href="${ctx.hubLink()}">Calz88 home</a></li>
      <li><a class="nav-nf" href="${ctx.nfLink()}">Northframe Aerial</a></li>
    </ul></div>
    <div class="legal">
      <p>© ${year} Calz88 Digital</p>
      <p><a href="${ctx.hubLink('privacy/')}">Privacy</a> &nbsp; No cookies, no tracking.</p>
    </div>
  </div>
</footer>`;
}

export function layout(ctx, page) {
  return shell(ctx, page, {
    brandKey: 'digital',
    logoHtml: c88Logo(ctx, 'digital'),
    homeHref: ctx.link(),
    navItems: navItems(ctx),
    footer: footer(ctx),
  });
}

/* ── content ── */
const services = [
  {
    id: 'design-build',
    title: 'Website design & development',
    short: 'Fast, well-built sites designed around what your customers need to find.',
    body: 'From a first sketch to launch: structure, copy guidance, design and a hand-built site that loads quickly on any phone. No bloated page builders.',
    gets: ['A design shaped around your customers’ questions', 'Responsive layouts tested on phones, tablets and desktops', 'Search-friendly page structure and metadata', 'Accessibility built in from the start'],
  },
  {
    id: 'business',
    title: 'Business websites',
    short: 'Clear, credible sites for small businesses, venues and organisations.',
    body: 'Opening hours, menus, rooms, services, booking links and contact details that are easy to find and easy to keep up to date.',
    gets: ['Pages for what you offer and where you are', 'Clear ways for customers to get in touch', 'Links to your existing booking or ordering tools', 'Simple ways to update key details'],
  },
  {
    id: 'interactive',
    title: 'Interactive digital experiences',
    short: 'Maps, guides, passports, trails and tools that give people a reason to come back.',
    body: 'Interactive features that turn a website into something people use: the same kind of work as the Beer Passport and travel guides on callery.co.uk.',
    gets: ['Ideas shaped around your audience', 'Lightweight builds that work on mobile', 'Designed to be easy to run once launched'],
  },
  {
    id: 'care',
    title: 'Website maintenance & hosting',
    short: 'Hosting, updates and fixes so your site keeps working.',
    body: 'Sites can be hosted on fast, secure static hosting such as Cloudflare Pages. Ongoing care covers content updates, checks and fixes when something changes.',
    gets: ['Hosting set-up and domain configuration', 'Content updates when you need them', 'Checks on links, contact details and performance'],
  },
  {
    id: 'technical',
    title: 'Technical solutions',
    short: 'Help with the technical bits: domains, email, forms, integrations and migrations.',
    body: 'Untangling a domain, moving a site to new hosting, connecting a form to the right inbox or fixing something that broke. Practical help, explained in plain English.',
    gets: ['Domains, DNS and email set-up', 'Site migrations and rebuilds', 'Integrations with tools you already use'],
  },
  {
    id: 'creative',
    title: 'Digital creative services',
    short: 'Graphics, layouts and content that make your online presence look considered.',
    body: 'Visual assets and content for your site and channels, designed to sit consistently with your brand.',
    gets: ['Web graphics and page layouts', 'Content structure and copy guidance', 'Consistent styling across your pages'],
  },
];

const steps = [
  ['Conversation', 'We talk through what you need, who your customers are and what the site has to do.'],
  ['Plan and quote', 'You get a written outline of pages, features and costs before any work starts.'],
  ['Design and build', 'You see the design early and review the working site before it goes live.'],
  ['Launch', 'Domain, hosting, forms and search basics are set up and checked.'],
  ['Look after', 'Optional ongoing care for updates, hosting and fixes.'],
];

const workCard = (ctx, p, labels, i = 0) => `<li class="work-card" data-filter-item="${esc(p.categories.join(' '))}">
  <div class="shot${p.placeholder ? ' ph-wrap' : ''}">
    ${picture({ ctx, src: p.image, alt: p.imageAlt, sizes: '(min-width: 1100px) 33vw, (min-width: 700px) 50vw, 100vw', loading: i < 2 ? 'eager' : 'lazy' })}
    ${p.placeholder ? placeholderBadge() : ''}
  </div>
  <p class="kind">${esc(p.kind)}<span class="cats"> ${p.categories.map((c) => esc(labels[c] || c)).join(', ')}</span></p>
  <h3>${esc(p.title)}</h3>
  <p>${esc(p.summary)}</p>
  ${p.highlights?.length ? `<ul class="highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
  <a class="card-link" href="${esc(p.url)}">${esc(p.linkLabel || 'View project')}<span class="visually-hidden">: ${esc(p.title)}</span></a>
</li>`;

const frameDemo = `<div class="frame-demo" data-frame-demo>
  <div class="frame-tabs" role="group" aria-label="Preview the example at different screen sizes" hidden>
    <button type="button" data-size="desktop" aria-pressed="true">Desktop</button>
    <button type="button" data-size="tablet" aria-pressed="false">Tablet</button>
    <button type="button" data-size="phone" aria-pressed="false">Phone</button>
  </div>
  <div class="frame" data-size="desktop">
    <div class="frame-bar" aria-hidden="true"><i></i><i></i><i></i><span>yourvenue.co.uk</span></div>
    <div class="mock" aria-label="Example layout for a fictional venue website" role="img">
      <div class="mock-nav"><b>Your Venue</b><span>Menu</span><span>Rooms</span><span>Events</span><em>Book</em></div>
      <div class="mock-hero"><p class="mock-h">Seasonal food, open fires, rooms upstairs.</p><p class="mock-p">Open daily from 12. Dogs welcome in the bar.</p><em>Book a table</em></div>
      <div class="mock-cards"><span>Menu</span><span>Rooms</span><span>Events</span></div>
      <div class="mock-foot"><span>Find us</span><span>Opening hours</span></div>
    </div>
  </div>
  <p class="frame-note">Example layout for a fictional venue. Switch sizes to see it adapt.</p>
</div>`;

export default function pages(ctx) {
  const { digitalPortfolio: pf } = ctx.data;

  const home = {
    path: '',
    nav: 'home',
    title: 'Calz88 Digital — websites that work harder',
    ogTitle: 'Calz88 Digital: Websites. Ideas. Real Results.',
    description: 'Modern websites, clever digital solutions and creative ideas for small businesses, hospitality venues and independent organisations. Based in Yorkshire.',
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      name: 'Calz88 Digital',
      slogan: ctx.config.digital.tagline,
      url: ctx.absolute(''),
      areaServed: 'United Kingdom',
      address: { '@type': 'PostalAddress', addressRegion: 'Yorkshire', addressCountry: 'GB' },
      serviceType: services.map((s) => s.title.replace('&', 'and')),
    },
    body: `
<section class="dg-hero" aria-labelledby="dg-title">
  <div class="wrap dg-hero-grid">
    <div class="dg-hero-copy">
      <p class="dg-tag">${esc(ctx.config.digital.tagline)}</p>
      <h1 id="dg-title" class="dg-headline"><span>Websites</span> <span>that work</span> <span>harder.</span></h1>
      <p class="lede">Modern websites, clever digital solutions and creative ideas brought to life.</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${ctx.link('contact/')}">Start a project</a>
        <a class="btn btn-ghost" href="${ctx.link('portfolio/')}">See the portfolio</a>
      </div>
    </div>
    ${frameDemo}
  </div>
</section>

<section class="section dg-who" aria-labelledby="who-title">
  <div class="wrap">
    <h2 id="who-title" class="measure">For businesses that need their website to pull its weight.</h2>
    <div class="who-grid">
      <div><h3>Small businesses</h3><p>A clear, credible site that answers customers’ questions and makes it easy to get in touch.</p></div>
      <div><h3>Hospitality venues</h3><p>Menus, rooms, events and booking links that are easy to find on a phone, and easy for you to keep current.</p></div>
      <div><h3>Independent organisations</h3><p>Clubs, groups and community projects that need a dependable home online without a big budget or a big agency.</p></div>
    </div>
  </div>
</section>

<section class="section paper" aria-labelledby="svc-title">
  <div class="wrap">
    <div class="split-head"><h2 id="svc-title">Services</h2><a href="${ctx.link('services/')}">Service details</a></div>
    <ul class="svc-list" role="list">
      ${services.map((s) => `<li><a href="${ctx.link('services/#' + s.id)}"><h3>${esc(s.title)}</h3><p>${esc(s.short)}</p></a></li>`).join('')}
    </ul>
  </div>
</section>

<section class="section dg-process" id="process" aria-labelledby="process-title">
  <div class="wrap">
    <h2 id="process-title">How a project runs</h2>
    <ol class="steps">
      ${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ol>
  </div>
</section>

<section class="section dg-work" aria-labelledby="work-title">
  <div class="wrap">
    <div class="split-head"><h2 id="work-title">Recent work</h2><a href="${ctx.link('portfolio/')}">Full portfolio</a></div>
    <ul class="work-grid" role="list">
      ${pf.projects.slice(0, 3).map((p, i) => workCard(ctx, p, pf.categoryLabels, i + 2)).join('')}
    </ul>
  </div>
</section>

${crossPromo(ctx)}

${ctaBand(ctx)}`,
  };

  const servicesPage = {
    path: 'services/',
    nav: 'services',
    title: 'Services — Calz88 Digital',
    description: 'Website design and development, business websites, interactive experiences, maintenance and hosting, technical help and digital creative services.',
    body: `
<header class="page-head"><div class="wrap">
  <h1>Services</h1>
  <p class="lede">Everything needed to get a business online properly, and keep it working once it’s there.</p>
</div></header>
<div class="svc-detail">
  ${services
    .map(
      (s, i) => `<section class="section${i % 2 ? ' paper' : ''}" id="${s.id}" aria-labelledby="${s.id}-t">
    <div class="wrap svc-row">
      <h2 id="${s.id}-t">${esc(s.title)}</h2>
      <div>
        <p class="svc-body">${esc(s.body)}</p>
        <h3>What’s included</h3>
        <ul class="ticks">${s.gets.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
      </div>
    </div>
  </section>`,
    )
    .join('')}
</div>
<section class="section"><div class="wrap">
  <h2 class="measure">Pricing</h2>
  <p class="lede">Every project is different, so prices are quoted after a conversation about what you need. You’ll have the quote in writing before any work starts.</p>
</div></section>
${crossPromo(ctx)}
${ctaBand(ctx)}`,
  };

  const portfolio = {
    path: 'portfolio/',
    nav: 'portfolio',
    title: 'Portfolio — Calz88 Digital',
    description: 'Websites and interactive projects by Calz88 Digital, including travel guides and the Beer Passport on callery.co.uk.',
    body: `
<header class="page-head"><div class="wrap">
  <h1>Portfolio</h1>
  <p class="lede">Websites and interactive projects. Each one is labelled as personal or client work.</p>
</div></header>
<section class="section"><div class="wrap">
  <div class="filter-bar" data-filter-bar="dg-work" hidden role="group" aria-label="Filter projects">
    <button type="button" data-filter="all" aria-pressed="true">All</button>
    ${Object.entries(pf.categoryLabels)
      .filter(([k]) => pf.projects.some((p) => p.categories.includes(k)))
      .map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="false">${esc(v)}</button>`)
      .join('')}
  </div>
  <p class="filter-status" data-filter-status aria-live="polite"></p>
  <ul class="work-grid" id="dg-work" role="list">
    ${pf.projects.map((p, i) => workCard(ctx, p, pf.categoryLabels, i)).join('')}
  </ul>
  <aside class="client-slot">
    <h2>Your project could be next</h2>
    <p>Client case studies will appear here as projects launch. If you’d like to talk about yours, <a href="${ctx.link('contact/')}">start a conversation</a>.</p>
  </aside>
</div></section>`,
  };

  const contact = {
    path: 'contact/',
    nav: 'contact',
    title: 'Start a project — Calz88 Digital',
    description: 'Email Calz88 Digital about your website or digital project.',
    body: `
<header class="page-head"><div class="wrap">
  <h1>Start a project</h1>
  <p class="lede">Tell me a little about your business and what you need, and I’ll reply to arrange a proper conversation.</p>
</div></header>
<section class="section"><div class="wrap contact-grid">
  <div class="email-brief">
    <h2>Send a short email</h2>
    <p>The button opens a new email with a few prompts already in it. A sentence or two on each is plenty:</p>
    <ul class="ticks">
      <li>Your name and business or organisation</li>
      <li>Your current website, if you have one</li>
      <li>What you need: a new site, a redesign, hosting, an interactive feature or technical help</li>
      <li>Any timescale or rough budget you have in mind</li>
    </ul>
    ${emailCTA({
      email: ctx.config.contactEmail,
      subject: 'Calz88 Digital: website enquiry',
      body: 'Name:\nBusiness or organisation:\nCurrent website (if any):\nWhat I need:\nTimescale / rough budget:\n\nAbout the project:\n',
      label: 'Email Calz88 Digital',
    })}
  </div>
  <aside class="next-steps" aria-labelledby="next-title">
    <h2 id="next-title">What happens next</h2>
    <ol>
      <li>You send a short email about your project.</li>
      <li>You get an email reply to arrange a call or meeting.</li>
      <li>After that, a written outline and quote.</li>
    </ol>
    <p class="muted">Looking for aerial photography? That’s handled by <a class="nf-link" href="${ctx.nfLink('quote/')}">Northframe Aerial</a>.</p>
  </aside>
</div></section>`,
  };

  return [home, servicesPage, portfolio, contact];
}

function crossPromo(ctx) {
  return `<aside class="cross-nf" aria-labelledby="xnf-title">
  <div class="wrap cross-nf-inner">
    <div>
      <h2 id="xnf-title">Need aerial photography for your new site?</h2>
      <p>Aerial photos and video are available through <strong>Northframe Aerial</strong>, a separate business in the Calz88 network with its own services, portfolio and booking.</p>
    </div>
    <a class="btn btn-nf" href="${ctx.nfLink()}">Visit Northframe Aerial</a>
  </div>
</aside>`;
}

function ctaBand(ctx) {
  return `<section class="cta-band" aria-labelledby="cta-title">
  <div class="wrap cta-inner">
    <h2 id="cta-title">Ready for a website that earns its keep?</h2>
    <a class="btn btn-primary" href="${ctx.link('contact/')}">Start a project</a>
  </div>
</section>`;
}
