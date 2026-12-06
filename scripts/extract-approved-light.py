"""Extract the approved Dec 6 sheets; never synthesize/reorder/recolor character art.
Run with Python + Pillow, numpy and scipy. Coordinates below are measured on
1000px-wide inspection copies, converted to original pixels before extraction.
"""
from pathlib import Path
import hashlib, json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/light-approved'
OUT = ROOT / 'src/assets'
ACTIONS = ['stand', 'run', 'damaged', 'strike', 'throw']
SHEETS = [
 ('front', '1-light_elemental_front_run_swapped_2_3.png',
  [0,150,295,439,582,750], [110,310,520,745,945],
  [[186,392,598,827],[194,403,608,831],[198,405,622,837],[198,405,623,842],[196,403,626,844]],
  [143,284,428,565,715], 138),
 ('side', '2-Light-Warrior-Animation-Sprite-Sheet.png',
  [0,143,276,410,536,667], [115,307,505,733,1000],
  [[211,422,636,850],[204,412,625,846],[213,424,628,845],[209,418,629,852],[199,400,619,839]],
  [136,269,404,526,661], 130),
 ('back', '4-ChatGPT-Image-Dec-6-2026-at-10_12_48-AM.png',
  [0,146,294,431,575,750], [135,335,540,750,940],
  [[210,416,622,831],[214,421,627,836],[217,424,630,840],[220,426,633,844],[218,422,630,840]],
  [134,284,420,565,732], 128),
]

def matte(im, background_holes=()):
    """Remove the connected neutral checkerboard, retaining enclosed white cloth.
    Neutral shadows are intentionally removed: the renderer supplies the shadow.
    Tiny detached neutral artifacts are excluded; gold sparks remain separate.
    """
    rgb = np.asarray(im.convert('RGB')).astype(np.int16)
    chroma = rgb.max(2) - rgb.min(2)
    ink = (chroma > 15) | (rgb.max(2) < 110)
    # Fill only enclosed interiors, not all pale pixels (the cape is also white).
    mask = ndimage.binary_fill_holes(ink)
    if background_holes:
        # Measured enclosed checkerboard regions inside magic circles. Their
        # separate white blade/star interiors are deliberately retained.
        holes, count = ndimage.label(mask & ~ink)
        sizes = np.bincount(holes.ravel())
        mask[(holes > 0) & np.isin(sizes[holes], background_holes)] = False
    labels, _ = ndimage.label(mask)
    sizes = np.bincount(labels.ravel())
    mask &= sizes[labels] >= 9
    for component, bounds in enumerate(ndimage.find_objects(labels), 1):
        if bounds and bounds[0].stop-bounds[0].start <= 2 and bounds[1].stop-bounds[1].start > 40:
            mask[labels == component] = False  # bottom-edge sheet rule, not artwork
    # Retain one antialiased boundary pixel without copying checker squares.
    edge = ndimage.binary_dilation(mask) & ~mask
    alpha = mask.astype(np.uint8) * 255
    alpha[edge] = np.minimum(190, np.maximum(0, chroma[edge] * 12)).astype(np.uint8)
    rgba = np.dstack((rgb.astype(np.uint8), alpha))
    rgba[alpha == 0, :3] = 0
    return Image.fromarray(rgba)

