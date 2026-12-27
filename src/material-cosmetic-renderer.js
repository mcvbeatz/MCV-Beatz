import manifest from './assets/material-masks/runtime.json' with { type:'json' };
import reviewed from './assets/material-masks/reviewed.json' with { type:'json' };
import { materialColors, recolorMaterials } from './elemental-colors.js';
import urls from './material-mask-urls.js';
const ready=new Map(),frames=new Map();
const LIMIT=16*1024*1024;let bytes=0;
function read(image){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);return ctx.getImageData(0,0,c.width,c.height).data;}
function load(entry){
 if(ready.has(entry.mask))return ready.get(entry.mask);
 const state={mask:null,promise:null};ready.set(entry.mask,state);
 state.promise=new Promise(resolve=>{
  if(typeof Image==='undefined'){resolve(false);return;}
  const im=new Image();im.onload=()=>{if(im.width!==entry.width||im.height!==entry.height){resolve(false);return;}const rgba=read(im),compact=new Uint8Array(rgba.length/2);
    for(let p=0;p<rgba.length;p+=4){compact[p/2]=rgba[p];compact[p/2+1]=rgba[p+2];}
    state.mask={data:compact};resolve(true);
    document.dispatchEvent(new Event("fusion-materials-ready"));};im.onerror=()=>resolve(false);
  im.src=urls[entry.mask];
 });
 return state;
}
export async function materialMasksReady(element){
 if(!reviewed[element]?.length)return false;
 return (await Promise.all((manifest[element]||[]).map(e=>load(e).promise))).every(Boolean);
}
export function materialFrame(element,image,f,equipped={}){
 const choices=materialColors(element,equipped).map(c=>c&&reviewed[element]?.includes(c.region)?c:null);
 if(!choices.some(Boolean))return null;
 const entry=(manifest[element]||[]).filter(e=>image.src.includes(e.atlas)).sort((a,b)=>b.atlas.length-a.atlas.length)[0];
 if(!entry||image.width!==entry.width||image.height!==entry.height)return null;
 const state=load(entry);if(!state.mask)return null;
 const id=`${entry.sha256}:${f.x},${f.y},${f.w},${f.h}:${choices.map(c=>c?.id||'-').join(',')}`;
 if(frames.has(id)){const c=frames.get(id);frames.delete(id);frames.set(id,c);return c;}
 const c=document.createElement('canvas');c.width=f.w;c.height=f.h;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
 const source=ctx.getImageData(0,0,f.w,f.h).data;
 ctx.putImageData(new ImageData(recolorMaterials(source,state.mask,image.width,f,choices,entry.references,true),f.w,f.h),0,0);
 frames.set(id,c);bytes+=f.w*f.h*4;
 while(bytes>LIMIT&&frames.size>1){const [key,old]=frames.entries().next().value;frames.delete(key);bytes-=old.width*old.height*4;}
 return c;
}
export const materialCacheStats=()=>({frames:frames.size,bytes,limit:LIMIT,maskBytes:[...ready.values()].reduce((n,s)=>n+(s.mask?.data.byteLength||0),0)});
