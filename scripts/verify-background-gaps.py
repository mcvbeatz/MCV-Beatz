"""Verify every retained native RGBA byte and all 61 frame coordinates.
Canvas readback premultiplies colors, so native-byte verification belongs here;
Playwright separately checks browser transparency and rendering.
"""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
audit=json.loads((ROOT/'art-source/base-approved/cleanup/audit.json').read_text())
for element,record in audit.items():
    clean=np.array(Image.open(ROOT/f'src/assets/{element}-approved.webp').convert('RGBA'))
    removed=np.array(Image.open(ROOT/f'art-source/base-approved/cleanup/{element}-removed.png').convert('RGBA'))
    assert clean.shape==removed.shape
    selected=removed[:,:,3]>0
    assert selected.sum()==record['removedPixels']
    assert not clean[selected].any(), element+' retained background'
    original=clean.copy();original[selected]=removed[selected]
    assert hashlib.sha256(original.tobytes()).hexdigest()==record['originalRgbaSha256'], element+' changed retained artwork'
    assert hashlib.sha256(clean.tobytes()).hexdigest()==record['cleanedRgbaSha256']
    metadata=(ROOT/f'src/assets/{element}-approved.json').read_bytes()
    assert hashlib.sha256(metadata).hexdigest()==record['metadataSha256']
    frames=json.loads(metadata)[element]['frames']
    assert len(frames)==61
    for i,x0,y0,x1,y1 in record['protectedEyesAndHighlights']:
        f=frames[i]
        assert not selected[f['y']+y0:f['y']+y1,f['x']+x0:f['x']+x1].any(), element+' removed protected detail'
    assert [clean.shape[1],clean.shape[0]]==record['dimensions']
    print(element, 'PASS:',record['removedPixels'],'background pixels removed; all other RGBA bytes and anchors identical')
