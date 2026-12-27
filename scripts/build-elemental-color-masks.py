"""Build native-resolution, disjoint material masks and an auditable contact sheet.
Never resize/repaint source art. Review gates live separately from generated masks.
Run after extraction when an atlas changes. Pillow/numpy required.
"""
from pathlib import Path
import json,hashlib,colorsys,sys
import numpy as np
from sun_weights import build_sun, NAMES as SUN_REGIONS
from PIL import Image,ImageDraw
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1];ASSETS=ROOT/'src/assets'
OUT=ASSETS/'material-masks';OUT.mkdir(exist_ok=True)
REVIEW=ROOT/'docs/review/elemental-colors';REVIEW.mkdir(parents=True,exist_ok=True)
REGIONS={
'light':['hair','skin','trim'],'dark':['skin','garb'],'water':['skin','outfit'],'air':['jewels','under'],'earth':['skin','under'],'ice':['frost','skin','garb'],
'mud':['skin','armor'],'spirit':['power','skin','armor'],'mirror':['armor','spear','cloak'],'sun':SUN_REGIONS,'blaze':['heat','radiance','hair'],'cloud':['skin','outfit'],'smoke':['skin','darkness','heat'],'gravity':['skin','darkness','crystal'],'apparition':['garb','armor'],'abyssal':['power','under','armor'],'demonic':['darkness','heat'],'divine':['brightness','radiance','spear'],'multi-dimensional':['cloak','armor','power'],'lightning':['cloak','power','armor'],'invincible':['skin','hair','cloak','armor'],'phoenix':['heat','brightness'],'terraformer':['armor','aura'],'sanctuary':['cloak','skin','water']}

def regions(e,p,f):
 rgb=p[:,:,:3].astype(float)/255;hi=rgb.max(2);lo=rgb.min(2);delta=hi-lo
 hue=np.zeros_like(hi);safe=np.maximum(delta,1e-9)
 for ch,expr in [(2,4+(rgb[:,:,0]-rgb[:,:,1])/safe),(1,2+(rgb[:,:,2]-rgb[:,:,0])/safe),(0,((rgb[:,:,1]-rgb[:,:,2])/safe)%6)]:
  where=(hi==rgb[:,:,ch])&(delta>0);hue[where]=expr[where]*60
 sat=delta/np.maximum(hi,1e-9);light=(hi+lo)/2
 yy,xx=np.indices(hi.shape);height=f.get('height',200)
 x=(xx-f['anchorX'])/height;y=(f['anchorY']-yy)/height
 head=(y>.57)&(y<.88)&(abs(x)<.21)
 warm=(hue>15)&(hue<43)&(sat>.22)
 skin=warm&head&(light>.32)&(light<.87)
 # Human face is a connected warm region, not the entire upper-body rectangle.
 # Back-facing poses never expose a face. Avoid eyes, hair, gold trim and hoods.
 if e in ['light','dark','ice','spirit','smoke','gravity','invincible']:
  skin=np.zeros_like(head)
  if f.get('direction')!='back':
   side=f.get('direction')=='side'
   cx=.22 if side else 0; cy=.64 if side else .58
   area=(abs(x-cx)<.38)&(y>.4)&(y<.82)
   candidate=area&(hue>12)&(hue<43)&(sat>.22)&(sat<.8)&(light>.48)&(p[:,:,3]>128)
   labels,count=ndimage.label(candidate);scores=[]
   for label,region in enumerate(ndimage.find_objects(labels),1):
    if region is None:continue
    match=labels==label;size=match.sum()
    if size<12:continue
    distance=((x[match].mean()-cx)**2+(y[match].mean()-cy)**2)
    scores.append((size/(1+distance*100),label))
   if scores:
    label=max(scores)[1];skin=labels==label
    expanded=ndimage.binary_dilation(skin,iterations=2)
    skin|=expanded&area&(hue>12)&(hue<43)&(sat>.2)&(sat<.82)&(light>.35)&(p[:,:,3]>0)
 gold=(hue>=35)&(hue<70)&(sat>.28)
 blue=(hue>165)&(hue<215)&(sat>.22)
 deep=(hue>=215)&(hue<290)&(hi<.75)&(sat>.2)
 pale=(sat<.22)&(light>.48)
 red=((hue<28)|(hue>345))&(sat>.4)
 purple=(hue>255)&(hue<330)&(sat>.22)
 defs={
  'light':[warm&head&(light<=.32),skin,gold],
  'dark':[skin,deep],
  'water':[blue,deep],
  'air':[blue,deep&(hi<.5)],
  'earth':[(hue>40)&(hue<85)&(sat>.2),(hue>12)&(hue<=40)&(sat>.22)],
  'ice':[blue,skin,deep],
  'mud':[(hue>125)&(hue<195)&(sat>.12),(hue>15)&(hue<62)&(sat>.2)],
  'spirit':[blue|(warm&head&(light<=.32)),skin,gold|pale],
  'mirror':[gold|(warm&~head),(gold|pale)&(x<-.32)&(y>.35),pale],
  'blaze':[red&~(y>.76),gold,red&(y>.76)],
  'cloud':[blue,deep],
  'smoke':[skin,((hue>230)&(hi<.48))|((hi<.2)&(sat>.08)),red],
  'gravity':[skin,purple&(light<.35),purple&(light>=.35)],
  'apparition':[deep,gold|pale],
  'abyssal':[blue&(hi>.45),hi<.2,(sat<.4)&(hi>=.2)],
  'demonic':[((hue>275)&(hi<.5))|((hi<.22)&(sat>.08)),red],
  'divine':[pale,gold,(gold|pale)&(x<-.3)],
  'multi-dimensional':[purple&((abs(x)>.22)|(y>.67)),gold|(purple&(abs(x)<=.22)&(y<=.67)&(hi<.7)),purple&(hi>=.7)],
  'lightning':[pale,gold&(abs(x)>.3),gold],
  'invincible':[skin,gold&(y>.76),pale,(hue>15)&(hue<70)&(sat>.28)],
  'phoenix':[red|gold,pale],
  'terraformer':[gold|(purple&(abs(x)<.3)),purple&(abs(x)>=.3)],
  'sanctuary':[pale,(hue>65)&(hue<165)&(sat>.2),blue],
 }
 result=np.zeros((*hi.shape,3),dtype=np.uint8)
 # First matching region owns the pixel exclusively; no blended hue contamination.
 for i,match in enumerate(defs[e]):
  take=match&(p[:,:,3]>0)&(result[:,:,0]==0)
  result[:,:,0][take]=i+1;result[:,:,1][take]=255
 result[:,:,2]=np.round(np.clip(1-y,0,1)*255).astype('uint8')
 result[result[:,:,0]==0]=0
 return result

