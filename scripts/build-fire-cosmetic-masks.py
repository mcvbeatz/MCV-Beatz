"""Build Fire's two color regions at the original atlas resolution.
No generated prototype, resize, erosion, or alpha feathering is used.
Requires Pillow and numpy. Source artwork and animation metadata are immutable.
"""
from pathlib import Path
import hashlib, json
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'src/assets'
path = ASSETS / 'fire-approved.webp'
atlas = Image.open(path).convert('RGBA')
p = np.array(atlas)
f = json.loads((ASSETS / 'fire-approved.json').read_text())['fire']['frames']
r, g, b = [p[:, :, i].astype(float) / 255 for i in range(3)]
hi, lo = np.maximum.reduce([r,g,b]), np.minimum.reduce([r,g,b])
d = hi-lo
h = np.zeros_like(r)
valid = (p[:,:,3]>0) & (d>0)
for channel, expr in [(b,4+(r-g)/np.maximum(d,1e-9)),(g,2+(b-r)/np.maximum(d,1e-9)),(r,((g-b)/np.maximum(d,1e-9))%6)]:
    take = valid & (hi==channel)
    h[take] = expr[take]*60
area = np.zeros_like(valid)
for a in f: area[a['y']:a['y']+a['h'],a['x']:a['x']+a['w']] = True
# All chromatic source pixels belong to the red/yellow flame palette. Circular
# red hues wrap below zero; antialiased dark pixels inherit their source hue.
# Neutral whites/grays have zero chroma and remain byte-identical.
warm_h = np.where(h>180,h-360,h)
# Red edges/outer flames and yellow cores have distinct hue families.
# Only the orange transition (18..32 degrees) shares both colors. This keeps
# yellow interiors unchanged when only red is selected, and vice versa.
t = np.clip((warm_h - 18) / 14,0,1)
yellow = np.round(t*255).astype(np.uint8)
packed = np.zeros((*valid.shape,3),dtype=np.uint8)
active = valid & area
packed[:,:,0][active] = 255-yellow[active]
packed[:,:,1][active] = yellow[active]
# RGB channels are weights, not opacity. Alpha is read only from source art.
Image.fromarray(packed).save(ASSETS/'fire-cosmetic-regions.png',optimize=True)
counts=[]
for i,a in enumerate(f):
    s=np.s_[a['y']:a['y']+a['h'],a['x']:a['x']+a['w']]
    counts.append(dict(frame=i,direction=a['direction'],action=a['action'],pixels=dict(red=int((packed[s][:,:,0]>0).sum()),yellow=int((packed[s][:,:,1]>0).sum()))))
assert atlas.size==(2048,1523) and len(f)==61
assert all(a['pixels']['red'] and a['pixels']['yellow'] for a in counts)
assert np.all(packed.sum(axis=2)[active]==255)
assert not packed[~valid].any()
report=dict(version=2,source='src/assets/fire-approved.webp',sourceSha256=hashlib.sha256(path.read_bytes()).hexdigest(),metadataSha256=hashlib.sha256((ASSETS/'fire-approved.json').read_bytes()).hexdigest(),dimensions=list(atlas.size),frames=len(f),transitionHueDegrees=[18,32],method='Native-pixel red/yellow chromatic weights; no prototype sampling or edge feathering',packing=dict(red='red contribution 0..255',green='yellow contribution 0..255',blue='unused'),outsideSourcePixels=0,uncoveredChromaticPixels=int((valid & area & (packed.sum(axis=2)==0)).sum()),frameCoverage=counts)
(ASSETS/'fire-cosmetic-regions.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='frameCoverage'}))
