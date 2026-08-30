"""
Generates the DevSched PWA icon set from the same mark as
src/components/DevSchedIcon.tsx.

Why this exists: the manifest previously pointed three declarations
(192x192, 512x512, 2048x2048) at ONE 2048px file with a transparent
background, and the maskable icon drew its glyph across only 42% of the
canvas — roughly half the maskable safe zone — so launchers rendered a
small mark floating in a white square.
"""
import cairosvg, os

OUT = 'public'
BRAND = '#7f1d1d'
LINE = '#b06a6a'
PAPER = '#ffffff'
INK = '#171216'


def mark(stroke, line, scale=1.0, cx=60.0, cy=60.0):
    """The calendar-grid-with-nodes mark, on a 120x120 viewBox.

    `scale` shrinks the glyph about the canvas centre so the maskable
    variant can sit inside its safe zone without the glyph itself changing.
    """
    t = f'translate({cx - cx * scale},{cy - cy * scale}) scale({scale})'
    return f'''<g transform="{t}">
  <rect x="16" y="24" width="88" height="80" rx="8" stroke="{stroke}" stroke-width="4" fill="none"/>
  <line x1="16" y1="44" x2="104" y2="44" stroke="{stroke}" stroke-width="3"/>
  <line x1="44" y1="44" x2="44" y2="104" stroke="{stroke}" stroke-width="2" opacity="0.4"/>
  <line x1="72" y1="44" x2="72" y2="104" stroke="{stroke}" stroke-width="2" opacity="0.4"/>
  <line x1="16" y1="64" x2="104" y2="64" stroke="{stroke}" stroke-width="2" opacity="0.4"/>
  <line x1="16" y1="84" x2="104" y2="84" stroke="{stroke}" stroke-width="2" opacity="0.4"/>
  <line x1="36" y1="16" x2="36" y2="32" stroke="{stroke}" stroke-width="4" stroke-linecap="round"/>
  <line x1="60" y1="16" x2="60" y2="32" stroke="{stroke}" stroke-width="4" stroke-linecap="round"/>
  <line x1="84" y1="16" x2="84" y2="32" stroke="{stroke}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="30" cy="54" r="5" fill="{stroke}"/>
  <circle cx="58" cy="74" r="5" fill="{stroke}"/>
  <circle cx="90" cy="54" r="5" fill="{stroke}"/>
  <circle cx="58" cy="94" r="5" fill="{stroke}"/>
  <line x1="30" y1="54" x2="58" y2="74" stroke="{line}" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="58" y1="74" x2="90" y2="54" stroke="{line}" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="30" y1="54" x2="58" y2="94" stroke="{line}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
  <line x1="58" y1="94" x2="90" y2="54" stroke="{line}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
</g>'''


def svg(body, bg):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">'
            f'<rect width="120" height="120" fill="{bg}"/>{body}</svg>')


def write(name, doc, size):
    path = os.path.join(OUT, name)
    cairosvg.svg2png(bytestring=doc.encode(), write_to=path,
                     output_width=size, output_height=size)
    print(f'  {name:38s} {size}x{size}  {os.path.getsize(path) // 1024} KB')


# `any` icons — opaque paper ground. A transparent `any` icon inherits
# whatever the launcher or taskbar sits it on, which on a dark launcher
# left a maroon mark on near-black.
for size in (192, 512, 1024):
    write(f'icons/devsched-{size}.png', svg(mark(BRAND, LINE), PAPER), size)

# Apple touch icon — 180x180 is the size iOS actually asks for. The old
# link pointed at the 2048px, 105 KB file for this slot.
write('icons/apple-touch-icon-180.png', svg(mark(BRAND, LINE), PAPER), 180)

# Maskable — full-bleed ground, glyph scaled to 0.72 so it lands inside
# the 80%-diameter safe zone with room for a circular mask. Ink ground so
# the mark holds up when a launcher crops it to a circle or a squircle.
write('icons/devsched-maskable-512.png',
      svg(mark('#f7f8fa', '#c98f8f', scale=0.72), INK), 512)

# Monochrome — for platforms that tint the icon themselves.
write('icons/devsched-mono-512.png',
      svg(mark('#000000', '#000000', scale=0.78), '#ffffff'), 512)