entries = []
provenance = []
for direction, name, ys, xs, roots, floors, height in SHEETS:
    path = SOURCE / name
    original = Image.open(path)
    ratio = original.width / 1000
    provenance.append({'file':name, 'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
    for row, action in enumerate(ACTIONS):
        for col in range(4):
            # Front row plaques extend farther right than the standing cape.
            left = xs[col]
            if direction == 'front' and col == 0 and row > 0: left = 124
            right, top, bottom = xs[col+1], ys[row], ys[row+1]
            # Effect circles and spear arcs cross the nominal row/column gutters.
            # These measured per-frame bounds separate adjacent actions intact.
            if direction == 'front':
                if row == 3 and col == 0: bottom = 576
                if row == 4: top = [576,590,588,588][col]
            if direction == 'side':
                if row == 3:
                    left = [115,307,540,775][col]
                    right = [307,520,754,1000][col]
                    bottom = [530,536,536,536][col]
                if row == 4:
                    top = [530,540,540,540][col]
                    bottom = 665
            if direction == 'back':
                if row == 3: bottom = [575,575,570,570][col]
                if row == 4: top = [575,575,570,570][col]
            box = tuple(round(v * ratio) for v in (left,top,right,bottom))
            crop = original.crop(box)
            # The stand plaque nearly touches the first front cape, but sits
            # above it: remove only that separate plaque tip.
            if direction == 'front' and row == 0 and col == 0:
                crop = crop.copy()
                ImageDraw.Draw(crop).rectangle((0,0,round(7*ratio),round(94*ratio)),fill='white')
            background_holes = ({'front': (165,557), 'side': (294,528), 'back': (406,496)}[direction]
                                if row == 4 and col == 0 else ())
            clean = matte(crop, background_holes)
            bounds = clean.getbbox()
            if not bounds: raise ValueError((name,row,col))
            clean = clean.crop(bounds)
            entries.append((clean, dict(direction=direction, action=action, key=col,
                source=name, sourceBox=list(box), sourceCrop=[box[0]+bounds[0], box[1]+bounds[1], box[0]+bounds[2], box[1]+bounds[3]],
                anchorX=round(roots[row][col]*ratio)-box[0]-bounds[0],
                anchorY=round(floors[row]*ratio)-box[1]-bounds[1], height=round(height*ratio))))
name = '3-Victorious-Light-Rogue-with-Radiant-Spear.png'
path = SOURCE / name
im = Image.open(path)
ratio = im.width/1000
box = tuple(round(v*ratio) for v in (246,10,738,626))
clean = matte(im.crop(box), (12778,13085))
# Victory has a larger source resolution. Downsample uniformly to the same body
# reference height, keeping the raised spear above the head, not shrinking the body.
factor = 200/(422*ratio)
clean = clean.resize((round(clean.width*factor),round(clean.height*factor)),Image.Resampling.LANCZOS)
entries.append((clean,dict(direction='front',action='victory',key=0,source=name,sourceBox=list(box),
    anchorX=(524*ratio-box[0])*factor,anchorY=(612*ratio-box[1])*factor,height=200)))
provenance.append({'file':name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
# Tight rows with transparent gutters; no runtime clipping polygons required.
W=2048; x=y=4; row_h=0; frames=[]; placements=[]
for im,meta in entries:
    if x+im.width+4>W: x=4;y+=row_h+8;row_h=0
    frames.append(dict(x=x,y=y,w=im.width,h=im.height,**meta))
    placements.append((im,x,y));x+=im.width+8;row_h=max(row_h,im.height)
atlas=Image.new('RGBA',(W,y+row_h+4))
for im,x,y in placements: atlas.paste(im,(x,y))
atlas.save(OUT/'light-approved.webp',lossless=True,exact=True)
(OUT/'light-approved.json').write_text(json.dumps({'light':{'height':200,'frames':frames},'sources':provenance},indent=2)+'\n')
# Neutral dark contact sheet for manual inspection, grounded at common baselines.
preview=Image.new('RGB',(1000,16*180),'#123c3d');d=ImageDraw.Draw(preview)
for i,(im,meta) in enumerate(entries):
    row=i//4;col=i%4;scale=120/meta['height']
    sprite=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
    px=col*250+115-round(meta['anchorX']*scale);py=row*180+153-round(meta['anchorY']*scale)
    d.line((col*250,row*180+153,col*250+249,row*180+153),fill='#657574')
    preview.paste(sprite,(px,py),sprite)
    d.text((col*250+4,row*180+2),f"{meta['direction']} {meta['action']} {meta['key']+1}",fill='#ffe6a0')
review = Path(os.environ.get('LIGHT_SCREENSHOTS', ROOT/'test-results/light-approved'))
review.mkdir(parents=True, exist_ok=True)
preview.save(review/'extracted-contact-sheet.png')
print(f'Extracted {len(entries)} frames, atlas {atlas.size}')
