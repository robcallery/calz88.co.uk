# calz88.co.uk

One static site, three experiences:

| Experience | URL | Look |
|---|---|---|
| **Calz88** (hub) | `calz88.co.uk/` | Navy/black, electric cyan |
| **Calz88 Digital** | `calz88.co.uk/digital/` | Navy/black, cyan and teal, light reading sections |
| **Northframe Aerial** | `calz88.co.uk/northframe/` | Navy and slate, warm amber, photography-led |

No framework, no dependencies and no server code: `node build.mjs` turns the templates and JSON data into plain HTML in `dist/`. No cookies, forms, analytics or third-party requests.

---

## Quick start

```bash
node build.mjs                # → dist/
npx wrangler pages dev dist   # optional local preview
```

Requires Node 20+. `npm run check` builds and verifies every internal link and image.

---

## Before going live — things only you can supply

1. **Logos.** None were included with the brief, so each brand currently shows a plain text wordmark. Drop your files in and rebuild; they're picked up automatically (`.svg`, `.png` or `.webp`):

   | File | Used for |
   |---|---|
   | `src/c88/static/brand/calz88-logo.svg` | Hub header and footer |
   | `src/c88/static/brand/calz88-digital-logo.svg` | Calz88 Digital header, footer, hub feature panel (the geometric C) |
   | `src/northframe/static/brand/northframe-horizontal.svg` | Northframe header |
   | `src/northframe/static/brand/northframe-stacked.svg` | Northframe footer |

2. **Fonts.** Run `npm run fonts` once on a machine with internet access and commit `src/fonts/`. Until then the site uses system fallback fonts. (Unbounded + Instrument Sans for Calz88; Barlow Condensed + Source Serif 4 for Northframe. All open-licence and self-hosted.)

3. **Photography and screenshots.** Everything marked with a yellow *Placeholder* badge is a stand-in. See "Adding work" below.

4. **Copy marked `EDIT`.** Search the project for `EDIT` — portfolio descriptions for callery.co.uk projects, your About text and retention periods in the privacy notices.

5. **Settings** in `site.config.mjs`: your name, contact email, CAA Operator ID (optional), Northframe's future domain.

---

## Adding work

### Northframe Aerial gallery

1. Put original photos in `src/northframe/static/media/work/`.
2. Run `npm install --no-save sharp` (once) then `npm run images`. This creates 800/1600/2400px WebP versions and records dimensions.
3. Add an entry to `data/northframe-gallery.json`:

```json
{
  "id": "whitby-hotel-2027",
  "type": "photo",
  "title": "Clifftop hotel",
  "location": "Whitby",
  "categories": ["hospitality"],
  "src": "media/work/whitby-hotel.jpg",
  "alt": "Hotel on the clifftop above the harbour at sunset",
  "featured": true
}
```

- **Video, self-hosted:** `"type": "video"`, `"src": "media/work/clip.mp4"`, `"poster": "media/work/clip-poster.jpg"`. Keep clips short and compressed (Cloudflare Pages has a 25 MB per-file limit).
- **Video on YouTube/Vimeo:** `"type": "embed"`, `"embed": "https://www.youtube-nocookie.com/embed/VIDEO_ID"`, `"url": "https://youtu.be/VIDEO_ID"`, plus a `"poster"` image. Nothing loads from YouTube until a visitor presses play.
- `featured: true` puts it on the Northframe home page (six fills the mosaic neatly). Service pages show items matching their category automatically.
- Delete the `ph-…` placeholder entries as real work replaces them.

### Calz88 Digital portfolio

Edit `data/digital-portfolio.json`. Screenshots go in `src/c88/static/media/work/` (run `npm run images` for these too). Set `"placeholder": false` once the image is real, and use `"kind"` to label personal vs client work. Only list client work you have permission to show.

### Hub projects

Edit `data/hub-projects.json`.

---

## Contact

