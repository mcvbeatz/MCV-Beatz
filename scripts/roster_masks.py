"""Native atlas mask compiler. Input is the extracted 20-fighter candidate package.

Run python -B scripts/build-elemental-color-masks.py --roster <directory>.
Only read PNG, manifest and validation data. Source atlases and anchors never change.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ALIASES = {'horns-jewels': 'jewels', 'under-armor': 'under', 'eyes-hair': 'power'}
RESERVED = {'fire','mud','earth','demonic','sun'}

# Hand landmarks in percent of each frame rectangle, independent of atlas packing.
# Tip and end of visible shaft. A dash is a tucked-away weapon or a spell.
def traces(front, side, back, win):
    def row(text):
        result = []
        for group in text.split():
            token, _, repeat = group.partition('*')
            result.extend([None if token == '-' else tuple(map(int, token.split(',')))] * int(repeat or 1))
        return result
    rows = [row(s) for s in (front,side,back,win)]
    assert list(map(len,rows)) == [20,20,20,1]
    return sum(rows, [])

SPEARS = {
 'light': traces(
  '17,8,54,83*4 90,22,70,49*4 12,14,46,83 16,20,48,80 16,15,53,90 17,12,49,80 21,2,11,66 - 52,98,52,59*2 74,10,46,92 80,35,69,49 -*2',
  '27,10,67,86 27,10,72,90 28,21,85,87 28,22,86,87 98,24,48,71*4 3,21,44,78*2 22,10,50,92 16,10,50,90 34,2,13,53 98,29,65,49 91,48,27,67 95,49,48,63 80,11,40,90 10,37,26,49 -*2',
  '85,8,68,36*4 86,9,73,32*4 10,15,30,41 92,22,73,42 91,18,73,41 8,15,29,38 76,2,78,38 88,2,73,34 54,2,54,20 83,13,71,36 53,10,53,25 8,50,22,58*3',
  '75,2,16,55'),
 'mirror': traces(
  '16,8,57,85*4 21,17,56,87*4 15,14,60,90 10,15,58,84 12,17,58,89 10,17,52,90 31,1,12,61 - 54,96,53,57*2 21,8,50,84 11,9,41,82 8,9,39,80 8,9,28,52',
  '11,9,61,94 14,11,66,95 15,13,68,90 11,11,67,94 98,24,28,81 98,24,19,80 98,25,28,81 98,24,19,80 8,15,55,86 4,19,53,83 10,12,62,86 10,15,60,85 37,1,2,72 99,36,48,59 97,48,31,65 96,48,35,66 79,11,26,81 3,41,33,55 4,41,32,53 6,42,19,48',
  '94,2,74,54*4 92,1,73,45*4 91,8,73,53 95,15,76,45 92,8,70,44 93,12,75,47 98,2,72,48 83,18,57,45 98,27,54,50 89,24,62,42 99,40,82,60*4',
  '5,1,41,65'),
 'divine': traces(
  '19,13,33,99*4 18,11,29,95*4 18,8,30,88 21,4,30,87 24,7,24,95 22,9,24,91 16,10,55,93 20,17,70,90 95,58,21,41 - 16,10,55,93 20,17,70,90 95,58,21,41 21,9,56,93',
  '90,2,74,96 88,2,73,95 73,2,66,97 88,2,74,96 88,2,74,96 73,2,66,97 73,2,66,97 88,2,74,96 88,2,74,96 88,2,82,96 73,2,66,97 88,2,74,96 14,2,79,90 20,6,46,90 94,70,35,64 14,2,79,90 14,2,79,90 20,6,46,90 94,70,35,64 14,2,79,90',
  '79,2,81,59*4 82,2,81,66*4 82,2,81,66*4 92,1,78,51 92,2,65,49 89,3,52,63 87,1,73,50 79,2,81,59 92,2,65,49 89,3,52,63 79,7,81,59',
  '15,1,34,51'),
}

def shaft(form, n, x, y):
    line = SPEARS[form][n]
    if not line:
        return np.zeros_like(x,dtype=bool)
    a,b,c,d = line
    u,v = c-a,d-b
    t = np.clip(((x-a)*u+(y-b)*v)/(u*u+v*v),0,1)
    radius = 3.6 if form == 'light' else 2.6
    head = 10 if form == 'divine' else 6
    return np.hypot(x-a-t*u,y-b-t*v) <= np.where(t*np.hypot(u,v)<24,head,radius)

# Centre of opening in hood. Restrict warm-pixel selectors to the face, especially
# for side casts, where the head can be very far from the frame midpoint.
FACE = {
 'light': traces(
  '49,38*4 53,41*4 51,39 48,42 52,47 51,45 50,43 49,39 52,41 52,41 46,44 44,40 52,35 51,33',
  '62,40 64,40 64,41 64,41 74,38 74,38 74,38 74,38 51,37 49,44 64,46 64,44 61,38 56,37 54,38 63,42 51,40 53,38 46,39 44,44',
  '-*20','62,53'),
 'spirit': traces(
  '52,41*4 52,45*4 49,41 52,42 49,46 51,39 51,43 51,45 49,45 50,45 51,42 50,41 51,33 51,41',
  '78,41*4 86,40*4 72,44 69,49 70,50 76,45 77,45 72,39 61,42 63,44 78,36 71,36 60,36 54,36',
  '-*20','50,33'),
 'invincible': traces(
  '51,28*4 51,32*4 53,28 47,22 47,21 51,32 47,33 53,29 49,35 50,29 50,26 51,23 51,26 51,23',
  '65,26 54,28 54,28 67,27 85,31*4 59,29 48,27 59,24 73,34 56,29 60,25 51,24 61,32 64,29 64,29 50,26 43,27',
  '-*20','47,31')
}

def correct(e,n,p,seed,weights,inside):
    r,g,b = p[:,:,:3].astype(np.float32).transpose(2,0,1)
    alpha = p[:,:,3]
    y,x = np.indices(alpha.shape,dtype=np.float32)+.5
    x *= 100/p.shape[1]
    y *= 100/p.shape[0]
    high = np.maximum(np.maximum(r,g),b)
    low = np.minimum(np.minimum(r,g),b)
    sat = (high-low)/np.maximum(high,1)
    l = .2126*r+.7152*g+.0722*b
    blue = (b>r+10)&(b>=g-10)
    pale = (sat<.23)&(l>100)
    warm = (r>b+12)&(g>b)&(r>=g)
    gold = warm&(g>r*.51)&(l>55)
    purple = (b>g+10)&(r>g+7)
    # Preserve true dark ink and white specular cores. Soft memberships are
    # strengths, never a second alpha channel for the original sprite.
    valid = inside&(alpha>0)&(l>15)&(l<253)
    ids = seed.copy()
    def oval(u,v,w,h):
        return ((x-u)/w)**2+((y-v)/h)**2<=1
    def assign(*regions):
        ids.fill(0)
        for index,region in enumerate(regions,1):
            ids[region&(ids==0)] = index
    if e in FACE:
        pos = FACE[e][n]
        u,v = pos or (-100,-100)
        side = 20<=n<40
        rx,ry = (8,7) if e=='invincible' else (11 if side else 15,11)
        if n==60:
            rx,ry = (9,7)
        face = oval(u,v,rx,ry)
        flesh = face&warm&(g>r*.48)&(b>r*.23)&(r>143)&(l>92)
        fringe = oval(u,v-4,rx+2,ry+1)&warm&(g<r*.7)&(l<119)&~flesh
        if e=='light':
            trim = gold&(sat>.36)&(g>r*.62)&(l>96)&~face&~shaft(e,n,x,y)&(alpha>210)
            if n in [14,15,16,17,18,19,34,35,36,37,38,39,54,55,56,57,58,59,60]:
                trim &= (seed==3)&(l<210)
            # Brown irises share the fringe palette. Stop at the eyebrows.
            assign(fringe&((y<v-1)|(np.abs(x-u)>rx*.79)),flesh,trim)
        elif e=='spirit':
            eyes = face&((seed==1)|(warm&(l<89)))
            armor = (seed==3)&~blue&~face&(alpha>225)&(y<86)
            # Protect the star, horizontal spell and revolving energy trails.
            if n in [14,17,18,34,35,37,38,39,54,57,58,60]:
                armor &= (l<207)|(sat<.09)
            assign(fringe|eyes,flesh,armor)
        else:
            cx = u-12 if side else u
            hair = oval(cx,v-12,20 if side else 17,14)&warm&~flesh&(y<v+1)
            if not pos:
                hair = (seed==2)&oval(50,16,17,15)
            # The candidate hair swatch extends down across both pauldrons.
            # The cape is peach in shadow and near white in the folds.
            # Keep the gold edging with the armor and exclude the floating halo.
            rear = 40<=n<60
            mantle = ((y>31)&(y<84)&((np.abs(x-50)>24)|rear)) if not side else ((x<u-18)&(y>20)&(y<73))
            cloak = mantle&(alpha>183)&(l>79)&(sat<.41)&(b>g*.74)
            shoulders = (y>25)&(y<51)&(np.abs(x-(cx if side else 50))<30)
            armor = ((seed==4)|(shoulders&warm))&~face&(y>24)&(alpha>205)
            if n in [14,17,18,19,36,37,38,39,54,59]:
                armor &= (l<183)
            assign(flesh,hair,cloak,armor)
    elif e in ('mirror','divine'):
        weapon = shaft(e,n,x,y)&(alpha>145)&(warm|pale)
        if e=='mirror':
            # Do not promote the shield, metal helmet, or sparks to fabric.
            # Include the shaded fabric in the flared tails and rear drape.
            cloth = (b>g*.75)&(sat<.51)&(l>76)
            cloak = cloth&((y<44)|((np.abs(x-50)>18)&(y<79))|((n>=40)&(n<60)&(y<78)))
            if n<20 or 40<=n<60:
                shield = oval(76 if n<20 else 18,60,13,21)
            elif n==60:
                shield = oval(84,64,13,20)
            else:
                shield = oval(76,63,9,18)
            armor = ((seed>0)|gold|pale)&(alpha>195)
            assign(armor&(~cloak|shield)&~weapon,weapon,cloak&(alpha>193))
        else:
            body = (alpha>222)&((seed>0)|gold|pale)
            assign(body&~weapon&pale,body&~weapon&gold&~pale,weapon)
    elif e=='blaze':
        # Hair ends above the tiara, with two curls flanking it.
        cx = 50 if n<20 or n>=40 else (76 if n in [24,25,26,27] else 55)
        if n in [33,34,35,37,38,39,53,54,55,57,58,59]:
            cx = 46
        hairline = (19 if n<20 else 23 if n<40 else 28)+np.minimum(15,np.abs(x-cx)*.52)
        hair = (seed==3)&(y<hairline)&(r>b+12)
        assign((seed==1)|((seed==3)&~hair&(g<r*.51)),
               (seed==2)|((seed==3)&~hair),hair)
    elif e=='dark':
        skin = (seed==1)&warm&(l>76)&(y<51)&((n<40)|(n==60))
        assign(skin,(seed==2)&(l<148)&(sat<.65)&~warm&(b>g))
    elif e in ('smoke','gravity'):
        skin = (seed==1)&warm&(l>85)&(y<54)&((n<40)|(n==60))
        energy = (seed==3)&((r>g*1.26) if e=='smoke' else purple&(l>68))
        assign(skin,(seed==2)&~gold,energy)
    elif e in ('water','cloud'):
        # Keep hair, hands and feet distinct from the gold/white shoulder plates.
        assign((seed==1)&blue,(seed==2)&~((b>r+50)&(g>r+45)&(l>135))&(alpha>178))
    elif e=='air':
        # Detached cyan currents are translucent, unlike the polished stones.
        horns = (seed==1)&blue&(sat>.4)&(alpha>241)
        horns &= (y<41)|((np.abs(x-50)<23)&(y<78)&(l<183))
        assign(horns,(seed==2)&blue&(l<95)&(alpha>192))
    elif e=='ice':
        skin = (seed==2)&warm&(l>85)&(n<16)&(y<53)
        assign((seed==1)&blue,skin,(seed==3)&(l<133)&~gold)
    elif e=='abyssal':
        assign((seed==1)&blue,(seed==2)&(l<38),(seed==3)|((seed==2)&(l>=38)))
    elif e=='apparition':
        # Cyan vapor extends well past the physical pieces. Leave it untouched.
        vapor = (g>r+26)&(b>r+28)&(g>b*.58)
        fabric = (b>g+12)&(b>r+9)&(l<134)&~vapor
        assign(fabric|((seed==1)&~vapor&~gold),((seed==2)|gold)&~vapor&(alpha>178))
    elif e=='multi-dimensional':
        # Keep the hood and trailing violet fabric together. Bright blades,
        # eyes and arcs are a much higher chroma than the cloth.
        power = purple&(b>177)&(sat>.47)&(r>125)&(r>b*.55)
        breastplate = oval(52,64,18,17) & (n<20 or n==60)
        cloth = ((seed==1)|purple|pale)&~gold&~power&~breastplate
        assign(cloth,((seed==2)|gold)&~power,power)
    elif e=='lightning':
        # The supplied lightning masks refer to retired atlases. Trace the
        # approved hood, cape, lightning trails and crown in their new poses.
        core = (alpha>204)
        body = (y>48)&(y<84)&(np.abs(x-50)<25)&(n<40)
        face = (y>28)&(y<49)&((n<40)|(n==60))&warm&(r>g)&(b>r*.32)
        cloth = core&(pale|((sat<.37)&(b>r)))&~face
        cloth &= ~body|(l>138)
        bolt = ((blue&(sat>.58)&(y>68))|(gold&~core))&~cloth
        assign(cloth,bolt,core&(gold|(body&blue))&~face)
    elif e=='phoenix':
        face = oval(50 if n<20 or n==60 else 74,36,9,8)&warm&(b>r*.36)&(n<40 or n==60)
        assign((seed==1)&~face,(seed==2)&~face&(sat<.32))
    elif e=='terraformer':
        # The armor and mounted crystals are opaque. Outer energy has a soft
        # alpha edge, including the levitation pool below the feet.
        aura = purple&((alpha<199)|(y>89)|((seed==2)&(l>100)))
        assign((seed==1)&~aura&(alpha>151),aura)
    elif e=='sanctuary':
        assign((seed==1)&pale,(seed==2)&(g>r*1.05)&(g>b*1.1),(seed==3)&blue)
    else:
        raise ValueError(e)
    ids[~valid] = 0
    strength = np.where(ids==seed,weights,255).astype(float)
    if e=='invincible':
        strength[ids==3] = 255
    strength *= np.clip((l-15)/18,0,1)*np.clip((253-l)/17,0,1)
    if e in ('water','ice','cloud','sanctuary'):
        # Preserve the original contrast in partially transparent spray.
        strength *= np.where(alpha<100,.72,1)
    if e == 'apparition':
        strength[ids!=0] = 255
    levels = np.rint(strength*63/255).astype(np.uint8)
    ids[levels==0] = 0
    return np.where(ids,((ids-1)<<6)|levels,0).astype(np.uint8)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build_roster(directory, assets, out, regions):
    package = Path(directory)
    # Reviewed landmarks apply only to this package and the production
    # replacement Lightning sheet. Refuse silent frame changes on a rebuild.
    assert digest(package/'manifest.json')=='bc52f29dfada3608a37613d4dc8e45ec5040b20650bd03abc435f06add9c09fc'
    assert digest(assets/'lightning-approved.webp')=='679345308ddc1a2d5ba091e82a8d197d2fbad4cb81c694236bc8cab173adb648'
    assert digest(assets/'lightning-approved.json')=='6f5a3283ba8023cf8926d4754070acad39222e3c10cff1891400a410c2df7793'
    results = json.loads((package/'manifest.json').read_text())['results']
    assert {e['form'] for e in results} == set(regions)-RESERVED
    records = {}
    for entry in results:
        e, stem = entry['form'], entry['atlas']
        folder = package/e/stem
        report = json.loads((folder/'validation.json').read_text())
        assert len(report.pop('frames')) == entry['frameCount'] and report == entry
        assert entry['categoryOverlap']==0 and entry['outsideOrTransparent']==0
        assert [ALIASES.get(k,k) for k in entry['categories']] == regions[e]
        assert digest(assets/Path(entry['source']).name) == entry['sourceSHA256']
        assert digest(assets/(stem+'.json')) == entry['metadataSHA256']
        if e!='lightning':
            records[(e,stem)] = entry
    records['lightning','lightning-approved'] = None
    manifest = {}
    for (e,stem),entry in records.items():
        image = assets/(stem+'.webp')
        metadata = assets/(stem+'.json')
        spec = json.loads(metadata.read_text())
        frames = [f for k,v in spec.items() if k.split(':')[0]==e for f in v.get('frames',[v])]
        pixels = np.asarray(Image.open(image).convert('RGBA'))
        h,w = pixels.shape[:2]
        seed = np.zeros((h,w),np.uint8)
        weights = np.zeros_like(seed)
        packed = np.zeros_like(seed)
        if entry:
            assert entry['dimensions']==[w,h] and len(frames)==entry['frameCount']
            for i,cat in enumerate(entry['categories']):
                a = np.asarray(Image.open(package/e/stem/(cat+'-mask.png')).getchannel('A'))
                assert a.shape==seed.shape and not np.any((a>0)&(seed>0))
                assert np.count_nonzero(a)==entry['maskCounts'][i]['coveredPixels']
                weights[a>0] = a[a>0]
                seed[a>0] = i+1
        counts = []
        samples = [[] for _ in regions[e]]
        for n,f in enumerate(frames):
            x,y,fw,fh = (f[k] for k in ('x','y','w','h'))
            box = np.s_[y:y+fh,x:x+fw]
            a = pixels[box]
            inside = np.ones((fh,fw),bool)
            if f.get('clip'):
                poly = Image.new('1',(fw,fh))
                ImageDraw.Draw(poly).polygon(list(map(tuple,f['clip'])),fill=1)
                inside = np.asarray(poly)
            m = correct(e,n,a,seed[box],weights[box],inside)
            packed[box][inside] = m[inside]
            counts.append([])
            lum = a[:,:,:3] @ [.2126,.7152,.0722]
            for i,values in enumerate(samples):
                take = ((m>>6)==i)&(m>0)
                counts[-1].append(int(take.sum()))
                values.append(lum[take & ((m&63)>32)])
        assert not np.any((packed>0)&(pixels[:,:,3]==0))
        mask = e+'-'+stem+'.png'
        Image.fromarray(packed).save(out/mask,optimize=True)
        references = [round(float(np.median(np.concatenate(v)))/255,4) if any(len(s) for s in v) else .5 for v in samples]
        manifest.setdefault(e,[]).append(dict(atlas=stem,mask=mask,width=w,height=h,
            encoding='material6',frames=len(frames),counts=counts,references=references,
            sha256=digest(image),metadataSHA256=digest(metadata),maskSHA256=digest(out/mask)))
        print(e,stem,np.sum(counts,axis=0),references,flush=True)
    for e,entries in manifest.items():
        assert all(np.sum([c for entry in entries for c in entry['counts']],axis=0)>0),e
    return manifest
