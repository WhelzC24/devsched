"""
Validates the built manifest against the files it actually points at.

The defect this exists to catch is not visible by reading the manifest: `sizes`
is a declaration the browser trusts without verifying, so three entries can
name three different sizes while pointing at one file, and nothing errors.
"""
import json, os, struct, sys
from urllib.parse import urlsplit
from pwa_assets import validate_icon

DIST = 'dist'
fails, warns = [], []


def png_size(path):
    try:
        with open(path, 'rb') as file:
            head = file.read(33)
        if len(head) < 33 or head[:8] != b'\x89PNG\r\n\x1a\n':
            return None
        return struct.unpack('>II', head[16:24])
    except (OSError, struct.error):
        return None


man = json.load(open(os.path.join(DIST, 'manifest.webmanifest')))

print('icons')
seen_srcs = {}
for icon in man['icons']:
    source = icon.get('src', '')
    path = os.path.join(DIST, urlsplit(source).path.lstrip('/'))
    try:
        declared = tuple(int(value) for value in icon.get('sizes', '').split('x'))
        if len(declared) != 2 or min(declared) <= 0:
            raise ValueError('invalid dimensions')
    except ValueError:
        fails.append(f'{source} has malformed declared dimensions')
        continue
    purpose = icon.get('purpose', 'any')
    problems = validate_icon(path, declared, purpose)
    fails.extend(f'{source}: {problem}' for problem in problems)
    seen_srcs.setdefault(source, []).append(icon['sizes'])
    actual = png_size(path)
    actual_label = f'{actual[0]}x{actual[1]}' if actual else 'invalid or missing PNG'
    print(f"  {'FAIL' if problems else 'ok  '} {source:38s} {actual_label:20s} {purpose}")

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
    p = os.path.join(DIST, urlsplit(m.group(1)).path.lstrip('/'))
    if os.path.exists(p):
        s = png_size(p)
        kb = os.path.getsize(p) // 1024
        good = s == (180, 180)
        print(f"  {'ok ' if good else 'FAIL'} {m.group(1)} {s} {kb} KB")
        if not good:
            fails.append(f'apple-touch-icon is {s}, iOS asks for 180x180')
    else:
        fails.append('apple-touch-icon file missing')
else:
    fails.append('no apple-touch-icon link')

print('\nreferenced browser and launch assets')
from PIL import Image
for tag in re.findall(r'<link\b[^>]*>', html):
    relation = re.search(r'rel="([^"]+)"', tag)
    href = re.search(r'href="([^"]+)"', tag)
    if not relation or relation.group(1) not in ('icon', 'apple-touch-icon', 'apple-touch-startup-image') or not href:
        continue
    reference = href.group(1)
    asset = os.path.join(DIST, urlsplit(reference).path.lstrip('/'))
    try:
        with Image.open(asset) as image:
            image.verify()
        expected = re.search(r'-(\d+)x(\d+)\.png$', urlsplit(reference).path)
        size = re.search(r'sizes="(\d+)x(\d+)"', tag)
        dimensions = expected or size
        if dimensions and png_size(asset) != (int(dimensions.group(1)), int(dimensions.group(2))):
            fails.append(f'referenced asset has incorrect dimensions: {reference}')
        print(f'  ok  {reference}')
    except (OSError, ValueError):
        fails.append(f'referenced asset is missing or malformed: {reference}')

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
