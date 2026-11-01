"""Generate the existing iOS launch sizes from the canonical Forest mark."""
from brand_assets import mark, render, CREAM, INK, MUTED

TARGETS = [
    ('iphone-se-750x1334.png', 375, 667, 2),
    ('iphone-standard-1170x2532.png', 390, 844, 3),
    ('iphone-pro-1179x2556.png', 393, 852, 3),
    ('iphone-pro-max-1290x2796.png', 430, 932, 3),
    ('ipad-11-1668x2388.png', 834, 1194, 2),
    ('ipad-pro-12-2048x2732.png', 1024, 1366, 2),
]

def build(width, height):
    size = 84 if width < 500 else 120
    top = height * 0.43 - size / 2
    left = (width - size) / 2
    title_size = 26 if width < 500 else 36
    title_y = top + size + 36
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">
      <rect width="{width}" height="{height}" fill="{CREAM}"/>
      <g transform="translate({left},{top}) scale({size / 120})">{mark()}</g>
      <text x="{width / 2}" y="{title_y}" text-anchor="middle" fill="{INK}"
        font-family="Inter, sans-serif" font-weight="600" font-size="{title_size}">DevSched</text>
      <text x="{width / 2}" y="{title_y + 26}" text-anchor="middle" fill="{MUTED}"
        font-family="Inter, sans-serif" font-weight="600" font-size="{11 if width < 500 else 14}" letter-spacing="1">BISU CALAPE CAMPUS</text>
    </svg>'''

render([{'path': 'public/splash/' + name, 'svg': build(width, height), 'width': width * ratio, 'height': height * ratio}
        for name, width, height, ratio in TARGETS])
