"""Native atlas mask compiler. Input is the extracted 20-fighter candidate package.

Run python -B scripts/build-elemental-color-masks.py --roster <directory>.
Only read PNG, manifest and validation data. Source atlases and anchors never change.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label, uniform_filter
from light_hood import hood, face_colors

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
    radius = 2.6
    head = 10 if form == 'divine' else 6
    return np.hypot(x-a-t*u,y-b-t*v) <= np.where(t*np.hypot(u,v)<24,head,radius)

# Centre of opening in hood. Restrict warm-pixel selectors to the face, especially
# for side casts, where the head can be very far from the frame midpoint.
FACE = {
 'spirit': traces(
  '52,41 50,33 51,39 51,41 50,41 54,41 52,39 50,41 50,42 49,37 49,40 49,41 51,40 50,43 50,46 50,42 50,36 50,37 50,32 50,37',
  '76,41 77,41 77,41 77,41 86,41 86,41 86,41 86,41 67,40 70,49 68,45 76,43 76,42 72,42 60,40 64,39 70,39 65,40 56,40 56,40',
  '-*20','50,33'),
 'invincible': traces(
  '51,28*4 51,32*4 53,28 47,22 47,21 51,32 47,33 53,29 49,35 50,29 50,26 51,23 51,26 51,23',
  '65,26 54,28 54,28 67,27 85,31*4 59,29 48,27 59,24 73,34 56,29 60,25 51,24 61,32 64,29 64,29 50,26 43,27',
  '-*20','47,31')
}

def repair_materials(ids,strength,opaque,p):
    def neighbors(a):
        return uniform_filter(a.astype(np.float32),size=3,mode='constant')*9
    # Compare only with the same region. Source RGB similarity is important
    # for isolated gems, eyes, and tiny glints surrounded by fabric.
    for region in range(1,int(ids.max())+1):
        own = ids==region
        count = neighbors(own)
        stray = own&(count<1.5)&(strength<190)
        ids[stray] = 0
        interior = own&opaque&(count>8.5)
        strength[interior] = 255
        hole = (ids==0)&opaque&(count>7.5)
        if hole.any():
            for c in range(3):
                channel = p[:,:,c]
                hole &= np.abs(neighbors(channel*own)/8-channel)<16
            ids[hole] = region
            strength[hole] = 255


# Ice has a separate four-frame celebration sheet. Use eye positions,
# not the warm color alone, to exclude the gold fittings from Skin.
ICE_EYES = [(130,74),(136,84),(133,93),(133,88),(132,95),
            (110,73),(129,87),(103,64),(142,67),(161,82),
            (159,91),(160,81),(159,91),(117,68),(152,85),(103,62)]
ICE_VICTORY_EYES = [(110,68),(108,65),(101,60),(103,66)]
LIGHTNING_FACE = traces(
    '52,39*4 39,37*6 40,38*2 51,42 55,46 53,51 54,53 51,35 54,36 52,33 52,36',
    '80,36 54,34 54,34 54,34 66,38*4 49,43 50,45 51,46 51,46 58,43 58,45 59,39 54,39 60,42 56,41 53,39 54,39',
    '-*20','51,32')


def correct(e,n,p,seed,weights,inside,stem):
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
    if e=='light':
        trim = hood(n,x,y,r,g,b,alpha)
        hair,skin = face_colors(n,x,y,r,g,b)
        assign(hair&~trim,skin&~trim,trim)
    elif e in FACE:
        pos = FACE[e][n]
        u,v = pos or (-100,-100)
        side = 20<=n<40
        rx,ry = (8,7) if e=='invincible' else (11 if side else 15,11)
        if n==60:
            rx,ry = (9,7)
        face = oval(u,v,rx,ry)
        flesh = face&warm&(g>r*.48)&(b>r*.23)&(r>143)&(l>92)
        fringe = oval(u,v-4,rx+2,ry+1)&warm&(g<r*.7)&(l<119)&~flesh
        if e=='spirit':
            # Keep the light tips of the fringe with the darker roots.
            # Forehead highlights have the same value as the cheeks, but
            # the hair is considerably redder than skin at the same value.
            flesh = face&warm&(r>177)&(g>.58*r)&(b>.26*r)&(y>v-5)
            eyes = face&warm&(l<96)&(r>54)&(y<v+3)&(y>=v-2)
            fringe = face&warm&~flesh&(g<.69*r)&(y<v)&(r>52)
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
        # The violet attack arc and victory sparks share the cloth hue.
        fabric = (seed==2)&(l<148)&(sat<.65)&~warm&(b>g)
        fabric &= (alpha>190)&(b<193)&(b-g<80)
        if n==60:
            # Only the figure, excluding the separate violet plumes and
            # orbital stars floating above the raised weapon.
            components,_ = label(alpha>190)
            main = np.bincount(components.ravel())[1:].argmax()+1
            fabric &= (components==main)&(b<152)&(y>22)
        else:
            # The top fold catches brighter violet light.
            fabric |= (y<24)&(alpha>207)&(b>r+21)&(r>g)&(r<g+39)&(b<232)
        # Protect the baked floor shadow and the lower edge of the arc.
        fabric &= (y<94)|(l>39)
        if n in (14,15,18,19):
            fabric &= (y<62)|(r<g+24)
        assign(skin,fabric)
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
        eyes = ICE_VICTORY_EYES if stem=='ice-abyssal-victory' else ICE_EYES
        u,v = eyes[n] if n<len(eyes) else (-100,-100)
        skin = oval(u/2,v/2,13,5)&(r>g+6)&(r>b+12)&(r>130)
        # Indigo highlights on the scarf and hood are much less cyan
        # than the ice blades, hair, and jewels, even when equally bright.
        indigo = (b>g+12)&(g-r<.32*(b-r))&(b>r)&(b<226)&(alpha>155)
        frost = (seed==1)&blue&~indigo
        assign(frost,skin,((seed==3)&(l<133)&~gold)|indigo)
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
        u,v = LIGHTNING_FACE[n] or (-100,-100)
        face = oval(u,v,10,7)&(r>g)&(r>b)&(b>r*.29)
        cloth = core&(pale|((sat<.37)&(b>r))|((sat<.4)&(b>g*.88)&(l>110)))&~face
        # The darker side of a billowing cloak grades from violet into
        # mauve. Do not classify the shaded folds as the blue cuirass.
        lining = (y>45)&~body&(r>g)&(b>g*.93)&(b<r*1.55)&(r<g*1.55)
        cloth |= core&lining&~face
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
    # Repair only interior pinholes and isolated mask noise, within a
    # single source frame. Never spread a region over a competing material,
    # sharp contrast edge, transparent effect, ink line or white glint.
    if e not in ('light','apparition'):
        repair_materials(ids,strength,valid&(alpha>224)&(l>36)&(l<228),p)
    strength *= np.clip((l-15)/18,0,1)*np.clip((253-l)/17,0,1)
    if e in ('water','ice','cloud','sanctuary'):
        # Preserve the original contrast in partially transparent spray.
        strength *= np.where(alpha<100,.72,1)
    if e == 'apparition':
        strength[ids!=0] = 255
    if e == 'light':
        # The source already contains the edge coverage. Never mix the
        # old gold back into the selected color at partially weighted pixels.
        strength[ids!=0] = 255
    levels = np.rint(strength*63/255).astype(np.uint8)
    ids[levels==0] = 0
    return np.where(ids,((ids-1)<<6)|levels,0).astype(np.uint8)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build_roster(directory, assets, out, regions, only=None):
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
        if only and e not in only:
            continue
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
            m = correct(e,n,a,seed[box],weights[box],inside,stem)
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
