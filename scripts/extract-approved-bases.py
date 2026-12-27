"""Reproducible extraction of the supplied base artwork, including the Dec 12 Air revisions, without generation.
Coordinates are measured on 1000px-wide reference copies. Preserve approved
left-to-right frame order. RGBA originals retain alpha; RGB sheets are matted.
Requires Pillow, numpy, scipy. Run from any directory.
"""
from pathlib import Path
import runpy
import hashlib, json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'art-source/base-approved'
OUT=ROOT/'src/assets'
REVIEW=ROOT/'test-results/base-approved'
REVIEW.mkdir(parents=True,exist_ok=True)
ACTIONS=['stand','run','damaged','strike','throw']
TARGETS=set(sys.argv[1:]) or {'earth','dark','water','fire','air'}
# element, direction, original, row cuts, column cuts, body centers, floors, body height
SHEETS=[
 ('earth','front','1-Earth-fronts.png',[0,170,293,437,582,750],[166,365,573,785,1000],[262,467,672,885],[160,285,430,577,732],155),
 ('earth','side','9-Earth-sides.png',[0,170,297,453,600,750],[165,350,560,749,1000],[260,458,653,847],[160,282,446,588,737],155),
 ('earth','back','3-Earth-backs.png',[0,162,287,429,566,750],[165,351,553,758,1000],[250,455,658,862],[150,278,422,556,730],145),
 ('dark','front','18-Dark-fronts.png',[0,145,286,426,566,752],[125,315,519,730,1000],[197,397,604,810],[134,277,419,553,704],126),
 ('dark','side','15-Dark-sides.png',[0,140,272,407,535,667],[125,305,513,748,1000],[202,408,610,826],[125,258,396,520,658],120),
 ('dark','back','7-Dark-backs.png',[0,151,289,433,571,705],[135,328,539,755,1000],[207,408,623,835],[140,281,423,561,696],126),
 ('water','front','19-Water-fronts.png',[0,151,296,441,582,750],[123,317,531,740,1000],[205,412,620,832],[141,284,430,569,717],138),
 ('water','side','11-Water-sides.png',[0,157,302,444,585,750],[123,318,531,744,1000],[208,417,629,841],[144,292,432,572,720],138),
 ('water','back','4-Water-backs.png',[0,154,297,440,580,750],[132,332,543,750,1000],[213,427,638,852],[140,285,429,569,722],138),
 ('fire','front','16-Fire-fronts.png',[0,143,282,421,561,750],[123,328,540,750,1000],[207,418,628,838],[136,271,410,544,691],132),
 ('fire','side','14-Fire-sides.png',[0,146,274,407,535,750],[120,323,527,742,1000],[192,403,610,829],[136,265,398,528,655],132),
 ('fire','back','10-Fire-backs.png',[0,146,276,412,548,750],[131,336,550,761,1000],[197,409,623,837],[135,265,398,535,695],132),
 ('air','front','21-Air-front-adjusted.png',[0,161,306,452,594,750],[152,354,559,762,1000],[256,458,665,870],[151,298,444,587,733],145),
 ('air','side','22-Air-side-adjusted.png',[0,160,301,449,590,750],[155,354,558,768,1000],[252,452,655,861],[151,296,442,583,734],145),
 ('air','back','23-Air-back-adjusted.png',[0,159,296,443,590,750],[156,355,562,770,1000],[257,459,663,870],[153,289,438,586,734],145),
]
VICTORIES={
 'earth':('6-Earth-victory.png',505,932,900),
 'dark':('8-Dark-victory-.png',538,946,665),
 'water':('20-Water-victory.png',506,920,676),
 'fire':('17-Fire-victory.png',504,858,825),
 'air':('13-Air-victory.png',510,955,920),
}

