"""
Generates the iOS launch images referenced by the `apple-touch-startup-image`
links in index.html.

iOS shows these before any of the app's own CSS has run, so they are the very
first frame of the product. They previously painted the old warm cream canvas
(#f7f7f5); against the new cool paper (#f1f2f4) and ink chrome that reads as a
colour shift at launch. Regenerated here on the redesigned canvas, carrying
the same ruled grid the app draws behind every screen.
"""
import cairosvg, os

OUT = 'public/splash'
PAPER = '#f1f2f4'
BRAND = '#7f1d1d'
LINE = '#b06a6a'
INK = '#14161a'
MUTED = '#656c79'
RULE = 'rgba(20,22,26,0.045)'

# (filename, css width, css height) — the logical sizes the media queries in
# index.html match on, rendered at the device pixel ratio in the filename.
TARGETS = [
    ('iphone-se-750x1334.png', 375, 667, 2),
    ('iphone-standard-1170x2532.png', 390, 844, 3),
    ('iphone-pro-1179x2556.png', 393, 852, 3),
    ('iphone-pro-max-1290x2796.png', 430, 932, 3),
    ('ipad-11-1668x2388.png', 834, 1194, 2),
    ('ipad-pro-12-2048x2732.png', 1024, 1366, 2),
]

MARK = '''<g transform="translate({tx},{ty}) scale({s})">
  <rect x="16" y="24" width="88" height="80" rx="8" stroke="{b}" stroke-width="4" fill="none"/>
  <line x1="16" y1="44" x2="104" y2="44" stroke="{b}" stroke-width="3"/>
  <line x1="44" y1="44" x2="44" y2="104" stroke="{b}" stroke-width="2" opacity="0.4"/>
  <line x1="72" y1="44" x2="72" y2="104" stroke="{b}" stroke-width="2" opacity="0.4"/>
  <line x1="16" y1="64" x2="104" y2="64" stroke="{b}" stroke-width="2" opacity="0.4"/>
  <line x1="16" y1="84" x2="104" y2="84" stroke="{b}" stroke-width="2" opacity="0.4"/>
  <line x1="36" y1="16" x2="36" y2="32" stroke="{b}" stroke-width="4" stroke-linecap="round"/>
  <line x1="60" y1="16" x2="60" y2="32" stroke="{b}" stroke-width="4" stroke-linecap="round"/>
  <line x1="84" y1="16" x2="84" y2="32" stroke="{b}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="30" cy="54" r="5" fill="{b}"/>
  <circle cx="58" cy="74" r="5" fill="{b}"/>
  <circle cx="90" cy="54" r="5" fill="{b}"/>
  <circle cx="58" cy="94" r="5" fill="{b}"/>
  <line x1="30" y1="54" x2="58" y2="74" stroke="{l}" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="58" y1="74" x2="90" y2="54" stroke="{l}" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="30" y1="54" x2="58" y2="94" stroke="{l}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
  <line x1="58" y1="94" x2="90" y2="54" stroke="{l}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
</g>'''


def build(w, h):
    mark_px = 84 if w < 500 else 120
    s = mark_px / 120
    # Optical centre: the mark and wordmark sit slightly above true centre so
    # the composition doesn't look like it's sliding off the bottom.
    cy = h * 0.44
    tx = (w - mark_px) / 2
    ty = cy - mark_px / 2

    title_size = 26 if w < 500 else 36
    sub_size = 11 if w < 500 else 14
    title_y = ty + mark_px + (36 if w < 500 else 48)
    sub_y = title_y + (20 if w < 500 else 26)

    # The ruled grid, drawn only in the upper band and faded by a mask so it
    # frames the mark rather than filling the screen.
    gap = 32 if w < 500 else 44

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.7" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="gridmask"><rect width="{w}" height="{h}" fill="url(#fade)"/></mask>
    <pattern id="grid" width="{gap}" height="{gap}" patternUnits="userSpaceOnUse">
      <path d="M {gap} 0 L 0 0 0 {gap}" fill="none" stroke="{RULE}" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="{w}" height="{h}" fill="{PAPER}"/>
  <rect width="{w}" height="{h}" fill="url(#grid)" mask="url(#gridmask)"/>
  {MARK.format(tx=tx, ty=ty, s=s, b=BRAND, l=LINE)}
  <text x="{w/2}" y="{title_y}" text-anchor="middle" fill="{INK}"
        font-family="Archivo SemiBold, Archivo, sans-serif" font-weight="700"
        font-size="{title_size}" letter-spacing="{-title_size*0.015:.2f}">DevSched</text>
  <text x="{w/2}" y="{sub_y}" text-anchor="middle" fill="{MUTED}"
        font-family="Archivo SemiBold, Archivo, sans-serif" font-weight="600"
        font-size="{sub_size}" letter-spacing="{sub_size*0.08:.2f}">BISU CALAPE CAMPUS</text>
</svg>'''


for name, w, h, dpr in TARGETS:
    path = os.path.join(OUT, name)
    cairosvg.svg2png(bytestring=build(w, h).encode(), write_to=path,
                     output_width=w * dpr, output_height=h * dpr)
    print(f'  {name:34s} {w*dpr}x{h*dpr}  {os.path.getsize(path)//1024} KB')
