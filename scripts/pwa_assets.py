"""Image-level manifest checks shared by the build verifier and regression tests."""
import math
from PIL import Image


def validate_icon(path, declared, purpose):
    errors = []
    try:
        with Image.open(path) as source:
            if source.format != 'PNG':
                return ['icon is not a PNG']
            image = source.convert('RGBA')
    except (OSError, ValueError):
        return ['icon is missing or malformed']
    if image.size != declared:
        errors.append('icon dimensions do not match the manifest declaration')
    alpha = image.getchannel('A').getextrema()
    if purpose in ('any', 'maskable') and alpha != (255, 255):
        errors.append('ordinary and maskable icons must be fully opaque')
    if purpose == 'monochrome':
        if alpha[0] != 0 or alpha[1] == 0:
            errors.append('monochrome icon needs transparent background and visible artwork')
        inks = {pixel[:3] for pixel in image.getdata() if pixel[3] >= 32}
        if len(inks) != 1:
            errors.append('monochrome icon must contain one tintable ink')
    if purpose == 'maskable':
        width, height = image.size
        background = image.getpixel((0, 0))
        extent = []
        for y in range(height):
            for x in range(width):
                pixel = image.getpixel((x, y))
                if sum(abs(pixel[i] - background[i]) for i in range(3)) <= 30:
                    continue
                extent.append((x, y))
                if math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5) > 0.4:
                    errors.append('maskable artwork extends outside the center safe circle')
                    return errors
        if not extent:
            errors.append('maskable icon has no visible artwork')
        elif max(max(x for x, _ in extent) - min(x for x, _ in extent),
                 max(y for _, y in extent) - min(y for _, y in extent)) / max(width, height) < 0.45:
            errors.append('maskable artwork is too small for the safe zone')
    return errors
