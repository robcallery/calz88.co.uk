# calz88.co.uk

The calz88 website, including CalzOS (the TV interface) at `/calzos/`.

- `public/` is the whole site, exactly as served.
- `wrangler.jsonc` tells Cloudflare how to serve it (the `calz88` Worker, on calz88.co.uk and www.calz88.co.uk).
- Every push to `main` is deployed by Cloudflare Workers Builds. `_headers` and `_redirects` in `public/` work as before.

This repo only affects calz88.co.uk. callery.co.uk and northframe.calz88.co.uk are separate Workers and aren't touched.
