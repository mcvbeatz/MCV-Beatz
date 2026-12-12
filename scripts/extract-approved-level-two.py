"""Extract complete approved Level II sets without redrawing or reordering poses.
Coordinates use 1000px-wide inspection copies. Requires Pillow, NumPy, SciPy.
Incomplete characters are inventoried but retain their existing production art.
"""
from pathlib import Path
import hashlib, json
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
inventory={e:{'sources':{d:{'file':f,'sha256':hashlib.sha256((SOURCE/f).read_bytes()).hexdigest()} for d,f in files.items()},'missing':[d for d in ['front','side','back','victory'] if d not in files]} for e,files in INVENTORY.items()}
(SOURCE/'inventory.json').write_text(json.dumps(inventory,indent=2)+'\n')
entries=[]
def extract(direction,action,key,box,root,floor,height):
    name=INVENTORY['mirror'][direction if action!='victory' else 'victory']
    original=Image.open(SOURCE/name);ratio=original.width/1000
    box=tuple(round(x*ratio) for x in box)
    sprite=clean_source(original.crop(box),'mirror');bounds=sprite.getbbox()
    if not bounds:raise ValueError((name,box))
    sprite=sprite.crop(bounds);factor=min(1,210/(height*ratio))
    if factor<1:sprite=sprite.resize((round(sprite.width*factor),round(sprite.height*factor)),Image.Resampling.LANCZOS)
    meta=dict(direction=direction,action=action,key=key,source=name,sourceBox=list(box),sourceCrop=[box[0]+bounds[0],box[1]+bounds[1],box[0]+bounds[2],box[1]+bounds[3]],anchorX=(root*ratio-box[0]-bounds[0])*factor,anchorY=(floor*ratio-box[1]-bounds[1])*factor,height=height*ratio*factor)
    entries.append((sprite,meta))
for direction,ys,xs,roots,floors in [
 ('front',[0,142,283,418,551,750],[130,309,501,690,920],[211,407,588,780],[137,279,415,549,686]),
 ('side',[0,151,297,440,581,750],[118,300,512,724,1000],[203,404,617,824],[144,294,435,574,730]),
 ('back',[0,145,298,441,580,750],[155,341,527,712,1000],[225,412,600,787],[135,287,429,570,738]),
]:
    for row,action in enumerate(ACTIONS):
        for key in range(4):
            left,right=xs[key:key+2];top,bottom=ys[row:row+2]
            if direction=='side' and action=='throw':left,right=[118,295,485,710,1000][key:key+2]
            if direction=='back' and action=='throw':top=570
            extract(direction,action,key,(left,top,right,bottom),roots[key],floors[row],135)
extract('front','victory',0,(0,0,1000,1000),550,962,755)
W=2048;x=y=4;rh=0;frames=[];placements=[]
for sprite,meta in entries:
    if x+sprite.width+4>W:x=4;y+=rh+8;rh=0
    frames.append(dict(x=x,y=y,w=sprite.width,h=sprite.height,**meta));placements.append((sprite,x,y))
    x+=sprite.width+8;rh=max(rh,sprite.height)
atlas=Image.new('RGBA',(W,y+rh+4))
for sprite,x,y in placements:atlas.paste(sprite,(x,y))
atlas.save(OUT/'mirror-approved.webp',lossless=True,exact=True)
(OUT/'mirror-approved.json').write_text(json.dumps({'mirror':dict(height=200,frames=frames),'sources':list(inventory['mirror']['sources'].values()),'missing':[]},indent=2)+'\n')
preview=Image.new('RGB',(1000,2880),'#123c3d');d=ImageDraw.Draw(preview)
for i,(sprite,meta) in enumerate(entries):
    row,col=divmod(i,4);scale=120/meta['height'];sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.LANCZOS)
    px=col*250+115-round(meta['anchorX']*scale);py=row*180+155-round(meta['anchorY']*scale)
    d.line((col*250,row*180+155,col*250+249,row*180+155),fill='#657574');preview.paste(sprite,(px,py),sprite)
    d.text((col*250+4,row*180+3),f"{meta['direction']} {meta['action']} {meta['key']+1}",fill='#ffe6a0')
preview.save(REVIEW/'mirror-contact-sheet.png')
print('mirror',len(frames),atlas.size)
print('Pending:',{e:v['missing'] for e,v in inventory.items() if v['missing']})
