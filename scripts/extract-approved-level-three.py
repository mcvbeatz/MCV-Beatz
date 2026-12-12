"""Extract supplied Level III artwork; no drawing/generation or gameplay changes.
Measured coordinates below use 1000px-wide inspection copies. Requires Pillow,
NumPy and SciPy. Originals remain verbatim; metadata records their hashes.
"""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'art-source/level-three-approved';OUT=ROOT/'src/assets'
REVIEW=ROOT/'test-results/level-three-approved';REVIEW.mkdir(parents=True,exist_ok=True)
ACTIONS=['stand','run','damaged','strike','throw']
SHEETS=[
('invincible','front','9-Invincible-Front.png',[0,150,298,437,587,750],[202,383,578,777,1000],[278,476,673,873],[143,290,430,580,738],140),
('invincible','side','3-Invincible-Side.png',[0,153,296,442,589,750],[201,385,580,785,1000],[290,490,690,890],[148,290,436,582,739],140),
('invincible','back','4-Invincible-Back.png',[0,151,295,438,589,750],[204,393,593,793,1000],[291,490,692,892],[146,288,432,580,737],140),
('multi-dimensional','front','8-Multidimensional-front.png',[0,155,308,450,590,750],[157,359,570,780,1000],[262,466,677,883],[144,291,435,579,728],135),
('multi-dimensional','side','7-Multidimensional-side.png',[0,160,310,455,596,750],[155,365,576,801,1000],[269,475,690,905],[149,299,449,586,738],140),
('multi-dimensional','back','10-Multidimensional-back.png',[0,158,301,447,590,750],[163,367,577,789,1000],[269,477,685,896],[149,292,438,581,731],140),
('phoenix','front','15-Phoenix-front.png',[0,154,296,440,585,750],[177,381,588,792,1000],[276,482,690,897],[148,297,444,588,731],140),
('phoenix','side','12-Phoenix-side.png',[0,155,297,440,583,750],[171,379,588,793,1000],[280,488,695,902],[146,292,438,583,731],140),
('phoenix','back','14-Phoenix-back.png',[0,152,294,432,577,750],[177,381,589,794,1000],[276,481,689,896],[145,286,425,570,715],140),
('terraformer','front','11-Terraformer-front.png',[0,151,295,441,583,750],[184,377,575,777,1000],[278,477,677,877],[141,281,426,567,717],135),
('terraformer','back','2-Terraformer-back.png',[0,153,298,441,581,750],[180,375,570,766,1000],[270,468,664,861],[139,284,426,564,714],135),
('divine','back','19-Divine-back.png',[0,149,295,442,590,750],[187,386,592,794,1000],[287,488,692,893],[143,285,432,579,728],132),
]
VICTORIES={
'invincible':('1-Invincible-Victory.png',(0,0,1000,1091),510,1003,870),
'multi-dimensional':('6-Multidimensional-victory.png',(0,0,1000,1095),513,1007,750),
'phoenix':('13-Phoenix-victory.png',(0,0,1000,1091),507,920,850),
 'terraformer':('5-Terraformer-victory.png',(0,0,1000,750),514,685,615),
 'divine':('18-Divine-Elemental-Sprite-Sheet-1-.png',(697,350,1000,650),841,606,240),
}
entries={e:{} for e in VICTORIES}

