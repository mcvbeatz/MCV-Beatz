"""Deterministic extraction of the supplied Lightning, Demonic and taller Invincible.
Coordinates measured on 1000px-wide inspection copies. Never redraw/reorder art.
"""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'art-source/elemental-refresh'; OUT=ROOT/'src/assets'
ACTIONS=['stand','run','damaged','strike','throw']
files={int(p.name.split('-')[0]):p for p in SRC.glob('*.png')}
images={k:Image.open(p).convert('RGBA') for k,p in files.items()}

def crop(n,box,root,floor,height,**meta):
    im=images[n]; ratio=im.width/1000; box=tuple(round(v*ratio) for v in box)
    a=np.array(im.crop(box)); rgb=a[:,:,:3].astype(float); alpha=a[:,:,3].astype(float)
    if n==4:
        # This export retains pale matte in low-alpha pixels. Separate it with
        # continuous coverage, retaining opaque highlights and dark purple smoke.
        # Hard chroma thresholds made holes in flame cores and jagged edges.
        chroma=rgb.max(2)-rgb.min(2)
        color=np.clip((chroma-45)/75,0,1)
        dark=np.clip((210-rgb.max(2))/70,0,1)
        opaque=np.clip((alpha-225)/25,0,1)
        confidence=np.maximum.reduce([color,dark,opaque])
        alpha*=np.clip((alpha-70)/170,0,1)*confidence
    alpha=np.clip((alpha-12)*255/243,0,255)
    labels,count=ndimage.label(alpha>8);sizes=np.bincount(labels.ravel());alpha[(labels>0)&(sizes[labels]<5)]=0
    # Discard neighboring cell fragments, keeping the complete central body.
    labels,count=ndimage.label(alpha>8);sizes=np.bincount(labels.ravel())
    main=1+np.argmax(sizes[1:]) if count else 0
    for label,region in enumerate(ndimage.find_objects(labels),1):
        if region is None or label==main:continue
        yy,xx=region
        touches=yy.start==0 or xx.start==0 or yy.stop==alpha.shape[0] or xx.stop==alpha.shape[1]
        if touches:alpha[labels==label]=0
    a[:,:,3]=alpha.astype('uint8');a[a[:,:,3]==0,:3]=0
    sprite=Image.fromarray(a);bounds=sprite.getbbox()
    if not bounds:raise ValueError((n,box))
    sprite=sprite.crop(bounds);factor=min(1,210/(height*ratio))
    if factor<1:sprite=sprite.resize((round(sprite.width*factor),round(sprite.height*factor)),Image.Resampling.LANCZOS)
    return sprite,dict(source=files[n].name,sourceBox=list(box),sourceCrop=[box[0]+bounds[0],box[1]+bounds[1],box[0]+bounds[2],box[1]+bounds[3]],anchorX=(root*ratio-box[0]-bounds[0])*factor,anchorY=(floor*ratio-box[1]-bounds[1])*factor,height=height*ratio*factor,**meta)

def pack(element,ordered):
    x=y=4;rh=0;frames=[];placements=[]
    for sprite,meta in ordered:
        if x+sprite.width+4>2048:x=4;y+=rh+8;rh=0
        frames.append(dict(x=x,y=y,w=sprite.width,h=sprite.height,**meta));placements.append((sprite,x,y));x+=sprite.width+8;rh=max(rh,sprite.height)
    atlas=Image.new('RGBA',(2048,y+rh+4))
    for sprite,x,y in placements:atlas.paste(sprite,(x,y))
    atlas.save(OUT/f'{element}-approved.webp',lossless=True,exact=True)
    sources=[dict(file=n,sha256=hashlib.sha256((SRC/n).read_bytes()).hexdigest()) for n in sorted(set(f['source'] for f in frames))]
    (OUT/f'{element}-approved.json').write_text(json.dumps({element:dict(height=200,frames=frames), 'sourceRoot':'art-source/elemental-refresh','sources':sources,'missing':[], 'fallbacks':[dict(direction=f['direction'],action=f['action'],reason=f['fallback']) for f in frames if 'fallback' in f]},indent=2)+'\n')
    review=Image.new('RGB',(1000,16*150),'#123c3d');d=ImageDraw.Draw(review)
    for i,(sprite,f) in enumerate(ordered):
        row,col=divmod(i,4);s=100/f['height'];sprite=sprite.resize((round(sprite.width*s),round(sprite.height*s)),Image.Resampling.LANCZOS)
        x=col*250+125-round(f['anchorX']*s);y=row*150+135-round(f['anchorY']*s)
        d.line((col*250,row*150+135,col*250+249,row*150+135),fill='#557677');review.paste(sprite,(x,y),sprite)
        d.text((col*250+5,row*150+5),f"{f['direction']} {f['action']} {f['key']+1}",fill='#ffe6a0')
    review.save(ROOT/f'docs/review/elemental-refresh/{element}-frames.png');print(element,atlas.size,len(frames))