def matte(im, background_holes=(), pale_art=False, shadow_row=None):
    if im.mode=='RGBA':
        a=np.array(im)
        # Some exported sheets contain RGB noise at almost-zero alpha. Remove
        # invisible dust only; retain actual antialiasing and translucent effects.
        a[a[:,:,3]<4]=0
        return Image.fromarray(a)
    rgb=np.asarray(im.convert('RGB')).astype(np.int16)
    chroma=rgb.max(2)-rgb.min(2)
    ink=((chroma>10)|(rgb.min(2)<228)) if pale_art else ((chroma>15)|(rgb.max(2)<110))
    if shadow_row is not None:
        # Do not let a detached gray sheet shadow close a false white region
        # between the feet. Keep colored wind trails below the body.
        ink[max(0,shadow_row):] &= chroma[max(0,shadow_row):]>18
    # Revised Air RGB exports have nearly neutral silver hair and armor. Keep
    # their gray outlines and close tiny gaps before preserving white interiors.
    # Saturation-only matting cuts holes through these approved highlights.
    mask=ndimage.binary_fill_holes(ink | ndimage.binary_closing(ink) if pale_art else ink)
    if background_holes:
        holes,_=ndimage.label(mask & ~ink)
        sizes=np.bincount(holes.ravel())
        mask[(holes>0)&np.isin(sizes[holes],background_holes)]=False
    labels,_=ndimage.label(mask)
    sizes=np.bincount(labels.ravel());mask &= sizes[labels]>=9
    # Matte-colored antialias pixels need both partial alpha and removal of
    # the neutral backing; otherwise a bright checker fringe remains on teal.
    interior=ndimage.distance_transform_edt(mask)>2
    edge_opacity=(255-rgb.min(2))/50. if pale_art else chroma/80.
    opacity=np.where(interior,1.,np.clip(edge_opacity,0,1))*mask
    alpha=np.round(opacity*255).astype(np.uint8)
    corrected=rgb.astype(float)
    edge=(alpha>0)&(alpha<255)
    corrected[edge]=np.clip((rgb[edge]-245*(1-opacity[edge,None]))/opacity[edge,None],0,255)
    a=np.dstack((corrected.astype(np.uint8),alpha));a[alpha==0,:3]=0
    return Image.fromarray(a)