def clean_source(im,element):
    a=np.array(im.convert('RGBA'));rgb=a[:,:,:3].astype(float);alpha=a[:,:,3].astype(float)
    if element=='phoenix':
        # The supplied Phoenix alpha still contains an opaque neutral sheet
        # backing. Isolate the saturated flame/feather silhouette, retaining
        # enclosed light-colored armor and blade highlights.
        chroma=rgb.max(2)-rgb.min(2)
        ink=(chroma>70) & (alpha>100) & (rgb[:,:,0]>rgb[:,:,2]+45)
        mask=ndimage.binary_fill_holes(ink)
        alpha=np.minimum(alpha,np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.45))))
    else:
        # Discard very faint leftover sheet backing while retaining translucent
        # magic, antialiasing, and original RGB pixels.
        alpha=np.clip((alpha-24)*255/231,0,255)
    labels,n=ndimage.label(alpha>12);sizes=np.bincount(labels.ravel())
    alpha[(labels>0)&(sizes[labels]<8)]=0
    # Remove only detached components cut by a cell boundary (plaque tips or a
    # neighboring pose), and detached flat neutral ground shadows. The renderer
    # already draws the world shadow. Keep separate spell/projectile artwork.
    for label,region in enumerate(ndimage.find_objects(labels),1):
        if region is None:continue
        yy,xx=region;component=labels==label
        touches=yy.start==0 or xx.start==0 or yy.stop==alpha.shape[0] or xx.stop==alpha.shape[1]
        neutral=np.mean(rgb.max(2)[component]-rgb.min(2)[component])<28
        flat=(xx.stop-xx.start)>4*(yy.stop-yy.start)
        if (touches and sizes[label]<1500) or (neutral and flat and sizes[label]<3000):alpha[component]=0
    a[:,:,3]=alpha.astype('uint8');a[a[:,:,3]==0,:3]=0
    return Image.fromarray(a)

def extract(element,direction,action,key,name,box,root,floor,height,source_key=None):
    original=Image.open(SOURCE/name);ratio=original.width/1000
    box=tuple(round(x*ratio) for x in box)
    sprite=clean_source(original.crop(box),element)
    bounds=sprite.getbbox()
    if not bounds:raise ValueError((name,box))
    sprite=sprite.crop(bounds)
    # Preserve original resolution for normal cells. Large victory crops use
    # the same useful resolution as animation frames, not an entire poster.
    factor=min(1,210/(height*ratio))
    if factor<1:sprite=sprite.resize((round(sprite.width*factor),round(sprite.height*factor)),Image.Resampling.LANCZOS)
    meta=dict(direction=direction,action=action,key=key,source=name,sourceBox=list(box),sourceCrop=[box[0]+bounds[0],box[1]+bounds[1],box[0]+bounds[2],box[1]+bounds[3]],anchorX=(root*ratio-box[0]-bounds[0])*factor,anchorY=(floor*ratio-box[1]-bounds[1])*factor,height=height*ratio*factor)
    if source_key is not None:meta['sourceKey']=source_key
    entries[element][(direction,action,key)]=(sprite,meta)

for element,direction,name,ys,xs,roots,floors,height in SHEETS:
    for r,action in enumerate(ACTIONS):
        for col in range(4):
            left,right=xs[col:col+2];top,bottom=ys[r:r+2]
            if element=='multi-dimensional' and direction=='side' and r==3:
                left=[155,360,574,807][col];right=[360,574,807,1000][col]
            if element=='phoenix' and direction=='side' and r==3:
                left=[171,378,573,790][col];right=[378,573,790,1000][col]
            if element=='multi-dimensional' and direction=='back' and r in [3,4] and col==1:
                right=548 if r==3 else 537
            if element=='terraformer' and direction=='back':
                top=[0,151,290,432,568][r];bottom=[149,289,432,568,750][r]
            root=roots[col]
            if element=='phoenix' and direction=='side' and r==4:
                left=[171,373,565,775][col];right=[373,565,775,1000][col];root=[263,459,656,858][col]
            if element=='invincible' and direction=='back' and r==3:
                left=[204,390,570,790][col];right=[390,570,790,1000][col]
            if element=='invincible' and direction=='back' and r==4:
                left=[204,391,584,790][col];right=[391,584,790,1000][col]
            if element=='divine' and direction=='back':
                # Each source cell includes an extra ground ellipse below it.
                top=[0,158,310,458,601][r];bottom=[151,295,442,590,750][r]
            extract(element,direction,action,col,name,(left,top,right,bottom),root,floors[r],height)

