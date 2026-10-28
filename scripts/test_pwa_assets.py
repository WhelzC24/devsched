import os
import tempfile
import unittest
from PIL import Image, ImageDraw
from pwa_assets import validate_icon


class IconValidationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='devsched-icon-test-')
        self.path = os.path.join(self.tmp.name, 'icon.png')

    def tearDown(self):
        self.tmp.cleanup()

    def test_missing_and_malformed_png_report_failures(self):
        self.assertTrue(validate_icon(self.path, (32, 32), 'any'))
        with open(self.path, 'wb') as file:
            file.write(b'not a PNG')
        self.assertTrue(validate_icon(self.path, (32, 32), 'any'))

    def test_declared_dimensions_must_match(self):
        Image.new('RGBA', (16, 16), 'white').save(self.path)
        self.assertTrue(validate_icon(self.path, (32, 32), 'any'))

    def test_ordinary_icon_cannot_hide_transparency_between_sample_points(self):
        icon = Image.new('RGBA', (32, 32), 'white')
        icon.putpixel((11, 13), (0, 0, 0, 0))
        icon.save(self.path)
        self.assertTrue(validate_icon(self.path, (32, 32), 'any'))

    def test_maskable_artwork_must_stay_in_the_center_safe_circle(self):
        icon = Image.new('RGBA', (100, 100), '#166534')
        ImageDraw.Draw(icon).rectangle((15, 15, 85, 85), fill='white')
        icon.save(self.path)
        self.assertTrue(any('safe' in error for error in validate_icon(self.path, (100, 100), 'maskable')))

    def test_monochrome_requires_transparency_and_a_single_ink(self):
        Image.new('RGBA', (32, 32), 'white').save(self.path)
        self.assertTrue(validate_icon(self.path, (32, 32), 'monochrome'))
        icon = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        draw = ImageDraw.Draw(icon)
        draw.rectangle((8, 8, 16, 24), fill='red')
        draw.rectangle((17, 8, 24, 24), fill='blue')
        icon.save(self.path)
        self.assertTrue(validate_icon(self.path, (32, 32), 'monochrome'))

    def test_valid_opaque_maskable_and_alpha_monochrome_icons_pass(self):
        icon = Image.new('RGBA', (100, 100), '#166534')
        ImageDraw.Draw(icon).rectangle((24, 24, 76, 76), fill='white')
        icon.save(self.path)
        self.assertEqual(validate_icon(self.path, (100, 100), 'maskable'), [])
        self.assertEqual(validate_icon(self.path, (100, 100), 'any'), [])
        icon = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        ImageDraw.Draw(icon).rectangle((8, 8, 24, 24), fill='black')
        icon.save(self.path)
        self.assertEqual(validate_icon(self.path, (32, 32), 'monochrome'), [])


if __name__ == '__main__':
    unittest.main()
