"""Validate Sun V3 source data and pack fractional memberships for the canvas renderer."""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation

SOURCE = Path(__file__).resolve().parents[1] / "art-source/sun-materials"
NAMES = ['heat', 'radiance', 'brightness', 'hair']


def polygon(shape, coords):
    area = Image.new('1', shape[::-1])
    ImageDraw.Draw(area).polygon(coords, fill=1)
    return np.asarray(area)


def smooth(lo, hi, values):
    x = np.clip((values - lo) / (hi - lo), 0, 1)
    return x*x*(3 - 2*x)


def refine(pixels, original, head, face):
    # Repair misplaced hair tips, protect the face except the ruby irises, and restore the
    # gold collar and spear where the candidate head guard obscured them.
    r, g, b, alpha = np.moveaxis(pixels.astype(float)/255, -1, 0)
    high = np.maximum.reduce([r, g, b])
    hair = polygon(alpha.shape, head) & (alpha > 0)
    protected = polygon(alpha.shape, face) if face else np.zeros_like(hair)
    result = original.copy()
    result[protected] = 0
    hair &= ~protected
    result[hair, :3] = 0
    # Keep the supplied edge weights, extending only across missed hair.
    extension = np.rint(255*np.clip((high*255-28)/37,0,1))
    result[:,:,3] = np.where(hair, np.where(original[:,:,3],original[:,:,3],extension), 0)
    # Saturated red irises, excluding the dark lashes, highlights and cheeks.
    iris = protected & (alpha>0) & (r>.29) & (g<r*.39) & (b<r*.46)
    result[iris,3] = 255
    # Fill only the candidate guard's omissions near the traced head.
    near = binary_dilation(hair | protected, iterations=26)
    fill = near & ~hair & ~protected & (alpha > 0) & (result.max(2)==0)
    delta = high - np.minimum.reduce([r,g,b])
    saturation = delta / np.maximum(high, 1e-6)
    hue = 60*(g-b)/np.maximum(delta, 1e-6)
    warm = (r == high)*smooth(-20,-5,hue)*(1-smooth(65,80,hue))
    chroma = warm*smooth(.20,.42,saturation)*smooth(.12,.32,high)
    heat = chroma*(1-smooth(18,29,hue))*(1-smooth(8,24,hue)*(1-smooth(.46,.65,high)))
    gold = chroma*smooth(21,33,hue)*smooth(.44,.66,high)
    white = (1-smooth(.18,.38,saturation))*smooth(.37,.60,high)
    weights = np.stack([heat,gold,white], axis=-1)[fill]
    weights[weights < .04] = 0
    result[fill,:3] = np.rint(255*weights / np.maximum(1,weights.sum(1, keepdims=True)))
    return result


def build_sun(assets, output):
    info = json.loads((SOURCE/'sun-mask-validation-v3.json').read_text())
    atlas, meta = assets/'sun-approved.webp', assets/'sun-approved.json'
    for path,key in [(atlas,'sourceSHA256'),(meta,'metadataSHA256')]:
        if hashlib.sha256(path.read_bytes()).hexdigest() != info[key]:
            raise ValueError(f'Sun V3 does not match {path}')
    pixels = np.asarray(Image.open(atlas).convert('RGBA'))
    frames = json.loads(meta.read_text())['sun']['frames']
    raw = np.stack([np.asarray(Image.open(SOURCE/f'sun-{name}-mask.png').getchannel('A'))
                    for name in NAMES],axis=2)
    if raw.shape != pixels.shape or len(frames)!=61:
        raise ValueError('Sun V3 geometry mismatch')
    if np.any(raw.sum(2)>256) or np.any(raw[pixels[:,:,3]==0]) or np.any(raw[raw[:,:,3]>0,:3]):
        raise ValueError('Invalid Sun weights or hair overlap')
    contours = json.loads((SOURCE/'contours.json').read_text())
    contours.extend([head, None] for head in json.loads((SOURCE/'backs.json').read_text()))
    contours[-1][1] = [103,137,116,130,125,127,135,130,148,118,155,123,162,140,159,156,142,168,118,160,107,150]
    packed = np.zeros_like(raw[:,:,:3])
    counts = []
    for i,(frame,(head,face)) in enumerate(zip(frames,contours,strict=True)):
        x,y,w,h = [frame[k] for k in ('x','y','w','h')]
        area = np.s_[y:y+h,x:x+w]
        if np.count_nonzero(raw[area],axis=(0,1)).tolist() != [info['coverage'][i]['coverage'][name] for name in NAMES]:
            raise ValueError(f'Sun V3 frame {i} coverage mismatch')
        data = refine(pixels[area],raw[area],head,face)
        raw[area]=0
        # A rounded sum of 256 is possible at a soft edge. Trim the largest weight.
        yy,xx = np.where(data.sum(2)>255)
        data[yy,xx,data[yy,xx].argmax(1)] -= 1
        if np.any(data.sum(2)>255) or np.any(data[data[:,:,3]>0,:3]):
            raise ValueError(f'Invalid refined weights at frame {i}')
        counts.append(np.count_nonzero(data,axis=(0,1)).tolist())
        # Two full weights are impossible, so (255,255,H) encodes exclusive
        # hair without using PNG alpha (Canvas premultiplication loses precision).
        packed[area]=data[:,:,:3]
        hair = data[:,:,3]>0
        packed[area][hair,:2]=255
        packed[area][hair,2]=data[hair,3]
    if np.any(raw) or not all(min(row)>0 for row in counts):
        raise ValueError('Sun frame missing a category or stray data outside frames')
    name = 'sun-sun-approved.png'
    Image.fromarray(packed).save(output/name, optimize=True)
    return [dict(atlas=atlas.stem,mask=name,width=packed.shape[1],height=packed.shape[0],
                 frames=len(frames),counts=counts,encoding='sun-v3',sha256=info['sourceSHA256'])]
