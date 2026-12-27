import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const audit=JSON.parse(readFileSync(new URL('../../art-source/base-approved/cleanup/audit.json',import.meta.url)));
for(const [element,record] of Object.entries(audit))test(`${element}: cleanup changes only reviewed background pixels and preserves alignment`,async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async({element,record})=>{
  const load=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;});
  const data=image=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,c.width,c.height).data;};
  const atlas=await load(`/src/assets/${element}-approved.webp`),removed=await load(`/art-source/base-approved/cleanup/${element}-removed.png`);
  const clean=data(atlas),changes=data(removed);let count=0,bad=0;
  for(let i=0;i<changes.length;i+=4)if(changes[i+3]){count++;if(clean[i]||clean[i+1]||clean[i+2]||clean[i+3])bad++;}
  // Exact retained RGBA bytes are verified by verify-background-gaps.py.
  // Browser Canvas premultiplies/unpremultiplies translucent edge colors;
  // here verify all reviewed holes actually render transparently.
  return {dimensions:[atlas.width,atlas.height],count,bad};
 },{element,record});
 expect(result).toEqual({dimensions:record.dimensions,count:record.removedPixels,bad:0});
 const metadata=readFileSync(new URL(`../../src/assets/${element}-approved.json`,import.meta.url));
 expect(createHash('sha256').update(metadata).digest('hex')).toBe(record.metadataSha256);
 expect(JSON.parse(metadata)[element].frames).toHaveLength(61);
});
