# calz88.co.uk

The calz88 website, including CalzOS (the TV interface) at `/calzos/`.

- `public/` is the whole site, exactly as served.
- `site-src/` is the template and data source for the hub and Calz88 Digital pages (`node build.mjs` writes `site-src/dist/`). Portfolio entries live in `site-src/data/digital-portfolio.json`; screenshots go in `site-src/src/c88/static/media/work/`, then `python3 scripts/optimise-images.py` (or `npm run images`) makes the WebP sizes.
  The source predates Northframe's move to northframe.calz88.co.uk, so copy only the Calz88 Digital pages from `dist/` into `public/`, swapping `href="/northframe/` for `href="https://northframe.calz88.co.uk/`. The hub pages, `_headers`, `_redirects` and `sitemap.xml` in `public/` were updated by hand after the move and are newer than the source.
- `wrangler.jsonc` tells Cloudflare how to serve it (the `calz88` Worker, on calz88.co.uk and www.calz88.co.uk).
- Every push to `main` is deployed by Cloudflare Workers Builds. `_headers` and `_redirects` in `public/` work as before.

This repo only affects calz88.co.uk. callery.co.uk and northframe.calz88.co.uk are separate Workers and aren't touched.
