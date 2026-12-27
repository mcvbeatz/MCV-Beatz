"""Remove reviewed enclosed sheet-background gaps, never all white pixels.

The native-coordinate seed/bounds manifest was checked against the approved
artwork. Flooding is confined to each small region, so nearby eyes, weapons,
white-hot cores and effect highlights cannot be swept away. Atlas packing,
frame metadata and all remaining RGB/alpha values stay unchanged.
Run after extract-approved-bases.py. Requires Pillow, numpy and scipy.
"""
from pathlib import Path
import hashlib, json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / 'art-source/base-approved/background-gaps.json'

def clean_gaps(element, atlas, frames):
    entries = json.loads(SPEC.read_text())['elements'].get(element, [])
    pixels = np.array(atlas.convert('RGBA'))
    changed = np.zeros(pixels.shape[:2], dtype=bool)
    for entry in entries:
        f = frames[entry['frame']]
        view = pixels[f['y']:f['y']+f['h'], f['x']:f['x']+f['w']]
        rgb = view[:, :, :3].astype(np.int16)
        eligible = (rgb.min(2) >= entry['minimum']) & (rgb.max(2)-rgb.min(2) <= entry['chroma']) & (view[:, :, 3] > 0)
        x0,y0,x1,y1 = entry['bounds']
        bounded = np.zeros(eligible.shape, dtype=bool)
        bounded[y0:y1,x0:x1] = eligible[y0:y1,x0:x1]
        x,y = entry['seed']
        if not bounded[y,x]: continue  # Idempotent on an already-cleaned atlas.
        seed = np.zeros(eligible.shape, dtype=bool); seed[y,x] = True
        gap = ndimage.binary_propagation(seed, mask=bounded)
        changed[f['y']:f['y']+f['h'], f['x']:f['x']+f['w']] |= gap
        view[gap] = 0
    return Image.fromarray(pixels), changed

if __name__ == '__main__':
    for element in sys.argv[1:] or ['water','fire','dark']:
        path = ROOT / f'src/assets/{element}-approved.webp'
        original = Image.open(path).convert('RGBA')
        frames = json.loads(path.with_suffix('.json').read_text())[element]['frames']
        cleaned, changed = clean_gaps(element, original, frames)
        cleaned.save(path, lossless=True, exact=True)
        print(element, 'background pixels removed:', int(changed.sum()))
