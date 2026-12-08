#!/usr/bin/env python3
"""
Northframe Aerial logo → SVG, redrawn from the supplied artwork and coloured
with the Northframe site palette.

Outputs (src/northframe/static/brand/):
  northframe-stacked.svg / -horizontal.svg       for dark backgrounds (site header/footer)
  northframe-stacked-light.svg / -horizontal-light.svg   for light backgrounds, print, documents
  northframe-icon.svg                             drone/aperture symbol only (dark tile, favicon)
  northframe-icon-light.svg                       symbol only, transparent, for light backgrounds

Lettering is converted to outlines (Poppins, SIL Open Font License), so the
files need no fonts installed. Requires: pip install fonttools
"""
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src/northframe/static/brand')
os.makedirs(OUT, exist_ok=True)
FONT_DIR = '/usr/share/fonts/truetype/google-fonts'

# Northframe palette (matches src/northframe/northframe.css)
NAVY, SLATE, SLATE_2, AMBER, MIST, WHITE = '#14202e', '#4f5d6b', '#8b99a6', '#e3a23b', '#e7ebee', '#ffffff'

THEMES = {
    'light': dict(ink=NAVY, blade=SLATE, sun=AMBER, sky=WHITE, gap=WHITE, sub=SLATE, water=NAVY, peak=NAVY),
    'dark':  dict(ink=MIST, blade=SLATE_2, sun=AMBER, sky=MIST, gap=None, sub=AMBER, water=NAVY, peak=NAVY),
}

f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')

# ── Symbol, drawn in a 700 × 620 box centred on the aperture ──────────────
CX, CY = 350, 312
R_AP = 166          # aperture radius
GAP = 11            # clear ring between arms and aperture
ROTORS = [(113, 104), (587, 104), (113, 520), (587, 520)]
ROTOR_R, ROTOR_W, HUB_R = 88, 22, 27

def pt(a, r, cx=0, cy=0):
    return cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))

def rotor_arc(cx, cy):
    phi = math.degrees(math.atan2(CY - cy, CX - cx))   # direction of the aperture
    a1, a2 = phi + 45, phi + 315                       # leave the quadrant facing it open
    x1, y1 = pt(a1, ROTOR_R, cx, cy); x2, y2 = pt(a2, ROTOR_R, cx, cy)
    return f'M{f(x1)} {f(y1)}A{ROTOR_R} {ROTOR_R} 0 1 1 {f(x2)} {f(y2)}'

def arm(cx, cy):
    ux, uy = CX - cx, CY - cy
    L = math.hypot(ux, uy); ux, uy = ux / L, uy / L
    nx, ny = -uy, ux
    P = lambda t, w: (cx + ux * t + nx * w, cy + uy * t + ny * w)
    t0, t1 = 34, L - R_AP + 16
    a, b = P(t0, -12), P(t0, 12)
    c, d = P(t1, 62), P(t1, -62)
    qc1, qc2 = P(t1 - 30, 16), P(t1 - 30, -16)
    return (f'M{f(a[0])} {f(a[1])}L{f(b[0])} {f(b[1])}Q{f(qc1[0])} {f(qc1[1])} {f(c[0])} {f(c[1])}'
            f'L{f(d[0])} {f(d[1])}Q{f(qc2[0])} {f(qc2[1])} {f(a[0])} {f(a[1])}Z')

def hexagon(ri=98, rot=-75):
    """Aperture opening: six blade edges tangent to a circle of radius ri."""
    normals = [rot + k * 60 for k in range(6)]
    def line(a):  # p·u = ri  → point + direction
        ux, uy = math.cos(math.radians(a)), math.sin(math.radians(a))
        return (ux * ri, uy * ri), (-uy, ux)
    def meet(l1, l2):
        (p1, d1), (p2, d2) = l1, l2
        den = d1[0] * d2[1] - d1[1] * d2[0]
        t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den
        return p1[0] + d1[0] * t, p1[1] + d1[1] * t
    lines = [line(a) for a in normals]
    verts = [meet(lines[k], lines[(k + 1) % 6]) for k in range(6)]
    return lines, verts

