"""Shared canonical geometry and browser renderer for DevSched platform assets."""
import json
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'src/assets/devsched-mark.svg'
FOREST = '#166534'
CREAM = '#FAF9F5'
INK = '#192A20'
MUTED = '#637064'
ET.register_namespace('', 'http://www.w3.org/2000/svg')


def mark(color=FOREST, scale=1):
    root = ET.parse(str(SOURCE)).getroot()
    glyph = next(node for node in root if node.get('id') == 'devsched-glyph')
    geometry = ET.tostring(glyph, encoding='unicode')
    offset = 60 - 60 * scale
    return '<g color="{}" transform="translate({},{}) scale({})">{}</g>'.format(color, offset, offset, scale, geometry)


def icon_document(background=FOREST, color=CREAM, scale=1):
    ground = '<rect width="120" height="120" fill="{}"/>'.format(background) if background else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{}{}</svg>'.format(ground, mark(color, scale))


def render(jobs):
    subprocess.run(['node', str(ROOT / 'scripts/render-brand.cjs')],
                   input=json.dumps(jobs).encode('utf-8'), cwd=str(ROOT), check=True)
