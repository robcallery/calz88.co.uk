#!/usr/bin/env python3
"""Same job as optimise-images.mjs, for machines without sharp (needs Pillow).

For each JPG/PNG in src/*/static/media/work/ it writes WebP copies at 800,
1600 and 2400px wide (only sizes smaller than the original, plus the original
width), and records them in media/manifest.json for the build.
"""
import json, os, sys
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = [800, 1600, 2400]
QUALITY = int(os.environ.get('WEBP_QUALITY', '86'))

for static in ('src/northframe/static', 'src/c88/static'):
    static_root = os.path.join(ROOT, static)
    media = os.path.join(static_root, 'media')
    mpath = os.path.join(media, 'manifest.json')
    manifest = json.load(open(mpath)) if os.path.exists(mpath) else {}
    work = os.path.join(media, 'work')
    sources = sorted(os.path.join(d, f) for d, _, fs in os.walk(work) for f in fs if f.lower().endswith(('.jpg', '.jpeg', '.png'))) if os.path.isdir(work) else []
    for src in sources:
        rel = os.path.relpath(src, static_root).replace(os.sep, '/')
        im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
        w, h = im.size
        sizes = [x for x in WIDTHS if x < w] + ([w] if w < WIDTHS[-1] else [])
        variants = []
        for tw in sizes:
            out = os.path.splitext(src)[0] + f'-{tw}.webp'
            if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
                im.resize((tw, round(h * tw / w)), Image.LANCZOS).save(out, 'WEBP', quality=QUALITY, method=6)
            variants.append({'file': os.path.relpath(out, static_root).replace(os.sep, '/'), 'w': tw})
        manifest[rel] = {'width': w, 'height': h, 'variants': variants}
        print(f'  ✓ {rel} ({w}×{h}) → {", ".join(str(v["w"]) for v in variants)}')
    for k in list(manifest):
        if not os.path.exists(os.path.join(static_root, k)):
            del manifest[k]
    if sources or manifest:
        os.makedirs(media, exist_ok=True)
        json.dump(manifest, open(mpath, 'w'), indent=2)
print('Done.')
