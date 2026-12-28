"""Native atlas mask compiler. Input is the extracted 20-fighter candidate package.

Run python -B scripts/build-elemental-color-masks.py --roster <directory>.
Only read PNG, manifest and validation data. Source atlases and anchors never change.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label, uniform_filter, binary_dilation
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
  '16,7,49,85 14,7,49,86 16,7,49,86 14,7,49,86 20,17,45,80 20,16,45,81 20,17,45,78 20,17,45,80 15,13,51,82 9,12,49,81 11,15,50,83 10,13,49,84 31,2,13,62 55,93,51,55 54,94,49,44*2 16,7,49,85 11,8,43,83 9,9,39,75 9,9,45,63',
  '10,8,56,85 14,10,60,85 16,12,59,81 11,11,59,85 99,24,38,72 98,24,29,73 99,24,38,72 98,24,29,73 8,15,53,84 4,19,54,82 10,12,58,84 10,15,59,85 37,1,3,70 99,36,43,59 97,48,31,65 96,48,35,66 79,11,26,81 3,41,33,55 4,41,32,53 6,42,19,48',
  '94,2,76,52*4 92,1,77,44*4 91,8,76,53 95,15,78,45 92,8,74,44 93,12,75,47 98,2,73,46 83,18,59,44 98,27,57,48 89,24,65,41 99,40,80,67 99,36,80,59 99,36,80,59 98,40,81,59',
  '6,1,39,65'),
 'divine': traces(
  '19,13,33,99*4 18,11,29,95*4 18,8,30,88 21,4,30,87 24,7,24,95 22,9,24,91 16,10,55,93 20,17,70,90 97,59,22,40 97,62,33,44 16,10,55,93 20,17,70,90 97,59,22,40 21,9,56,93',
  '88,2,77,95 87,2,79,96 73,2,65,94 88,2,74,96 88,2,77,95 87,2,79,96 73,2,65,94 88,2,74,96 88,2,77,95 87,2,79,96 73,2,65,94 88,2,74,96 14,2,79,90 20,6,46,90 95,69,53,74 14,2,79,90 14,2,79,90 20,6,46,90 95,69,53,74 14,2,79,90',
  '79,2,80,66*4 82,2,81,66*4 82,2,81,66*4 92,1,78,51 92,2,65,49 89,3,52,63 87,1,73,50 79,2,81,59 92,2,65,49 89,3,52,63 79,7,81,59',
  '15,1,34,51'),
}

MIRROR_HOOD = traces(
    '51,23*8 51,24 47,21 49,23 49,23 54,23 54,24 54,24 54,24 51,23 41,23 41,20 44,19',
    '58,24 60,25 60,25 58,24 63,22*4 55,24 50,22 59,29 59,29 56,23 53,23 49,24 49,24 46,22 39,22 39,22 37,22',
    '50,24*4 55,22 47,22 49,22 48,22 54,26 51,26 49,26 52,26 54,26 40,24 41,27 40,24 51,42 50,44 45,44 51,44',
    '53,37')
DIVINE_HOOD = traces(
    '52,35*4 52,37*4 52,33 50,33 52,40 49,40 59,35 66,35 61,33 61,33 59,35 66,35 61,33 52,35',
    '58,26 58,26 46,26 58,26 58,26 58,26 46,26 58,26 58,26 58,26 46,26 58,26 51,39 49,41 48,44 51,39 51,39 49,41 48,44 51,39',
    '50,24*12 51,24 46,24 39,24 51,24 50,24 46,24 39,24 51,24','50,31')

def shaft(form, n, x, y):
    line = SPEARS[form][n]
    if not line:
        return np.zeros_like(x,dtype=bool)
    a,b,c,d = line
    u,v = c-a,d-b
    t = np.clip(((x-a)*u+(y-b)*v)/(u*u+v*v),0,1)
    # Taper at the point and widen at the guard. The old constant width
    # removed a wedge from the armor, even beyond the butt of the shaft.
    length = np.hypot(u,v)
    distance = t*length
    if form=='mirror':
        radius = np.interp(distance,[0,15,24,27],[1.6,5.8,4,2.25])
        if n in (13,14,15,17,18,19):
            radius = np.minimum(radius,3.1)
    else:
        radius = np.interp(distance,[0,18,25,32],[2.2,10.6,7,3.1])
        radius = np.maximum(radius, np.clip((distance-length+11)*.56,0,5.4))
    return np.hypot(x-a-t*u,y-b-t*v)<=radius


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


# Abyssal has near-identical RGB on plate and fabric. Use the exposed
# upper arm and thigh axes from each pose instead of fixed horizontal bands.
# Coordinates run from shoulder to gauntlet and waistguard to boot.
ABYSSAL_LIMBS = [
    [(37,40,27,48),(74,39,83,48),(48,64,42,72),(62,64,69,72)],
    [(35,42,26,45),(72,42,81,49),(45,64,41,72),(58,61,62,65)],
    [(34,41,23,45),(72,43,78,49),(43,63,39,68),(57,66,58,73)],
    [(34,42,27,45),(72,41,81,49),(44,63,41,71),(57,63,58,68)],
    [(32,41,24,46),(70,43,75,48),(42,64,40,70),(56,63,57,70)],
    [(40,41,34,38),(69,42,79,48),(46,64,39,71),(62,60,70,69)],
    [(43,41,46,43),(76,39,83,42),(39,66,33,73),(58,65,61,71)],
    [(32,41,24,49),(69,42,72,48),(44,65,36,73),(66,62,73,70)],
    [(47,38,42,44),(75,43,76,48),(49,58,49,64),(63,59,66,64)],
    [(32,33,25,36),(80,45,77,47),(44,62,31,69),(57,55,65,57)],
    [(31,33,25,36),(80,46,77,47),(42,61,30,68),(54,54,62,56)],
    [(32,33,25,36),(80,45,77,47),(44,62,31,69),(57,55,65,57)],
    [(36,36,29,38),(54,57,60,58),(43,61,38,68)],
    [(29,39,20,44),(54,33,60,32),(38,64,30,70),(55,56,64,63)],
    [(27,39,20,42),(55,36,60,36),(32,64,22,69),(55,57,64,64)],
    [(35,37,30,42),(71,39,75,41),(49,64,44,70),(67,58,75,64)],
    [(36,36,27,42),(74,36,81,42),(48,58,43,66),(63,58,69,66)],
    [(32,36,25,39),(67,33,78,36),(48,55,46,62),(60,56,60,60)],
    [(29,36,22,39),(62,34,74,38),(40,56,43,64),(54,56,55,60)],
    [(29,36,22,39),(62,34,74,38),(40,56,43,64),(54,56,55,60)],
    [(26,36,21,39),(57,36,68,40),(42,57,43,65),(55,57,56,60)],
    [(22,36,13,40),(56,33,69,32),(29,57,23,65),(52,56,62,64)],
    [(26,36,19,39),(55,32,65,31),(38,58,33,64),(55,54,63,62)],
    [(29,37,22,43),(60,37,68,42),(36,58,30,65),(57,56,64,63)],
    [(37,38,33,44),(70,38,74,45),(47,60,44,68),(60,59,64,68)],
    [(40,36,37,41),(68,36,71,41),(47,59,43,65),(60,58,63,65)],
    [(32,34,26,29),(72,33,78,28),(45,60,40,67),(60,60,64,67)],
    [(34,34,29,31),(72,36,76,40),(48,59,42,65),(63,58,68,65)]
]
ABYSSAL_TORSO = [
    (56,36,56,54),(58,41,53,55),(58,40,54,55),(57,41,53,55),
    (54,41,51,55),(56,37,61,55),(62,39,57,53),(54,36,60,55),
    (65,34,58,46),(66,39,56,47),(65,39,54,47),(66,39,56,47),
    (62,34,55,46),(55,36,51,48),(55,37,50,48),(55,30,61,47),
    (55,33,55,48),(52,33,52,45),(49,33,49,44),(47,33,47,44),
    (42,33,43,44),(38,33,40,48),(38,33,44,47),(46,33,47,49),
    (54,35,54,50),(56,35,56,49),(52,33,53,50),(56,34,56,50)
]

def abyssal_under(n,x,y):
    def capsule(a,b,c,d,radius):
        u,v = c-a,d-b
        t = np.clip(((x-a)*u+(y-b)*v)/(u*u+v*v),0,1)
        return np.hypot(x-a-t*u,y-b-t*v)<radius
    a,b,c,d = ABYSSAL_TORSO[n]
    torso = capsule(a,b,c,d,10 if n<24 else 8)&(y>b-1)&(y<d+3-.25*np.abs(x-c))
    for line in ABYSSAL_LIMBS[n]:
        torso |= capsule(*line,4.3 if line[1]<50 else 5)
    return torso


APPARITION_EYES = traces(
    '49,35*4 51,36*4 49,35*8 51,33*2 53,23*2',
    '82,40*4 85,42*4 57,35*4 59,38*4 58,36*4',
    '-*20','46,30')

# Left and right gauntlet centers for Gravity, including the crossed
# forearms and single visible hand during the side strike.
GAUNTLETS = traces(
    '16,62,84,62*4 23,56,82,46 18,46,79,56 23,56,82,46 18,46,79,56 16,62,84,62 19,60,82,49 17,58,78,55 16,62,84,62 20,58,81,51 24,59,69,58 24,59,69,58 24,61,73,61 21,58,78,58 24,52,77,52 23,56,75,56 22,58,80,58',
    '35,62,88,60*4 35,56,91,55 34,53,86,47 35,56,91,55 34,53,86,47 36,61,87,58 41,63,85,44 38,60,90,58 36,61,87,58 36,60,86,56 39,62,81,52 58,51,58,51 57,51,57,51 36,57,86,54 46,58,66,54 52,55,65,51 41,52,51,52',
    '17,61,84,61*4 20,58,83,55*4 15,64,84,64 17,61,85,48 15,51,85,58 17,61,84,61 21,61,80,61 20,57,78,57 22,58,75,58 22,58,76,58 18,60,82,60*4',
    '20,34,81,34')

DARK_EYES = traces(
    '43,35*4 45,34*4 45,32 50,31 48,54 46,37 46,39 45,35 45,37*2 45,32*2 45,27*2',
    '52,36*4 86,34 88,38 84,34 87,34 49,30 51,26 66,49 65,39 63,39 56,40 52,42 64,41 65,35 53,34 42,32 39,37',
    '-*20','56,37')

def seam_coverage(p,ids):
    rgb = p[:,:,:3].astype(np.float32)
    disagreement = np.zeros_like(ids,dtype=np.float32)
    for axis in (0,1):
        a,b = (np.s_[:-1,:],np.s_[1:,:]) if axis==0 else (np.s_[:,:-1],np.s_[:,1:])
        boundary = (ids[a]!=ids[b])&(ids[a]>0)&(ids[b]>0)
        delta = np.max(np.abs(rgb[a]-rgb[b]),axis=2)
        weight = boundary*np.clip(1-delta/46,0,1)
        disagreement[a] += weight
        disagreement[b] += weight
    # Feather inward only, keeping the original single-owner mask format.
    return 1-np.minimum(.72,.34*disagreement+.33*uniform_filter(disagreement,3))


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
        hair,skin,opening = face_colors(n,x,y,r,g,b)
        # Amber embroidery, spear fittings and plate edging. Keep brown
        # leather, bangs and gold casting trails out of the trim channel.
        gilded = warm&(r>123)&(g>.46*r)&(g-b>.45*(r-b))&(alpha>180)&~opening
        # Only strong amber can seed new regions. Recover less saturated
        # edge samples adjacent to them, not specular brown leather.
        core = gilded&(r>157)&(g-b>.49*(r-b))&(b<r*.48)
        gilded &= binary_dilation(core,iterations=2)
        if n in (14,15): gilded &= y<76
        if n in (16,36): gilded &= (x<55)|(y>30)
        if n in (17,34,35,37,38,39): gilded &= x<65
        if n in (18,19): gilded &= (y<57)|(np.abs(x-50)>15)
        if n in (54,55,56,57,58,59): gilded &= y>24
        # Shoes are brown leather below the gold cuff.
        if n<4: gilded &= y<83
        if 40<=n<44: gilded &= (y<81)|(np.abs(x-50)<16)
        if 20<=n<40: gilded &= (y<76)|(g>.72*r)
        # Recover the last amber pixels of a border from its saturated
        # core, without extending into the brown seams or rose fabric.
        edging = binary_dilation(gilded,iterations=2)&~opening&(alpha>175)
        gilded |= edging&(r>174)&(g-b>.39*(r-b))&(r-b>25)&(g>.55*r)&(y<79)
        if n==60:
            # The floating star and halo pass behind the raised blade.
            shaft_line = np.abs(x-(76-y*1.05))<7
            gilded &= ((y>38)&(y<89))|(shaft_line&(y>16)&(x<61))
            gilded &= (x>31)|(y>50)|shaft_line
            gilded &= (y<78)|(g>.71*r)|(x<29)|(x>84)
            gilded |= shaft_line&(y>16)&(y<31)&warm&(r>142)&(g>.45*r)&(b<r*.36)
        trim = hood(n,x,y,r,g,b,alpha)|gilded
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
            # The fringe and irises occupy a warmer band than the cheeks.
            face = oval(u,v-1,13 if side else 17,12)
            flesh = face&warm&(r>173)&(g>.62*r)&(b>.32*r)&(y>v-5)
            eyes = face&(r>g*1.19)&(r>b*1.32)&(r>41)&(y<=v+5)&~flesh
            fringe = face&warm&~flesh&(y<v+1)&(r>45)
            center = u-(11 if side else 0) if pos else 50
            chin = v+9 if pos else 46
            crown = oval(center,chin-37,19,13)
            torso = (y>=chin-2)&(np.abs(x-center)<np.maximum(14,28-.33*(y-chin)))&(y<96)
            # The trailing cape has gold tips. Only include metal and tunic
            # inside the body contour, away from the cyan wake.
            armor = (torso|crown)&(alpha>207)&~(face&warm)&~((g>r+38)&(b>r+35)&(l>155))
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
        weapon = shaft(e,n,x,y)&(alpha>128)
        side,rear = 20<=n<40,40<=n<60
        if e=='mirror':
            # The shield passes behind the cloak on the return swing.
            # Keep the bronze lining and white folds in the same channel.
            u,v = MIRROR_HOOD[n]
            dx = np.abs(x-u)
            hood_zone = oval(u,v,24,25)&(y<v+20)
            if not rear:
                hood_zone &= (y<v-9+dx*.82)|((dx>17)&(y<v+12))
            if side:
                drape = (x<u-18)&(y>25)&(y<80)&(x<u-30+(58-y)*.55)
                shield = oval(u+12,62,12,21)
            elif rear:
                drape = (y>40)&(y<79+np.maximum(0,6-dx*.48))&(dx<(y-40)*1.28+12)
                shield = oval(15,55,12,20)&(y<64)
            else:
                drape = (dx>18)&(y>30)&(y<81)
                shield = oval(76 if n<4 or 8<=n<17 else 72,60,15,23)
                if n==60: shield = oval(84,62,15,19)
            # Foreground hands, helmet and greaves are dark burnished metal.
            cloak = hood_zone|(drape&~shield&((l>107)|(r>100)&(b>r*.36)|rear))
            if side:
                # Hood tips lean forward with the helmet. The white
                # material extends to the back seam, even below the cheek.
                cloak |= (y<v+19)&(x<u+9)&(b>r*.62)&(l>112)
            shadow = (y>80)&(sat<.39)&(l<155)
            visible = (alpha>160)&~shadow&~weapon
            assign(visible&~cloak,weapon,visible&cloak)
        else:
            # Neck and chest are gold. Cape tails separate at the waist.
            u,v = DIVINE_HOOD[n]
            dx = np.abs(x-u)
            hood_zone = oval(u,v,22,19)
            if not rear:
                hood_zone &= (y<v-5+dx*.65)|(dx>16)
            shoulders = (dx>7)&(dx<24)&(y>v+9)&(y<v+20)
            hip = (dx<16)&(y>v+28)&(y<v+47)
            mantle = (y>v+18)&(dx>16)&(y<v+50)
            if 20<=n<32:
                # Side run: hood extends to the gold diagonal rim. The
                # lower curve of the cape meets the pauldron at the elbow.
                shift = [-1,0,-11,-3][(n-20)%4]
                a = x-shift
                hood_zone = (a>27)&(a<79)&(y<43)&(a+y<96)
                shoulders = (a>30)&(a<65)&(y>=40)&(y<62-.18*a)
                mantle = (a<75-.39*y)&(y>47)&(y<96)
                hip = (a<68)&(a>46)&(y>60)&(y<74)
                weapon &= ~oval(82+shift,54,4,4)
            elif side:
                mantle = (x<u-10)&(y>v+10)&(y<90)
                hood_zone |= (x<u)&(y<v+15)&(l>100)
                shoulders &= x<u
            if rear:
                hip &= dx<12
            aura = (alpha<170)|(y<16)|((dx>27)&(y<v+15))|((dx>34)&(y<v+27))
            bright = (aura|hood_zone|shoulders|hip|mantle)&~weapon
            assign(bright,~bright&~weapon,weapon)
    elif e=='blaze':
        # Follow the peak and wings of the gold diadem. Both the red
        # tips and brilliant yellow centers above it belong to the hair.
        cx,peak = ([(52,16)]*4+[(54,22)]*4+[(52,16),(49,12),(50,13),(52,18)]
                   +[(50,20)]*8+[(58,19)]*4+[(80,20)]*4+[(58,18)]*5
                   +[(46,20)]*3+[(57,18)]+[(43,18)]*3+[(50,25)]*20+[(51,19)])[n]
        dx = np.abs(x-cx)
        edge = peak+np.minimum(11,dx*1.35)-np.maximum(dx-10,0)*.42
        hair = (y<edge)|((dx>18)&(y<34)&(alpha>195))
        fire = ((g<r*.52)|(seed==1))&~hair
        assign(fire,~hair&~fire,hair)
    elif e=='dark':
        u,v = DARK_EYES[n] or (-100,-100)
        band = oval(u,v,12 if 20<=n<40 else 17,9)
        skin = band&(r>b+8)&(r>67)&(g>r*.46)&(b>r*.21)&(r>=g)
        # Include the full range of warm reflected light on the knees,
        # rather than combining fractional cloth and metal masks.
        knees = (y>61)&(y<86)&(b>=g+6)&(r<b+6)&(l<142)
        fabric = (((b>r-4)&(b>g)&(l<166))|knees)&(alpha>192)&(b<210)&(b-g<83)
        fabric &= (y<61)|(b>r+8)
        fabric |= (y<23)&(b>r+20)&(r>g)&(r<g+42)&(b<244)&(alpha>197)
        fabric &= (y<94)|(l>39)
        if n==60:
            components,_ = label(alpha>190)
            main = np.bincount(components.ravel())[1:].argmax()+1
            fabric &= (components==main)&(b<152)&(y>22)
        if n in (14,15,18,19):
            fabric &= (y<62)|(r<g+24)
        assign(skin,fabric)
    elif e=='smoke':
        assign((seed==1)&warm&(l>85)&(y<54)&((n<40)|(n==60)),(seed==2)&~gold,(seed==3)&(r>g*1.26))
    elif e=='gravity':
        # Crystal knuckles extend through the entire hand, not the sleeve.
        ax,ay,bx,by = GAUNTLETS[n]
        hands = oval(ax,ay,16,17)|oval(bx,by,16,17)
        gem = purple&(b>164)&(r>126)&(b>g+32)
        crystal = gem|(purple&binary_dilation(gem,iterations=3)&(b>99))
        sleeve = (b>r-6)&(b>g+4)&~hands&~crystal&(alpha>166)&(l<153)
        if 20<=n<40:
            # Ribbons catch a bright violet reflection above the shoulder.
            ribbons = (x<41)&(y<39)&(alpha>175)&(b>g+15)
            sleeve |= ribbons
            crystal &= ~ribbons
        # Small floating stones are separate from the fabric.
        parts,_ = label(alpha>162)
        sleeve &= parts==np.bincount(parts.ravel())[1:].argmax()+1
        assign((seed==1)&warm&(l>85)&(y<54)&((n<40)|(n==60)),sleeve,crystal)
    elif e=='water':
        # Cobalt panels sit between the gorget and the boots. The feet
        # and hands have a similar hue but a much brighter blue channel.
        body = (y>46)&(y<78)&(alpha>195)
        navy = blue&(b<151)&(g<92)&(b>1.22*r)&(l<88)
        outfit = body&navy&((seed==2)|(g<.65*b))
        skin = blue&~outfit&(g>r+6)&((r<b*.37)|(g>r+62)|((seed==1)&~body))
        assign(skin&(~body|(seed==1)|(g>b*.71)),outfit)
    elif e=='cloud':
        mist = blue&(g>r+.43*(b-r))&((l>106)|(alpha<204))
        assign(((seed==1)&blue)|mist,(seed==2)&(alpha>195)&~mist)
    elif e=='air':
        # Silver hair reflects blue, but has very little cyan. Select the
        # cyan stones at any height, including the three lower settings.
        side = 20<=n<40
        cx = (74 if 24<=n<28 else 60) if side else 49
        face = oval(cx,41,13 if side else 15,10)&(n<40 or n==60)
        horns = (b-r>30)&(g-r>.48*(b-r))&(b>118)&(alpha>194)&~face
        # Back horns dip lower than eye level. Distinguish their solid
        # cyan cores from separate wisps using opacity and local chroma.
        horns &= (y<(52 if 40<=n<60 else 44))|(np.abs(x-(cx-9 if side else cx))<26)
        # Outstretched fingers and detached current trails are not gems.
        if side:
            horns &= (y<42)|((y>54)&(x<cx+4)&(x>cx-31))
        horns |= binary_dilation(horns,iterations=2)&(b>r+14)&(g>r+.55*(b-r))&(alpha>205)&~face
        under = (b>r+12)&(b>g+6)&(l<110)&(alpha>166)&(y>44)&~face
        if side:
            under &= (x>cx-38)&(x<cx+14)
        assign(horns,under)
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
        pose = 24+n if stem=='ice-abyssal-victory' else n
        valid = inside&(alpha>0)&(l>7)&(l<253)
        assign((seed==1)&blue,abyssal_under(pose,x,y),alpha>126)
    elif e=='apparition':
        # Cyan vapor extends well past the physical pieces. Leave it untouched.
        vapor = (g>r+26)&(b>r+28)&(g>b*.58)
        fabric = (b>g+12)&(b>r+9)&(l<134)&~vapor
        cx,cy = APPARITION_EYES[n] or (-100,-100)
        face = oval(cx,cy,12 if 20<=n<40 else 15,10)
        assign((fabric|((seed==1)&~vapor&~gold))&~face,((seed==2)|gold)&~vapor&(alpha>178)&~face)
    elif e=='multi-dimensional':
        # Includes the hilt, lining, and shadowed portions of the purple
        # tails. Keep the ivory toe tips unpainted above the floor shadow.
        toes = (y>84)&(r>b+4)&(g>b)&(g>r*.54)&(b>r*.44)
        visible = ~toes&((y<90)|(alpha>178))
        # The pale lavender folds are less saturated than the violet
        # mantle. Pale glints inside gold thread follow the thread.
        thread = warm&(g-b>.34*(r-b))&(r>102)&(b<r*.67)
        trim = (thread|((r>b)&(r>72)&binary_dilation(thread,iterations=2)))
        cloth = (l>78)&(sat<.37)&(b-g<44)
        if 40<=n<60:
            cloth |= oval(50,22,17,16)&(l>71)&(g>b*.47)
        visible &= (y<87)|(sat>.4)&(alpha>210)
        cloth &= (y<43)|(np.abs(x-50)>20)&(y<79)
        assign(visible&cloth&~trim,visible&trim,visible&~trim&~cloth)
    elif e=='lightning':
        u,v = LIGHTNING_FACE[n] or (-100,-100)
        side = 20<=n<40
        cx = u-(10 if side else 0) if u>0 else (41 if n in (43,47,50,51,54,55,58,59) else 50)
        face = oval(u,v,10,7)&(r>g)&(r>b)&(b>r*.29)
        rear = 40<=n<60
        # Crown facets form three high points on the hood. An oval
        # around the head also captures a strip of the white hood.
        crown = (y<31)&(np.abs(x-cx)<22)&(alpha>175)&warm&(g-b>.24*(r-b))
        crown |= binary_dilation(crown,iterations=1)&(y<29)&(r>g)&(alpha>190)
        torso = (y>v+7)&(y<81)&(np.abs(x-cx)<16)&(not rear)
        if side:
            torso &= x>cx-6
        # Gold lightning curls float beyond the fabric and have a soft
        # edge; the crown and blades are solid. Side casts have a second arc.
        aura = (alpha<190)|((y<46)&(np.abs(x-cx)>20)&(alpha<230))
        if n in (14,15,34,35,37,38,39):
            aura |= (x>72)&(y>32)
        bolt = (blue&(sat>.57)&(y>67))|(aura&~face)
        # Keep the copper-shaded lining together with the pale fabric.
        # The forearm blades have saturated orange/yellow edges.
        blade = gold&(sat>.55)&(y>46)&(not rear)&(np.abs(x-cx)<25)
        if side:
            blade &= x>cx-7
        cloth = ~bolt&~crown&~face&~torso&~blade
        assign(cloth,bolt,~cloth&~bolt&~face)
    elif e=='phoenix':
        face = oval(50 if n<20 or n==60 else 74,36,9,8)&warm&(b>r*.36)&(n<40 or n==60)
        assign((seed==1)&~face,(seed==2)&~face&(sat<.32))
    elif e=='terraformer':
        # The armor and mounted crystals are opaque. Outer energy has a soft
        # alpha edge, including the levitation pool below the feet.
        aura = purple&((alpha<199)|(y>89)|((seed==2)&(l>100)))
        assign(~aura&(alpha>110),aura)
    elif e=='sanctuary':
        assign((seed==1)&pale,(seed==2)&(g>r*1.05)&(g>b*1.1),(seed==3)&blue)
    else:
        raise ValueError(e)
    # At an antialiased seam, use the local majority among samples of
    # similar material. Smooth low-contrast islands without crossing a
    # hard painted edge or propagating color through transparent texels.
    if e in ('dark','air','gravity','multi-dimensional','lightning','abyssal','mirror','divine'):
        protected = ((ids==1) if e in ('dark','air','gravity','abyssal')
                     else ((ids==2) if e in ('mirror','multi-dimensional','lightning') else ids==3))
        for k in range(1,int(ids.max())+1):
            own = (ids==k)&valid
            neighbors = uniform_filter(own.astype(np.float32),size=3,mode='constant')
            weak = ~protected&~own&valid&(neighbors>=.67)&(alpha>188)
            if weak.any():
                avg = uniform_filter(l*own,size=3,mode='constant')/np.maximum(.01,neighbors)
                ids[weak&(np.abs(avg-l)<19)] = k
    ids[~valid] = 0
    strength = np.where(ids==seed,weights,255).astype(float)
    if e in ('light','spirit','air','water','dark','blaze','mirror','divine','lightning','multi-dimensional','terraformer','gravity','abyssal'):
        strength[ids>0] = 255
    if e=='invincible':
        strength[ids==3] = 255
    # Repair only interior pinholes and isolated mask noise, within a
    # single source frame. Never spread a region over a competing material,
    # sharp contrast edge, transparent effect, ink line or white glint.
    if e not in ('light','apparition'):
        repair_materials(ids,strength,valid&(alpha>224)&(l>36)&(l<228),p)
    if e in ('abyssal','divine','mirror','lightning','blaze','spirit','multi-dimensional'):
        # Reduce hard stencil edges where two regions meet on a smooth
        # gradient. Compare only adjacent surface colors, never silhouettes.
        # A sharp ink boundary keeps full dye strength on both sides.
        strength *= seam_coverage(p,ids)
    if e in ('gravity','air','dark'):
        # Ease the high-contrast white dye right at the seam. Never
        # feather outside the assigned material or into another channel.
        dye = ids==2
        density = uniform_filter(dye.astype(np.float32),size=3,mode='constant')
        strength[dye] = 255*np.clip((density[dye]-.21)*1.55,0,1)
    if e=='sanctuary':
        # Preserve the existing skin and water masks exactly.
        cloak = valid&(ids==0)
        ids[cloak] = 1
        strength[cloak] = 255
    ink = np.clip((l-7)/12,0,1) if e=='abyssal' else np.clip((l-15)/18,0,1)
    strength *= ink*np.clip((253-l)/17,0,1)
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
