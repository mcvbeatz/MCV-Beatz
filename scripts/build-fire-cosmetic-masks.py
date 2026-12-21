"""Refine supplied Fire prototypes against the immutable production atlas.
Requires Pillow, numpy, scipy. No source atlas/metadata writes.
"""
from pathlib import Path
import hashlib, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'src/assets'
SOURCE = ROOT / 'art-source/fire-cosmetic-prototypes'
REVIEW = ROOT / 'docs/review/fire-cosmetics'
REVIEW.mkdir(parents=True, exist_ok=True)
path = ASSETS / 'fire-approved.webp'
atlas = Image.open(path).convert('RGBA')
pixels = np.asarray(atlas)
frames = json.loads((ASSETS / 'fire-approved.json').read_text())['fire']['frames']
assert atlas.size == (2048, 1523) and len(frames) == 61
masks, reports = [], []
for p in sorted(SOURCE.glob('*.png')):
    im = Image.open(p).convert('RGBA')
    data = np.asarray(im.resize(atlas.size, Image.Resampling.LANCZOS))
    # Reject low-alpha residue and non-white image details in the prototypes.
    white = (data[:, :, 3] > 180) & (data[:, :, :3].min(2) > 170)
    reports.append(dict(file=p.name, size=list(im.size), sha256=hashlib.sha256(p.read_bytes()).hexdigest(),
                        outsideSourceRatio=float((white & (pixels[:, :, 3] < 20)).sum() / max(1, white.sum()))))
    masks.append(white)
head, core, weapon, displaced_outfit = masks
# The outfit prototype establishes a whole-body region, but its generated
# boundaries drift (including onto faces). Reconstruct that region from the
# aligned core silhouette minus the supplied head silhouette; do not warp art.
head_region = nd.binary_fill_holes(nd.binary_closing(head, iterations=1))
body = core & ~head_region
face = core & head_region
# Filled core excludes eye holes from the hair category without coloring eyes.
crest = head & ~nd.binary_fill_holes(core)
# Back-facing head cores are flame crest, not exposed face/skin.
for f in frames:
    if f['direction'] == 'back':
        sl = np.s_[f['y']:f['y']+f['h'], f['x']:f['x']+f['w']]
        crest[sl] |= face[sl]
        face[sl] = False
regions = [body, face, crest, weapon & ~nd.binary_dilation(head | core, iterations=1)]
labels = np.zeros(pixels.shape[:2], dtype=np.uint8)
weights = np.zeros_like(labels)
valid = pixels[:, :, 3] > 0
frame_area = np.zeros_like(valid)
for f in frames:
    frame_area[f['y']:f['y']+f['h'], f['x']:f['x']+f['w']] = True
for i, mask in enumerate(regions, 1):
    mask = mask & valid & frame_area & (labels == 0)
    # Half-strength one-pixel inner edge keeps original outlines and highlights.
    weight = np.minimum(1, nd.distance_transform_edt(mask) / 2)
    labels[mask] = i
    weights[mask] = np.round(weight[mask] * 255).astype(np.uint8)
# Opaque RGB packing avoids browser premultiplied-alpha loss of channel data.
packed = np.zeros((*labels.shape, 3), dtype=np.uint8)
packed[:, :, 0], packed[:, :, 1] = labels, weights
Image.fromarray(packed).save(ASSETS / 'fire-cosmetic-regions.png', optimize=True)
counts = []
contact = Image.new('RGB', (1200, 11*230), '#11383c')
colors = np.array([[0,0,0], [80,160,235], [208,150,105], [180,90,240], [70,220,155]], dtype=np.uint8)
for i, f in enumerate(frames):
    x,y,w,h = [f[k] for k in ('x','y','w','h')]
    region = labels[y:y+h,x:x+w]
    counts.append({ 'frame': i, 'direction': f['direction'], 'action': f['action'],
                    'pixels': {name:int((region == k).sum()) for k,name in enumerate(['outfit','skin','hair','weapon'], 1)} })
    crop = pixels[y:y+h,x:x+w].copy()
    marked = region > 0
    crop[marked,:3] = (crop[marked,:3] * .3 + colors[region[marked]] * .7).astype(np.uint8)
    pic = Image.fromarray(crop); pic.thumbnail((188, 200))
    bx,by = (i%6)*200,(i//6)*230
    contact.paste(pic,(bx+(200-pic.width)//2,by+200-pic.height),pic)
    ImageDraw.Draw(contact).text((bx+5,by+205),f'{i}: {f["direction"]} {f["action"]}',fill='#ffe4a2')
contact.save(REVIEW / 'all-61-mask-regions.jpg', quality=90)
assert not ((labels > 0) & ~valid).any()
assert all(row['pixels']['outfit'] and row['pixels']['hair'] for row in counts)
report = dict(source='src/assets/fire-approved.webp', sourceSha256=hashlib.sha256(path.read_bytes()).hexdigest(),
              metadataSha256=hashlib.sha256((ASSETS / 'fire-approved.json').read_bytes()).hexdigest(),
              dimensions=list(atlas.size), frames=61, prototypes=reports,
              packing={'red':'category 0=unchanged,1=outfit,2=skin,3=hair,4=weapon', 'green':'strength 0..255', 'blue':'unused'},
              outsideSourcePixels=0, overlappingCategories=0, frameCoverage=counts)
(ASSETS / 'fire-cosmetic-regions.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'dimensions':atlas.size,'frames':len(frames),'counts': {name:int((labels==k).sum()) for k,name in enumerate(['outfit','skin','hair','weapon'],1)}}))
