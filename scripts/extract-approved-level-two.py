"""Extract complete approved Level II sets without redrawing or reordering poses.
Coordinates use 1000px-wide inspection copies. Requires Pillow, NumPy, SciPy.
Supplied poses stay in their approved left-to-right order; measurements exclude labels.
"""
from pathlib import Path
import hashlib, json, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
from approved_sprite_tools import clean_source
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'art-source/level-two-approved';OUT=ROOT/'src/assets'
REVIEW=ROOT/'test-results/level-two-approved';REVIEW.mkdir(parents=True,exist_ok=True)
ACTIONS=['stand','run','damaged','strike','throw']
INVENTORY={
 'sun':{'side':'1-Sun-side.png','front':'17-Sun-front.png','victory':'19-sun-victory.png'},
 'spirit':{'back':'2-Spirit-back.png','side':'16-Spirit-side.png','victory':'22-Spirit-victory.png'},
 'apparition':{'side':'3-Apparition-side.png','victory':'7-Apparition-victory.png'},
 'smoke':{'back':'4-Smoke-back.png','victory':'21-Smoke-victory.png'},
 'gravity':{'back':'5-Gravity-back.png','side':'11-Gravity-side.png','victory':'8-ChatGPT-Image-Dec-11-2026-at-12_31_09-AM.png'},
 'mud':{'side':'6-Mud-side.png','front':'20-Mud-front.png','victory':'13-Mud-victory.png'},
 'cloud':{'side':'10-Cloud-side.png'},
 'blaze':{'side':'14-Blaze-side.png','victory':'15-Blaze-victory.png'},
 'mirror':{'front':'23-mirror-front.png','side':'18-mirror-side.png','back':'12-mirror-back.png','victory':'9-mirror-victory.png'},
}

INVENTORY['sun']['back']='26-Sun-back.png'
INVENTORY['spirit']['front']='33-Spirit-front.png'
INVENTORY['apparition'].update(front='32-Apparition-front.png',back='28-Apparition-back.png')
INVENTORY['smoke'].update(front='35-Smoke-front.png',side='24-Smoke-side.png')
INVENTORY['gravity']['front']='30-Gravity-front.png'
INVENTORY['mud']['back']='27-Mud-back.png'
INVENTORY['cloud'].update(front='25-Cloud-front.png',back='36-Cloud-back.png',victory='31-Cloud-victory.png')
INVENTORY['blaze'].update(front='29-Blaze-front.png',back='34-Blaze-back.png')
# Explicit cell boundaries, body roots and ground planes, measured on the
# supplied sheets at 1000px width. Effects are allowed beyond body height.
CONFIG={
 'sun':[
 ('front',[0,153,302,443,591,750],[123,310,520,738,1000],[200,410,620,840],[146,296,438,580,727],140),
 ('side',[0,152,300,445,578,750],[123,302,510,738,1000],[200,405,615,845],[148,293,440,574,725],140),
 ('back',[0,146,294,435,562,714],[125,303,510,720,1000],[210,410,610,825],[139,286,428,558,692],132)],
 'mud':[
 ('front',[0,158,297,438,584,750],[166,365,569,780,1000],[260,470,675,885],[150,290,432,572,729],145),
 ('side',[0,161,299,450,597,750],[162,357,562,767,1000],[255,455,655,865],[154,289,440,584,733],145),
 ('back',[0,157,298,440,583,750],[165,365,568,775,1000],[260,465,670,877],[145,290,434,575,733],140)],
 'spirit':[
 ('front',[0,154,298,440,585,750],[215,405,597,795,1000],[310,500,690,882],[148,293,435,581,739],140),
 ('side',[0,154,297,440,582,750],[215,407,599,796,1000],[315,510,705,895],[147,289,435,576,736],140),
 ('back',[0,154,297,440,582,750],[215,405,597,795,1000],[310,505,698,895],[147,289,435,576,736],140)],
 'apparition':[
 ('front',[0,153,304,456,604,750],[149,344,547,747,1000],[245,445,645,845],[144,294,444,592,744],140),
 ('side',[0,154,300,445,591,750],[145,330,533,746,1000],[242,440,638,840],[149,293,439,585,737],140),
 ('back',[0,158,304,443,597,750],[150,342,548,756,1000],[253,455,655,863],[150,299,450,592,744],140)],
 'smoke':[
 ('front',[0,145,286,429,568,750],[128,322,529,739,1000],[210,415,620,840],[138,281,422,558,706],135),
 ('side',[0,151,298,441,585,750],[125,322,538,779,1000],[230,447,670,885],[145,291,435,577,729],140),
 ('back',[0,146,286,428,571,750],[128,320,526,739,1000],[215,425,635,845],[140,281,422,566,726],135)],
 'gravity':[
 ('front',[0,154,304,450,588,750],[195,395,590,800,1000],[295,490,695,900],[146,294,445,581,734],140),
 ('side',[0,160,304,450,588,750],[200,380,580,789,1000],[295,490,690,875],[150,294,441,579,730],140),
 ('back',[0,154,304,450,588,750],[200,390,580,790,1000],[290,490,690,890],[140,290,440,580,737],135)],
 'cloud':[
 ('front',[0,155,301,449,590,750],[148,350,555,777,1000],[255,458,665,868],[149,295,441,582,735],140),
 ('side',[0,157,303,446,588,750],[146,352,561,779,1000],[260,470,677,882],[150,292,441,578,733],140),
 ('back',[0,155,301,447,588,750],[148,350,555,777,1000],[255,455,660,867],[147,292,439,579,733],140)],
 'blaze':[
 ('front',[0,161,303,450,591,750],[145,343,545,767,1000],[250,450,650,850],[154,297,443,583,736],145),
 ('side',[0,161,303,450,591,750],[145,343,545,767,1000],[250,450,650,850],[154,297,443,583,736],145),
 ('back',[0,161,303,450,591,751],[145,343,545,767,1000],[250,450,650,850],[153,294,442,581,732],140)],
 'mirror':[
 ('front',[0,142,283,418,551,750],[130,309,501,690,920],[211,407,588,780],[137,279,415,549,686],135),
 ('side',[0,151,297,440,581,750],[118,300,512,724,1000],[203,404,617,824],[144,294,435,574,730],135),
 ('back',[0,145,298,441,580,750],[155,341,527,712,1000],[225,412,600,787],[135,287,429,570,738],135)]}
