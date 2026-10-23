"""
Validates the built manifest against the files it actually points at.

The defect this exists to catch is not visible by reading the manifest: `sizes`
is a declaration the browser trusts without verifying, so three entries can
name three different sizes while pointing at one file, and nothing errors.
"""
import json, os, struct, sys

DIST = 'dist'
fails, warns = [], []


def png_size(path):
    with open(path, 'rb') as f:
        head = f.read(33)
    if head[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', head[16:24])


def opaque(path):
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    px = im.load()
    return all(px[x, y][3] == 255 for x, y in
               [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, h // 2)])


def content_extent(path):
    """Fraction of the canvas the artwork spans, measured against the corner colour."""
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    W, H = im.size
    px = im.load()
    bg = px[0, 0]
    minx, miny, maxx, maxy = W, H, 0, 0
    step = max(1, W // 300)
    for x in range(0, W, step):
        for y in range(0, H, step):
            p = px[x, y]
            if abs(p[0] - bg[0]) + abs(p[1] - bg[1]) + abs(p[2] - bg[2]) > 30 or p[3] != bg[3]:
                minx, miny = min(minx, x), min(miny, y)
                maxx, maxy = max(maxx, x), max(maxy, y)
    if maxx <= minx:
        return 0.0
    return max((maxx - minx) / W, (maxy - miny) / H)


man = json.load(open(os.path.join(DIST, 'manifest.webmanifest')))

print('icons')
seen_srcs = {}
for icon in man['icons']:
    rel = icon['src'].lstrip('/')
    path = os.path.join(DIST, rel)
    if not os.path.exists(path):
        fails.append(f"missing file: {icon['src']}")
        continue
    declared = tuple(int(v) for v in icon['sizes'].split('x'))
    actual = png_size(path)
    purpose = icon.get('purpose', 'any')
    ok = declared == actual
    if not ok:
        fails.append(f"{icon['src']} declares {icon['sizes']} but is {actual[0]}x{actual[1]}")
    seen_srcs.setdefault(icon['src'], []).append(icon['sizes'])

    note = ''
    if purpose == 'any':
        if not opaque(path):
            fails.append(f"{icon['src']} is purpose=any but has transparency")
        else:
            note = ' · opaque'
    if purpose == 'maskable':
        ext = content_extent(path)
        # The maskable safe zone is the centre circle at 80% of the canvas. A
        # square glyph inscribed in that circle spans 80/sqrt(2) = 56.6%, so
        # anything close to that is filling the zone; well under it means the
        # launcher will render a small mark floating in a large field.
        note = f' · artwork spans {ext*100:.0f}% (target ~50-57%)'
        if ext < 0.45:
            fails.append(f"{icon['src']} artwork spans only {ext*100:.0f}% — under the safe zone")
        if not opaque(path):
            fails.append(f"{icon['src']} is maskable but not full-bleed opaque")
    kb = os.path.getsize(path) // 1024
    print(f"  {'ok ' if ok else 'FAIL'} {icon['src']:38s} {actual[0]}x{actual[1]:<5} {purpose:10s} {kb:>4} KB{note}")

for src, sizes in seen_srcs.items():
    if len(sizes) > 1:
        fails.append(f"{src} is declared at multiple sizes {sizes} — one file cannot be all of them")

print('\nrequired manifest fields')
for field in ('name', 'short_name', 'start_url', 'display', 'icons', 'theme_color', 'background_color', 'id', 'scope'):
    present = field in man and man[field] not in (None, '', [])
    print(f"  {'ok ' if present else 'FAIL'} {field}")
    if not present:
        fails.append(f'manifest missing {field}')

if man.get('display') not in ('standalone', 'fullscreen', 'minimal-ui'):
    fails.append(f"display={man.get('display')} is not installable")

print('\ntheme-color agreement (manifest vs index.html)')
html = open(os.path.join(DIST, 'index.html'), encoding='utf-8').read()
import re
metas = set(re.findall(r'<meta name="theme-color" content="([^"]+)"', html))
print(f"  manifest: {man['theme_color']}   index.html: {sorted(metas)}")
if not metas or any(m.lower() != man['theme_color'].lower() for m in metas):
    warns.append(f"index.html theme-color {sorted(metas)} differs from manifest {man['theme_color']}")

print('\napple-touch-icon')
m = re.search(r'<link rel="apple-touch-icon"[^>]*href="([^"]+)"', html)
if m:
    p = os.path.join(DIST, m.group(1).lstrip('/'))
    if os.path.exists(p):
        s = png_size(p)
        kb = os.path.getsize(p) // 1024
        good = s == (180, 180)
        print(f"  {'ok ' if good else 'warn'} {m.group(1)} {s[0]}x{s[1]} {kb} KB")
        if not good:
            warns.append(f'apple-touch-icon is {s[0]}x{s[1]}, iOS asks for 180x180')
    else:
        fails.append('apple-touch-icon file missing')
else:
    fails.append('no apple-touch-icon link')

print('\nservice worker')
for f, label in [('sw.js', 'service worker'), ('manifest.webmanifest', 'manifest')]:
    ok = os.path.exists(os.path.join(DIST, f))
    print(f"  {'ok ' if ok else 'FAIL'} {f}")
    if not ok:
        fails.append(f'{label} not emitted')
sw = open(os.path.join(DIST, 'sw.js'), encoding='utf-8').read()
push_sw = open(os.path.join(DIST, 'push-sw.js'), encoding='utf-8').read()
for recovery_file in ['api/pwa-recovery.html', 'api/pwa-recovery.js']:
    if not os.path.exists(os.path.join(DIST, recovery_file)):
        fails.append(f'network verification asset not emitted: {recovery_file}')
    if recovery_file in sw:
        fails.append(f'network verification asset must not be precached: {recovery_file}')
if not re.search(r'denylist:\s*\[/\^\\/api/', sw):
    fails.append('service worker must exclude /api verification navigations')
for needle, label in [('precacheAndRoute', 'precache manifest'),
                      ('NavigationRoute', 'navigation fallback'),
                      ('push-sw.js', 'push handler import')]:
    ok = needle in sw
    print(f"  {'ok ' if ok else 'FAIL'} {label}")
    if not ok:
        fails.append(f'sw.js missing {label}')

if 'NetworkFirst' in sw:
    fails.append('sw.js runtime-caches authenticated API responses')
else:
    print('  ok  no authenticated API runtime cache')

if "caches.delete('api-cache')" not in push_sw and 'caches.delete("api-cache")' not in push_sw:
    fails.append('sw.js does not purge the legacy authenticated API cache')
else:
    print('  ok  legacy authenticated API cache purge')

print('\noffline route')
print(f"  {'ok ' if os.path.exists(os.path.join(DIST,'index.html')) else 'FAIL'} index.html present for navigateFallback")

print()
for w in warns:
    print('WARN:', w)
for f in fails:
    print('FAIL:', f)
print(f"\n{'PWA checks passed.' if not fails else str(len(fails)) + ' failure(s).'}")
sys.exit(1 if fails else 0)