There are no forms. Every contact point is an **Email** button that opens the visitor's own email app, addressed to `hello@callery.co.uk` (set `contactEmail` in `site.config.mjs` to change it). The address is also written out under each button for anyone without an email app set up.

Each brand pre-fills its own subject line, so enquiries stay separated in your inbox and are easy to filter:

| Where | Subject line | Body |
|---|---|---|
| Calz88 → Contact | `Calz88: general enquiry` | — |
| Calz88 Digital → Start a project | `Calz88 Digital: website enquiry` | Prompts for business, current site, needs, timescale |
| Northframe → Request a quote | `Northframe Aerial: quote request` | Prompts for location, service, site type, dates, permission, use |

Tip: create inbox rules on those subjects to file Digital and Northframe enquiries into separate folders.

---

## Deploying to Cloudflare Pages

The site is entirely static, so any of these works.

### Option A — drag and drop (quickest)

1. Run `node build.mjs`.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Upload assets**.
3. Drag in the **`dist`** folder (not the whole project).
4. **Custom domains → Set up a domain** → `calz88.co.uk`.

To update later: rebuild, open the project, **Create deployment**, drag in `dist` again.

### Option B — connected to GitHub (automatic deploys)

1. Push this folder to a GitHub repository.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → choose the repo.
3. Build settings: Framework preset **None**, build command `node build.mjs`, output directory `dist`, environment variable `NODE_VERSION` = `22`.
4. Add `calz88.co.uk` under **Custom domains**.

Every push to `main` then redeploys. Note: a project created by drag and drop can't later be switched to GitHub; you'd create a new Git-connected project and move the domain across.

### Option C — from Terminal

```bash
node build.mjs
npx wrangler pages deploy dist --project-name calz88
```

### What's configured for you

- `dist/_headers`: security headers (strict Content Security Policy, no framing) and long-term caching for fingerprinted assets.
- `dist/_redirects`: `/aerial`, `/drone` → Northframe, `/web` → Calz88 Digital.
- `dist/sitemap.xml` and `robots.txt`; `404.html`.
- Per-page titles, descriptions, canonical URLs, Open Graph tags and structured data, separate for each brand.

---

## Moving Northframe to its own domain later

Northframe is built from its own templates, styles, fonts and data, and every internal link is relative to its base path, so it moves without code changes:

1. Set `northframe.standaloneOrigin` in `site.config.mjs` to the new domain.
2. Run `node build.mjs --target=northframe` and deploy `dist-northframe` as a second Pages project (drag and drop works), or create a Git-connected project with that build command and output directory.
3. Attach the new domain to that project.
4. In the calz88.co.uk project, redirect the old section — add to `build.mjs`'s `_redirects` output:
   ```
   /northframe/* https://YOUR-NEW-DOMAIN/:splat 301
   ```
   and point the hub's Northframe links at the new domain (`nfLink` in `build.mjs`).

The standalone build drops the "part of the Calz88 network" strip and links back to calz88.co.uk with absolute URLs.

---

## Project layout

```
site.config.mjs          Names, contact settings, Northframe facts
build.mjs                The build (no dependencies)
data/                    Portfolio and project data, one file per brand
src/components.mjs       Shared pieces: <head>, nav, logos, images, email buttons
src/shared/              Base CSS (reset, accessibility) + site.js
src/c88/                 Calz88 core styles, shell and static files
src/hub/                 Hub pages and styles
src/digital/             Calz88 Digital pages and styles
src/northframe/          Northframe pages, styles and static files (self-contained)
src/fonts/               Self-hosted fonts (npm run fonts)
scripts/                 Fonts, image optimiser, placeholders, link checker
```

## Accessibility and standards

Skip links, visible focus, `aria-current` navigation, keyboard-operable gallery viewer (arrow keys, Escape), reduced-motion support, and layouts tested at phone, tablet and desktop widths. Northframe's credentials are rendered from `site.config.mjs` only — add nothing there that isn't held.