targets=set(sys.argv[1:])
manifest=json.loads((OUT/"manifest.json").read_text()) if targets and (OUT/"manifest.json").exists() else {}
for e,labels in REGIONS.items():
 if targets and e not in targets:continue
 if e=='sun':
  manifest[e]=build_sun(ASSETS,OUT)
  continue
 if e in ['ice','abyssal']:stems=[e+'-core','ice-abyssal-victory']
 elif e=='sanctuary':stems=['new-fusions','new-fusions-motion','new-fusions-reactions','cast-special','run-inbetweens-others','run-contacts-others','run-repair-sanctuary']
 else:stems=[e+'-approved']
 manifest[e]=[];review=[]
 for stem in stems:
  meta=json.loads((ASSETS/(stem+'.json')).read_text());spec=meta.get(e)
  if not spec:continue
  fs=spec.get('frames',[spec]);a=np.array(Image.open(ASSETS/(stem+'.webp')).convert('RGBA'));packed=np.zeros(a.shape[:2]+(3,),np.uint8)
  counts=[];values=[[] for _ in labels]
  for i,f in enumerate(fs):
   f={'height':spec.get('height',200),**f};x,y,w,h=[f[k] for k in ['x','y','w','h']]
   pix=a[y:y+h,x:x+w];mask=regions(e,pix,f);packed[y:y+h,x:x+w]=mask
   counts.append([int((mask[:,:,0]==k+1).sum()) for k in range(len(labels))])
   lum=(pix[:,:,:3]*[.2126,.7152,.0722]).sum(2)/255
   for k in range(len(labels)):values[k].extend(lum[(mask[:,:,0]==k+1)&(pix[:,:,3]>100)].tolist())
   # Original and exclusive region overlays for every pose, aligned to ground.
   review.append((stem,i,pix,mask,f))
  key=e+'-'+stem;Image.fromarray(packed).save(OUT/(key+'.png'),optimize=True)
  manifest[e].append(dict(atlas=stem,mask=key+'.png',width=a.shape[1],height=a.shape[0],frames=len(fs),counts=counts,references=[float(np.percentile(v,60)) if v else .5 for v in values],sha256=hashlib.sha256((ASSETS/(stem+'.webp')).read_bytes()).hexdigest()))
 # First pose, moving side, back and victory; full mask native pixels remain auditable.
 chosen=[review[i] for i in sorted(set([0,min(24,len(review)-1),min(40,len(review)-1),len(review)-1]))]
 sheet=Image.new('RGB',((len(labels)+1)*190,len(chosen)*200),'#123c3d');d=ImageDraw.Draw(sheet)
 colors=[(245,89,136),(64,210,196),(231,191,74),(155,130,240)]
 for row,(stem,i,pix,mask,f) in enumerate(chosen):
  for col in range(len(labels)+1):
   shown=pix.copy()
   if col:
    take=mask[:,:,0]==col;shown[take,:3]=np.array(colors[col-1]);shown[~take,3]=(shown[~take,3]*.22).astype('uint8')
   im=Image.fromarray(shown);scale=125/f['height'];im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
   sheet.paste(im,(col*190+95-round(f['anchorX']*scale),row*200+177-round(f['anchorY']*scale)),im)
   d.text((col*190+5,row*200+4),('Original' if col==0 else labels[col-1])+f' / {i}',fill='#ffe4a0')
 sheet.save(REVIEW/(e+'-regions.png'))
 print(e,sum(m['frames'] for m in manifest[e]),[sum(sum(c) for c in m['counts']) for m in manifest[e]],flush=True)
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

reviewed=json.loads((OUT/'reviewed.json').read_text())
urls={entry['mask']:"new URL('./assets/material-masks/"+entry['mask']+"', import.meta.url).href" for e in reviewed for entry in manifest[e]}
(ROOT/'src/material-mask-urls.js').write_text('// Generated by build-elemental-color-masks.py; only reviewed assets ship.\nexport default {\n'+''.join('  '+json.dumps(k)+': '+v+',\n' for k,v in urls.items())+'};\n')

(OUT/'runtime.json').write_text(json.dumps({e:[{k:v for k,v in entry.items() if k not in ['counts','frames']} for entry in manifest[e]] for e in reviewed},indent=2)+'\n')