def symbol(th, with_tile=False):
    lines, verts = hexagon()
    hexpts = ' '.join(f'{f(CX + x)},{f(CY + y)}' for x, y in verts)
    # Blade edges: each hexagon side carried on out to the rim
    blades = ''
    for k in range(6):
        (vx, vy) = verts[k - 1]
        (wx, wy) = verts[k]
        dx, dy = wx - vx, wy - vy
        n = math.hypot(dx, dy); dx, dy = dx / n, dy / n
        ex, ey = wx + dx * 260, wy + dy * 260
        blades += f'<path d="M{f(CX + vx)} {f(CY + vy)}L{f(CX + ex)} {f(CY + ey)}"/>'
    gap_col = th['gap'] or 'none'
    out = []
    if with_tile:
        out.append(f'<rect x="-40" y="-60" width="780" height="740" rx="150" fill="{NAVY}"/>')
    out.append('<defs>'
               f'<mask id="nf-arms"><rect x="-50" y="-50" width="800" height="720" fill="#fff"/><circle cx="{CX}" cy="{CY}" r="{R_AP + GAP}" fill="#000"/></mask>'
               f'<clipPath id="nf-ap"><circle cx="{CX}" cy="{CY}" r="{R_AP}"/></clipPath>'
               f'<clipPath id="nf-hex"><polygon points="{hexpts}"/></clipPath>'
               '</defs>')
    # rotors, hubs, arms
    out.append(f'<g fill="none" stroke="{th["ink"]}" stroke-width="{ROTOR_W}">' +
               ''.join(f'<path d="{rotor_arc(x, y)}"/>' for x, y in ROTORS) + '</g>')
    out.append(f'<g fill="{th["ink"]}">' + ''.join(f'<circle cx="{x}" cy="{y}" r="{HUB_R}"/>' for x, y in ROTORS) +
               f'<g mask="url(#nf-arms)">' + ''.join(f'<path d="{arm(x, y)}"/>' for x, y in ROTORS) + '</g></g>')
    # aperture
    out.append(f'<circle cx="{CX}" cy="{CY}" r="{R_AP}" fill="{th["blade"]}"/>')
    # scene inside the opening
    sx, sy = CX, CY
    mountains = (f'M{sx-118} {sy+50}L{sx-70} {sy+2}L{sx-50} {sy+20}L{sx-6} {sy-32}L{sx+38} {sy+12}L{sx+56} {sy-2}L{sx+120} {sy+50}Z')
    out.append(f'<g clip-path="url(#nf-hex)">'
               f'<rect x="{CX-140}" y="{CY-140}" width="280" height="280" fill="{th["sky"]}"/>'
               f'<circle cx="{sx+2}" cy="{sy-36}" r="48" fill="{th["sun"]}"/>'
               f'<path d="{mountains}" fill="{th["peak"]}" stroke="{th["sky"]}" stroke-width="6" stroke-linejoin="round"/>'
               f'<rect x="{CX-140}" y="{sy+50}" width="280" height="120" fill="{th["water"]}"/>'
               '</g>')
    # blade divisions (cut in the background colour, or as transparent gaps on dark)
    if th['gap']:
        out.append(f'<g clip-path="url(#nf-ap)" stroke="{gap_col}" stroke-width="9" stroke-linecap="square">{blades}</g>'
                   f'<path clip-path="url(#nf-hex)" d="M{CX-140} {sy+50}H{CX+140}" stroke="{gap_col}" stroke-width="6"/>')
    else:
        # dark version: separate blades with the page colour so they read on navy
        out.append(f'<g clip-path="url(#nf-ap)" stroke="{NAVY}" stroke-width="9" stroke-linecap="square">{blades}</g>'
                   f'<path clip-path="url(#nf-hex)" d="M{CX-140} {sy+50}H{CX+140}" stroke="{MIST}" stroke-width="6"/>')
    return ''.join(out)

# ── Lettering → outlines ──────────────────────────────────────────────────
def text_path(text, font_file, size, x, baseline, tracking=0, anchor='start'):
    font = TTFont(os.path.join(FONT_DIR, font_file))
    gs = font.getGlyphSet(); cmap = font.getBestCmap(); upm = font['head'].unitsPerEm
    hmtx = font['hmtx']; s = size / upm
    names = [cmap[ord(c)] for c in text]
    width = sum(hmtx[n][0] * s for n in names) + tracking * (len(text) - 1)
    if anchor == 'middle': x -= width / 2
    pen = SVGPathPen(gs)
    cur = x
    for n in names:
        tp = TransformPen(pen, (s, 0, 0, -s, cur, baseline))
        gs[n].draw(tp)
        cur += hmtx[n][0] * s + tracking
    return pen.getCommands(), width

def lockup(theme, layout):
    th = THEMES[theme]
    if layout == 'stacked':
        W = 1180
        main, _ = text_path('NORTHFRAME', 'Poppins-Bold.ttf', 168, W / 2, 820, tracking=4, anchor='middle')
        sub, _ = text_path('AERIAL', 'Poppins-Regular.ttf', 92, W / 2, 950, tracking=70, anchor='middle')
        body = (f'<g transform="translate({(W - 700) / 2} 0)">{symbol(th)}</g>'
                f'<path d="{main}" fill="{th["ink"]}"/><path d="{sub}" fill="{th["sub"]}"/>')
        vb = f'0 -20 {W} 1000'
        size = (W, 1000)
    else:  # horizontal: symbol left, two-line name right
        scale = 0.56
        main, mw = text_path('NORTHFRAME', 'Poppins-Bold.ttf', 150, 450, 178, tracking=3)
        sub, sw = text_path('AERIAL', 'Poppins-Regular.ttf', 76, 452, 296, tracking=56)
        W = int(450 + max(mw, sw) + 10)
        body = (f'<g transform="translate(0 0) scale({scale})">{symbol(th)}</g>'
                f'<path d="{main}" fill="{th["ink"]}"/><path d="{sub}" fill="{th["sub"]}"/>')
        vb = f'0 -12 {W} 372'
        size = (W, 372)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{size[0]}" height="{size[1]}" role="img" aria-labelledby="t">'
            f'<title id="t">Northframe Aerial</title>{body}</svg>\n')

def icon(theme, tile):
    th = THEMES[theme]
    vb = '-40 -60 780 740' if tile else '0 -6 700 632'
    w, h = (780, 740) if tile else (700, 632)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="{h}" role="img" aria-labelledby="t">'
            f'<title id="t">Northframe Aerial</title>{symbol(th, with_tile=tile)}</svg>\n')

files = {
    'northframe-stacked.svg': lockup('dark', 'stacked'),
    'northframe-horizontal.svg': lockup('dark', 'horizontal'),
    'northframe-stacked-light.svg': lockup('light', 'stacked'),
    'northframe-horizontal-light.svg': lockup('light', 'horizontal'),
    'northframe-icon.svg': icon('dark', True),
    'northframe-icon-light.svg': icon('light', False),
}
for name, svg in files.items():
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(svg)
print('Written:', ', '.join(files))
