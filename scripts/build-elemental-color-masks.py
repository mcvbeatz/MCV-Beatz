"""Build native-resolution, disjoint material masks and an auditable contact sheet.
Never resize/repaint source art. Review gates live separately from generated masks.
Run after extraction when an atlas changes. Pillow, numpy and scipy required.
"""
from pathlib import Path
import json,hashlib,sys
import numpy as np
from scipy.ndimage import gaussian_filter, uniform_filter
from roster_masks import build_roster, RESERVED
from sun_weights import build_sun, NAMES as SUN_REGIONS
from PIL import Image,ImageDraw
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
 sat=delta/np.maximum(hi,1e-9)
 yy=np.indices(hi.shape)[0]
 y=(f['anchorY']-yy)/f.get('height',200)
 # Separate muted leather from bright amber fittings and yellow scales.
 brown=(hue>8)&(hue<35)&(sat>.24)&(hi<.65)&(rgb[:,:,1]<.41)
 # Only the deep plum of the armor and smoke belongs to Darkness.
 # Keep gold and the nearly white centers of the fire in Heat.
 # A soft burgundy edge surrounds each flame. Require red dominance
 # here so that low-saturation smoke doesn't break into isolated islands.
 fire=((hue<68)|(hue>354))&((sat>.26)|(hi>.74))&((hi>.71)|((sat>.68)&(hi>.22)))
 fire|=(hi>.87)&(sat<.28)
 if e=='demonic':
  density=uniform_filter(fire.astype(float),size=3)
  fire=(fire&(density>.24))|(density>.76)
  # Estimate local confidence only among painted pixels, so the outer
  # semi-transparent trail doesn't pick up a second alpha falloff.
  painted=p[:,:,3].astype(float)/255
  coverage=gaussian_filter(fire*painted,1.15)/np.maximum(1e-6,gaussian_filter(painted,1.15))
 dark=~fire
 defs={
  'earth':[(hue>40)&(hue<85)&(sat>.2),brown],
  'mud':[(hue>125)&(hue<195)&(sat>.12),(hue>15)&(hue<62)&(sat>.2)],
  'demonic':[dark,fire],
 }
 result=np.zeros((*hi.shape,3),dtype=np.uint8)
 # First matching region owns the pixel exclusively; no blended hue contamination.
 for i,match in enumerate(defs[e]):
  take=match&(p[:,:,3]>0)&(result[:,:,0]==0)
  result[:,:,0][take]=i+1;result[:,:,1][take]=255
 result[:,:,2]=np.round(np.clip(1-y,0,1)*255).astype('uint8')
 if e=='demonic':
  # Use the unused vertical fade channel for inward antialiasing.
  confidence=np.where(fire,coverage,1-coverage)
  result[:,:,2]=np.rint(255*np.clip((confidence-.18)/.72,0,1))
 result[result[:,:,0]==0]=0
 return result

targets=set(sys.argv[1:])
manifest=json.loads((OUT/"manifest.json").read_text()) if (OUT/"manifest.json").exists() else {}
if '--roster' in targets:
 index=sys.argv.index('--roster')+1
 selected=sys.argv[index+1:]
 unknown=set(selected)-set(REGIONS).difference(RESERVED)
 if unknown:
  sys.exit("Unknown roster mask(s): "+", ".join(sorted(unknown)))
 manifest.update(build_roster(sys.argv[index], ASSETS, OUT, REGIONS, selected))
for e,labels in REGIONS.items():
 if e not in RESERVED:continue
 if targets and e not in targets:continue
 if e=='sun':
  manifest[e]=build_sun(ASSETS,OUT)
  continue
 stems=[e+'-approved']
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
  if e=='demonic':manifest[e][-1]['encoding']='coverage8'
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
