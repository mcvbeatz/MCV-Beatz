"""Light: pose landmarks for the embroidered hood of light-approved.webp.

Coordinates are in 200ths of the *frame rectangle*. The first three points
follow the inside hem from left to right, and the last point is the crest.
These are not world coordinates or a shared fixed rectangle. The hood tilts,
shrinks and sometimes crosses the spear during attacks.
"""
import numpy as np
from scipy.ndimage import binary_dilation

# lx, ly, apex x/y, rx, ry, top x/y
FRONT = [
    (62,73,96,47,148,72,92,5), (65,73,98,47,148,72,92,5),
    (67,73,100,47,150,72,96,5), (72,73,107,47,154,72,102,5),
    (62,77,105,51,146,76,106,5), (62,77,102,51,146,76,100,5),
    (62,77,107,51,150,76,106,5), (62,77,105,51,146,76,106,5),
    (55,81,101,44,153,70,94,3), (61,78,99,45,146,72,93,17),
    (64,90,109,70,155,85,106,5), (67,79,110,53,155,75,106,5),
    (54,79,102,51,151,79,101,9), (52,75,98,49,140,74,95,3),
    (62,79,106,62,147,76,103,4), (56,80,104,55,151,77,102,5),
    (44,86,93,57,123,78,91,23), (44,75,87,39,128,70,86,2),
    (54,62,104,35,151,59,102,3), (57,63,104,39,151,60,100,4),
]
SIDE = [
    (83,78,133,43,167,69,120,5), (91,78,142,43,174,69,122,5),
    (94,79,141,47,173,70,122,4), (94,79,139,48,172,70,122,4),
    (119,67,160,23,170,34,124,3), (116,75,158,26,168,40,125,4),
    (121,67,161,24,173,34,130,4), (120,67,161,24,173,34,130,4),
    (47,81,95,32,138,53,81,4), (48,80,89,14,138,39,78,2),
    (92,98,156,64,182,82,124,5), (91,96,155,64,175,84,125,4),
    (77,75,132,42,168,78,121,4), (91,76,129,44,141,66,103,3),
    (81,83,116,48,123,62,71,4), (97,79,136,46,147,66,105,4),
    (62,87,105,50,127,65,79,25), (67,76,109,24,125,42,87,4),
    (60,76,93,24,104,41,74,5), (66,78,91,35,100,48,63,6),
]
# In back views only the star is visible. Explicit bounds exclude the
# separate floating star, spear and sparks above the casting poses.
BACK_STARS = [
    (95,35),(101,35),(94,35),(102,35),
    (97,27),(94,26),(96,26),(96,26),
    (103,37),(99,39),(99,36),(93,36),
    (94,51),(96,43),(92,65),(99,36),
    (93,80),(91,80),(84,87),(89,89),
]
VICTORY = (89,92,124,73,160,97,109,60)


def hood(n,x,y,r,g,b,alpha):
    x,y = x*2,y*2
    if 40 <= n < 60:
        u,v = BACK_STARS[n-40]
        zone = ((x-u)/23)**2+((y-v)/20)**2 < 1
    else:
        a,bottom,c,peak,d,right,top_x,top = (FRONT+SIDE+[VICTORY])[min(n,40)]
        # The lower margin follows the rolled hem. Follow the steeply
        # foreshortened edge in profile rather than painting across the face.
        hem = np.interp(x,[a,c,d],[bottom,peak,right])
        zone = (x>=a-2)&(x<=d+1)&(y>=top)&(y<=hem+2)
        if n==60:
            zone &= (x>86)&(y>60+.36*(x-110))
        if n==16:
            zone &= (x<102+.42*(y-23))&(x<121)
        if n==36:
            zone &= x<101+.56*(y-27)
        if n in (30,31):
            zone &= (x>106)|(y<83)
        if n in (24,25,26,27,33,34,35,36,37,38,39):
            zone &= (x>c-57)
        if n in (24,25,26,27,33,34,35,37,38,39):
            zone |= (x>=a-2)&(x<=d)&(y>=hem)&(y<hem+7)
            zone |= (x>=a-2)&(x<a+11)&(y>=bottom-5)&(y<bottom+15-(x-a)*.7)
        # The dark edge of the hood and the outer glow aren't embroidery.
        zone &= (y>top+4)&((r>190)|(y>=hem-5))
    # Pale cream ink and saturated amber both belong to the embroidery.
    # Detect the green/blue separation rather than an absolute saturation
    # cutoff, then recover antialiased edges locally at native resolution.
    core = zone&(g-b>13)&(r-b>18)&(g-b>.31*(r-b))&(r>153)
    edge = zone&(g-b>3)&(r>b)&(r>129)&(g-b>.17*(r-b))
    return (core|(edge&binary_dilation(core,iterations=2)))&(alpha>215)


# cx, cy, half width, half height, brow height. The opening and the
# eyebrows move separately from the peak of the embroidered hood.
OPENINGS = [
    (101,74,33,24,72),(100,74,33,24,72),(104,74,33,24,72),(107,74,33,24,72),
    (108,77,31,24,75),(104,77,31,24,75),(106,77,31,24,75),(108,77,31,24,75),
    (104,74,34,27,71),(104,68,32,27,63),(108,90,28,20,89),(108,78,30,25,76),
    (101,81,33,20,78),(99,76,30,22,74),(106,79,25,16,80),(104,78,28,21,76),
    (95,84,29,24,82),(88,71,29,29,69),(103,61,31,21,60),(103,61,30,20,60),
    (120,72,34,25,71),(131,74,32,24,71),(131,75,33,25,73),(128,76,33,24,74),
    (149,60,18,29,59),(146,65,18,30,64),(150,60,19,29,59),(149,60,19,29,59),
    (96,60,31,30,60),(98,49,32,30,48),(136,91,30,25,96),(134,91,30,25,96),
    (124,70,32,25,68),(116,70,18,24,76),(106,78,14,25,80),(125,76,15,26,80),
    (100,77,23,22,77),(100,54,20,31,54),(86,54,15,32,54),(83,59,11,27,59),
]


def face_colors(n,x,y,r,g,b):
    if 40<=n<60:
        return (np.zeros_like(x,dtype=bool),)*3
    cx,cy,w,h,brow = OPENINGS[n] if n<40 else (121,94,26,19,91)
    x,y = 2*x,2*y
    a,bottom,c,peak,d,right,*_ = (FRONT+SIDE+[VICTORY])[min(n,40)]
    hem = np.interp(x,[a,c,d],[bottom,peak,right])
    opening = ((x-cx)/w)**2+((y-cy)/h)**2<1
    opening &= (y>=hem)&(r>b+10)&(g>b)&(r>=g)
    # Separate the copper sheen of the bangs from the cheeks. The
    # eyelashes, mouth, and brown irises are not part of either material.
    skin = opening&(r>185)&(g>.62*r)&(b>.32*r)&(y>brow-6)
    # Recover peach shadow along the jaw and the eye rims, only below
    # the brow and connected to cheek color. Keep the copper fringe out.
    skin |= opening&binary_dilation(skin,iterations=2)&(r>124)&(g>.54*r)&(b>.28*r)&(y>brow+1)
    hair = opening&~skin&(g<.71*r)&(r>55)&((y<brow-2)|(np.abs(x-cx)>.77*w))
    return hair,skin,opening