VICTORY={'mirror':(550,962,755),'sun':(500,960,690),'spirit':(500,1120,940),
 'apparition':(500,1020,950),'smoke':(490,1120,920),'gravity':(500,1000,930),
 'mud':(500,850,700),'cloud':(520,1010,960),'blaze':(500,1005,970)}

def matte_sheet(im,element,direction):
    # Only these three exports have opaque backing. Work offline; never tint
    # the character or generate new poses. Enclosed pale highlights are kept.
    if (element,direction) not in [('sun','front'),('sun','side'),('blaze','side')]:
        return clean_source(im,element,neutral_matte=(element=='cloud' or (element in ['spirit','blaze'] and direction=='front')))
    a=np.array(im.convert('RGBA'));rgb=a[:,:,:3].astype(float)
    chroma=rgb.max(2)-rgb.min(2)
    black=element=='sun' and direction=='side'
    ink=(rgb.max(2)>35) if black else ((chroma>24)|(rgb.max(2)<125))
    mask=ndimage.binary_fill_holes(ink)
    if black:
        # Also clear enclosed black sheet gaps between limbs/cape, retaining
        # small dark eyes and linework within the approved artwork.
        gaps,_=ndimage.label(rgb.max(2)<12);areas=np.bincount(gaps.ravel())
        mask[(gaps>0)&(areas[gaps]>80)]=False
    labels,_=ndimage.label(mask);sizes=np.bincount(labels.ravel())
    mask[(labels>0)&(sizes[labels]<9)]=False
    distance=ndimage.distance_transform_edt(mask)
    coverage=np.where(distance>1.5,1,np.clip((rgb.max(2) if black else chroma)/70,0,1))*mask
    # Undo the sheet matte only at antialiased silhouette edges.
    bg=0 if black else 245
    rgb=np.clip((rgb-bg*(1-coverage[:,:,None]))/np.maximum(coverage[:,:,None],.01),0,255)
    a[:,:,:3]=rgb.astype('uint8');a[:,:,3]=(coverage*255).astype('uint8')
    return clean_source(Image.fromarray(a),element)