all_entries={e:[] for e in VICTORIES}
provenance={e:[] for e in VICTORIES}
for element,direction,name,ys,xs,roots,floors,height in SHEETS:
    if element not in TARGETS:continue
    path=SOURCE/name;original=Image.open(path);ratio=original.width/1000
    provenance[element].append(dict(file=name,sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    for row,action in enumerate(ACTIONS):
        for col in range(4):
            left,right=xs[col:col+2];top,bottom=ys[row:row+2]
            # Effects extend into otherwise blank column/row gutters.
            if element=='earth' and direction=='side' and row==1:
                left=[166,389,566,786][col];right=[389,561,786,1000][col]
            if element=='earth' and direction=='side' and row==4:
                left=[165,336,517,712][col];right=[336,516,715,1000][col]
            if element=='dark' and direction=='side' and row==4:
                left=[125,306,509,747][col]
            if element=='fire' and direction=='back' and row==3 and col>1: top=403
            if element=='fire' and direction=='back' and row==2 and col>1: bottom=403
            if element=='earth' and direction=='side' and row==3:
                left=[165,344,523,744][col];right=[344,523,744,1000][col]
            if element=='earth' and direction=='back' and row==3:
                left=[165,350,525,754][col];right=[350,525,754,1000][col]
                bottom=[566,566,560,566][col]
            if element=='earth' and direction=='back' and row==4 and col==2:top=560
            if element=='water' and direction=='side' and col==0 and row>0:left=132
            if element=='air' and direction=='side' and row==4:
                left=[145,335,530,744][col];right=[335,530,744,1000][col]
            if element=='fire' and direction=='side' and row==4:
                left=[120,312,519,739][col];right=[312,519,739,1000][col]
            if element=='fire' and direction=='front' and row==3 and col==0:bottom=558
            if element=='fire' and direction=='front' and row==4 and col==0:top=558
            if element=='fire' and direction=='back' and row==2 and col==0:bottom=407
            if element=='fire' and direction=='back' and row==3:
                if col==0:top=407
                bottom=[544,544,545,539][col]
            if element=='fire' and direction=='back' and row==4:
                top=[544,544,545,539][col]
                left=[131,336,550,772][col];right=[336,550,772,1000][col]
            if element=='dark' and direction=='back' and row==3:bottom=563
            if element=='dark' and direction=='back' and row==4:top=563
            box=tuple(round(v*ratio) for v in (left,top,right,bottom))
            shadow_row=None
            if element=='air' and direction in ['side','back']:
                shadow_top={'side':[145,288,435,578,728], 'back':[145,283,433,584,731]}[direction][row]
                shadow_row=round(shadow_top*ratio)-box[1]
            holes=()
            if element=='air' and direction=='back':
                # Measured neutral gaps between the approved feet, not armor.
                if row==3:holes=([697,717,706,638][col],)
                if row==4 and col==0:holes=(900,)
            clean=matte(original.crop(box), holes, pale_art=element=='air', shadow_row=shadow_row)
            a=np.array(clean)
            # Omit isolated sheet rules: thin horizontal lines spanning the crop.
            if element=='dark' and direction=='side' and row==4:
                a[max(0,round(664*ratio)-box[1]):]=0
            # Discard only tiny detached artifacts cut by the measured gutter,
            # such as a plaque tip or a neighboring effect at the row boundary.
            labels,n=ndimage.label(a[:,:,3]>8)
            for label,region in enumerate(ndimage.find_objects(labels),1):
                if region is None:continue
                yy,xx=region
                touches=yy.start==0 or xx.start==0 or yy.stop==a.shape[0] or xx.stop==a.shape[1]
                if touches and np.count_nonzero(labels==label)<200:
                    a[labels==label]=0
            clean=Image.fromarray(a);bounds=clean.getbbox()
            if not bounds:raise ValueError((name,row,col))
            clean=clean.crop(bounds)
            root=roots[col]
            if element=='earth' and direction=='side' and row==1: root=[277,471,677,874][col]
            if element=='earth' and direction=='side' and row==4: root=[251,431,604,795][col]
            if element=='air' and direction=='side' and row==4: root=[252,438,625,830][col]
            if element=='dark' and direction=='side' and row==1: root=[216,427,635,844][col]
            all_entries[element].append((clean,dict(direction=direction,action=action,key=col,source=name,sourceBox=list(box),sourceCrop=[box[0]+bounds[0],box[1]+bounds[1],box[0]+bounds[2],box[1]+bounds[3]],anchorX=round(root*ratio)-box[0]-bounds[0],anchorY=round(floors[row]*ratio)-box[1]-bounds[1],height=round(height*ratio))))
for element,(name,root,floor,height) in VICTORIES.items():
    if element not in TARGETS:continue
    path=SOURCE/name;im=Image.open(path);ratio=im.width/1000
    clean=matte(im, {'water':(55155,13358,36056),'dark':(48607,)}.get(element,()))
    # Shadow belongs to the world renderer. Keep rocks/magic, drop only the
    # detached neutral ellipse below the approved Air victory artwork.
    if element=='air':
        a=np.array(clean);a[round(982*ratio):]=0;clean=Image.fromarray(a)
    bounds=clean.getbbox();clean=clean.crop(bounds)
    factor=200/(height*ratio)
    clean=clean.resize((round(clean.width*factor),round(clean.height*factor)),Image.Resampling.LANCZOS)
    all_entries[element].append((clean,dict(direction='front',action='victory',key=0,source=name,sourceBox=[0,0,im.width,im.height],anchorX=(root*ratio-bounds[0])*factor,anchorY=(floor*ratio-bounds[1])*factor,height=200)))
    provenance[element].append(dict(file=name,sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    entries=all_entries[element]
    W=2048;x=y=4;row_h=0;frames=[];placements=[]
    for sprite,meta in entries:
        if x+sprite.width+4>W:x=4;y+=row_h+8;row_h=0
        frames.append(dict(x=x,y=y,w=sprite.width,h=sprite.height,**meta))
        placements.append((sprite,x,y));x+=sprite.width+8;row_h=max(row_h,sprite.height)
    atlas=Image.new('RGBA',(W,y+row_h+4))
    for sprite,x,y in placements:atlas.paste(sprite,(x,y))
    # A saturation-only blanket fill used to retain white backing in enclosed
    # gaps. Apply reviewed native-coordinate exclusions without repacking.
    if element in {'water','fire','dark'}:
        atlas,_=runpy.run_path(str(ROOT/'scripts/clean-base-background-gaps.py'))['clean_gaps'](element,atlas,frames)
    atlas.save(OUT/f'{element}-approved.webp',lossless=True,exact=True)
    (OUT/f'{element}-approved.json').write_text(json.dumps({element:dict(height=200,frames=frames), 'sources':provenance[element]},indent=2)+'\n')
    preview=Image.new('RGB',(1000,16*180),'#123c3d');d=ImageDraw.Draw(preview)
    for i,(sprite,meta) in enumerate(entries):
        row,col=divmod(i,4);scale=120/meta['height']
        sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.LANCZOS)
        px=col*250+115-round(meta['anchorX']*scale);py=row*180+153-round(meta['anchorY']*scale)
        d.line((col*250,row*180+153,col*250+249,row*180+153),fill='#657574')
        preview.paste(sprite,(px,py),sprite)
        d.text((col*250+4,row*180+2),f"{meta['direction']} {meta['action']} {meta['key']+1}",fill='#ffe6a0')
    preview.save(REVIEW/f'{element}-contact-sheet.png')
    print(element,len(frames),atlas.size)