# Divine has mixed pose strips, not the other characters' labelled 5x4 grid.
# Use supplied front idle/hurt/strike strips and supplied side hover/attack poses.
# No side-facing action is substituted for the authoritative back-facing row.
front='17-Divine-Elemental-Sprite-Sheet-2-.png'
for action,(row,keys) in {
 'stand':(0,[0,1,2,3]),'run':(0,[4,5,6,7]),
 'damaged':(2,[0,1,2,3]),'strike':(1,[1,2,3,4]),
 'throw':(1,[0,2,3,5]),
}.items():
    for k,col in enumerate(keys):
        ys=[25,242,473,680];xs=[0,123,248,374,501,629,751,878,1000]
        extract('divine','front',action,k,front,(xs[col],ys[row],xs[col+1],ys[row+1]),[64,190,316,441,566,690,817,944][col],[207,411,640][row],142,source_key=[row,col])
side='16-Divine-Elemental-Sprite-Sheet.png'
for action in ['stand','run','damaged']:
    keys=[0,1,2,3]
    for k,col in enumerate(keys):
        xs=[0,166,328,490,650]
        extract('divine','side',action,k,side,(xs[col],382,xs[col+1],555),[88,250,412,574][col],540,140,source_key=[2,col])
for action in ['strike','throw']:
    for k,col in enumerate([4,5,6,4]):
        xs=[552,691,849,1000];idx=col-4
        extract('divine','side',action,k,'16-Divine-Elemental-Sprite-Sheet.png',(xs[idx],0,xs[idx+1],166),[620,762,919][idx],149,137,source_key=[0,col])

for element,(name,box,root,floor,height) in VICTORIES.items():
    extract(element,'front','victory',0,name,box,root,floor,height)
    # Terraformer's side sheet is deliberately pending; never invent approved
    # poses or silently replace them with front art. Its partial atlas is review-only.
    missing=[];ordered=[]
    for direction in ['front','side','back']:
        for action in ACTIONS:
            for k in range(4):
                item=entries[element].get((direction,action,k))
                if item:ordered.append(item)
                else:missing.append(dict(direction=direction,action=action,key=k))
    ordered.append(entries[element][('front','victory',0)])
    W=2048;x=y=4;rh=0;frames=[];placements=[]
    for sprite,meta in ordered:
        if x+sprite.width+4>W:x=4;y+=rh+8;rh=0
        frames.append(dict(x=x,y=y,w=sprite.width,h=sprite.height,**meta));placements.append((sprite,x,y))
        x+=sprite.width+8;rh=max(rh,sprite.height)
    atlas=Image.new('RGBA',(W,y+rh+4))
    for sprite,x,y in placements:atlas.paste(sprite,(x,y))
    atlas.save(OUT/f'{element}-approved.webp',lossless=True,exact=True)
    sources=[dict(file=name,sha256=hashlib.sha256((SOURCE/name).read_bytes()).hexdigest()) for name in sorted(set(f['source'] for f in frames))]
    (OUT/f'{element}-approved.json').write_text(json.dumps({element:dict(height=200,frames=frames),'sources':sources,'missing':missing},indent=2)+'\n')
    preview=Image.new('RGB',(1000,((len(frames)+3)//4)*180),'#123c3d');d=ImageDraw.Draw(preview)
    for i,(sprite,meta) in enumerate(ordered):
        row,col=divmod(i,4);scale=120/meta['height'];sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.LANCZOS)
        px=col*250+115-round(meta['anchorX']*scale);py=row*180+155-round(meta['anchorY']*scale)
        d.line((col*250,row*180+155,col*250+249,row*180+155),fill='#657574');preview.paste(sprite,(px,py),sprite)
        d.text((col*250+4,row*180+3),f"{meta['direction']} {meta['action']} {meta['key']+1}",fill='#ffe6a0')
    preview.save(REVIEW/f'{element}-contact-sheet.png');print(element,len(frames),atlas.size,'pending',len(missing))