inventory={e:{'sources':{d:{'file':f,'sha256':hashlib.sha256((SOURCE/f).read_bytes()).hexdigest()} for d,f in files.items()},'missing':[d for d in ['front','side','back','victory'] if d not in files]} for e,files in INVENTORY.items()}
(SOURCE/'inventory.json').write_text(json.dumps(inventory,indent=2)+'\n')
entries=[]
def extract(direction,action,key,box,root,floor,height):
    name=INVENTORY[element][direction if action!='victory' else 'victory']
    original=Image.open(SOURCE/name);ratio=original.width/1000
    box=tuple(round(x*ratio) for x in box)
    sprite=matte_sheet(original.crop(box),element,direction if action!='victory' else 'victory');bounds=sprite.getbbox()
    if not bounds:raise ValueError((name,box))
    sprite=sprite.crop(bounds);factor=min(1,210/(height*ratio))
    if factor<1:sprite=sprite.resize((round(sprite.width*factor),round(sprite.height*factor)),Image.Resampling.LANCZOS)
    meta=dict(direction=direction,action=action,key=key,source=name,sourceBox=list(box),sourceCrop=[box[0]+bounds[0],box[1]+bounds[1],box[0]+bounds[2],box[1]+bounds[3]],anchorX=(root*ratio-box[0]-bounds[0])*factor,anchorY=(floor*ratio-box[1]-bounds[1])*factor,height=height*ratio*factor)
    entries.append((sprite,meta))
for element in (sys.argv[1:] or list(CONFIG)):
 entries=[]
 for direction,ys,xs,roots,floors,height in CONFIG[element]:
    for row,action in enumerate(ACTIONS):
        for key in range(4):
            left,right=xs[key:key+2];top,bottom=ys[row:row+2];root=roots[key]
            if element=='sun' and direction=='front' and key==0:
                if action=='strike':bottom=584
                if action=='throw':top=584
            if element=='cloud' and direction=='side' and action=='throw':
                left,right=[146,340,544,758,1000][key:key+2];root=[245,445,650,860][key]
            if element=='mirror':
                if direction=='side' and action=='throw':left,right=[118,295,485,710,1000][key:key+2]
                if direction=='back' and action=='throw':top=570
            if element=='mud' and direction=='side' and action=='throw':
                left,right=[162,332,518,729,1000][key:key+2];root=[238,425,615,810][key]
            if element=='blaze' and direction=='side' and action=='throw':root=[240,440,640,830][key]
            extract(direction,action,key,(left,top,right,bottom),root,floors[row],height)
 root,floor,height=VICTORY[element]
 original=Image.open(SOURCE/INVENTORY[element]['victory'])
 extract('front','victory',0,(0,0,1000,original.height/original.width*1000),root,floor,height)
 W=2048;x=y=4;rh=0;frames=[];placements=[]
 for sprite,meta in entries:
     if x+sprite.width+4>W:x=4;y+=rh+8;rh=0
     frames.append(dict(x=x,y=y,w=sprite.width,h=sprite.height,**meta));placements.append((sprite,x,y))
     x+=sprite.width+8;rh=max(rh,sprite.height)
 atlas=Image.new('RGBA',(W,y+rh+4))
 for sprite,x,y in placements:atlas.paste(sprite,(x,y))
 atlas.save(OUT/f'{element}-approved.webp',lossless=True,exact=True)
 (OUT/f'{element}-approved.json').write_text(json.dumps({element:dict(height=200,frames=frames),'sources':list(inventory[element]['sources'].values()),'missing':[]},indent=2)+'\n')
 preview=Image.new('RGB',(1000,2880),'#123c3d');d=ImageDraw.Draw(preview)
 for i,(sprite,meta) in enumerate(entries):
     row,col=divmod(i,4);scale=120/meta['height'];sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.LANCZOS)
     px=col*250+115-round(meta['anchorX']*scale);py=row*180+155-round(meta['anchorY']*scale)
     d.line((col*250,row*180+155,col*250+249,row*180+155),fill='#657574');preview.paste(sprite,(px,py),sprite)
     d.text((col*250+4,row*180+3),f"{meta['direction']} {meta['action']} {meta['key']+1}",fill='#ffe6a0')
 preview.save(REVIEW/f'{element}-contact-sheet.png')
 print(element,len(frames),atlas.size)
print('Pending:',{e:v['missing'] for e,v in inventory.items() if v['missing']})