for element,sheets,victory in [('invincible',[2,9,10],8),('demonic',[3,11,4],5)]:
    ordered=[]
    for direction,n in zip(['front','side','back'],sheets):
        xs=([200,388,586,787,1000] if element=='invincible' else [167,370,580,789,1000])
        roots=([287,487,687,887] if element=='invincible' else [273,479,685,891])
        ys=([0,159,300,444,591,750] if element=='invincible' else [0,153,301,448,596,750])
        floors=([153,297,439,586,738] if element=='invincible' else [148,295,442,590,740])
        if element=='invincible' and direction=='side':ys=[0,165,301,442,584,750];floors=[164,298,439,580,739]
        if element=='demonic':ys=[0,158,297,438,584,750];floors=[156,292,434,580,742]
        for r,action in enumerate(ACTIONS):
            for k in range(4):
                xx=xs;rr=roots
                if direction=='side' and r==4:
                    xx=[187,353,540,775,1000] if element=='invincible' else [160,355,563,776,1000]
                    rr=[275,470,663,861] if element=='invincible' else [270,475,681,886]
                ordered.append(crop(n,(xx[k],ys[r],xx[k+1],ys[r+1]),rr[k],floors[r],140,direction=direction,action=action,key=k))
    im=images[victory];h=im.height/im.width*1000
    ordered.append(crop(victory,(0,0,1000,h),500,h*.94,h*.88,direction='front',action='victory',key=0))
    pack(element,ordered)

# Lightning's approved mixed sheets have no back hurt/attack/cast strips.
# Keep the supplied back hover facing for those actions, never side/front art.
ordered=[]
for direction in ['front','side','back']:
    for action in ACTIONS:
        for k in range(4):
            n=7; row=0;cols=[0,1,2,3];extra={}
            if direction=='front':
                row={'stand':0,'run':5,'damaged':5,'strike':0,'throw':7}[action]
                if action=='damaged':extra['fallback']='Front hover; no dedicated front hurt strip supplied'
                if action=='strike':
                    # Sheet 6 has an explicit front-facing slash strip.
                    n=6;row=4;cols=[0,2,3,4]
            elif direction=='side':
                row={'stand':2,'run':1,'damaged':8,'strike':6,'throw':6}[action]
                if action in ['strike','throw']:cols=[1,3,4,6]
                if action=='damaged':cols=[1,2,3,4]
            else:
                row=3
                if action not in ['stand','run']:extra['fallback']='Back hover; no back hurt/strike/casting strip supplied'
            col=cols[k]
            if n==6:
                xs=[0,157,271,381,489,605,718,833,1000];ys=[365,435]
                box=(xs[col],ys[0],xs[col+1],ys[1]);root=[106,215,325,435,546,660,772,887][col];floor=435;height=66
            else:
                xs=[0,143,272,400,525,650,775,899,1000]
                ys=[0,98,190,284,379,469,555,645,740,831,944]
                roots=[80,207,335,460,580,705,830,943]
                if row==5:xs=[0,127,255,385,515,640,765,890,1000];roots=[60,195,320,450,580,705,830,943]
                if row==6:xs=[0,125,250,370,488,620,750,885,1000];roots=[60,185,310,440,560,700,825,940]
                if row==7:xs=[0,121,247,373,495,624,750,875,1000];roots=[55,180,310,435,560,690,815,943]
                if row==8:xs=[0,117,237,350,465,580,703,824,1000];roots=[55,180,295,410,525,640,760,900]
                box=(xs[col],ys[row],xs[col+1],ys[row+1]);root=roots[col];floor=ys[row+1]-9;height=80
                if row==8:
                    bounds=[(11,744,104,831),(124,745,225,832),(246,751,343,830),(366,754,466,832),(487,762,591,833),(619,764,719,830),(752,768,843,829),(862,759,953,833)]
                    box=bounds[col]
                if row==7:
                    bounds=[(11,656,110,745),(123,652,223,737),(240,651,350,737),(364,649,491,738),(497,641,623,738),(628,641,754,740),(759,641,883,740),(883,641,1000,741)]
                    box=bounds[col]
            ordered.append(crop(n,box,root,floor,height,direction=direction,action=action,key=k,sourceKey=[row,col],**extra))
ordered.append(crop(7,(883,830,1000,944),943,934,80,direction='front',action='victory',key=0,sourceKey=[9,9]))
pack('lightning',ordered)
