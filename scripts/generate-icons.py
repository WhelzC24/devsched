"""Export all platform icon sizes from the canonical DevSched SVG."""
from PIL import Image
from brand_assets import ROOT, icon_document, render

jobs = []
for size in (16, 32, 48, 192, 512, 1024):
    jobs.append({'path': 'public/icons/devsched-{}.png'.format(size), 'svg': icon_document(), 'width': size, 'height': size})
jobs.extend([
    {'path': 'public/icons/apple-touch-icon-180.png', 'svg': icon_document(), 'width': 180, 'height': 180},
    {'path': 'public/icons/devsched-maskable-512.png', 'svg': icon_document(scale=0.82), 'width': 512, 'height': 512},
    {'path': 'public/icons/devsched-mono-512.png', 'svg': icon_document(background=None, color='#000000', scale=0.82), 'width': 512, 'height': 512},
])
render(jobs)
with Image.open(str(ROOT / 'public/icons/devsched-192.png')) as image:
    image.save(str(ROOT / 'public/favicon.ico'), format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
print('public/favicon.ico 16/32/48')
