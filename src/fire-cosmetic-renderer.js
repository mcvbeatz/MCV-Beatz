import { FIRE_COSMETICS_ENABLED } from "./fire-cosmetic-release.js";
import { fireColors, fireColorKey, recolorFrame, FIRE_PALETTE_REVISION } from "./fire-cosmetics.js";
// Cropped frames, not complete alternate atlases: bounded to 8 MiB + source
// and mask buffers. No pixel processing on cache hits; no atlas mutation.
const LIMIT = 8 * 1024 * 1024, cache = new Map();
let bytes=0, mask=null, source=null, sourceImage=null;
const maskImage = !FIRE_COSMETICS_ENABLED || typeof Image === "undefined" ? null : new Image();
export const fireMasksReady = new Promise(resolve => {
  if (!maskImage) return resolve(false);
  maskImage.onload = () => {
    if (maskImage.width !== 2048 || maskImage.height !== 1523) return resolve(false);
    const c=document.createElement("canvas"); c.width=2048; c.height=1523;
    const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(maskImage,0,0);
    mask=ctx.getImageData(0,0,c.width,c.height).data;
    resolve(true);
  };
  maskImage.onerror=()=>resolve(false); // Retain original appearance if unavailable.
});
if (maskImage) maskImage.src = new URL("./assets/fire-cosmetic-regions.png",import.meta.url).href;
export function cosmeticFrame(element, image, f, equipped) {
  if (!FIRE_COSMETICS_ENABLED) return null;
  const colors=fireColors(element,equipped), key=fireColorKey(colors);
  if (!key || !mask || image.width !== 2048 || image.height !== 1523) return null;
  if (sourceImage !== image) {
    const c=document.createElement("canvas"); c.width=image.width;c.height=image.height;
    const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0);
    source=ctx.getImageData(0,0,c.width,c.height).data; sourceImage=image;
    cache.clear();bytes=0;
  }
  const id=`v${FIRE_PALETTE_REVISION}:${f.x},${f.y},${f.w},${f.h}:${key}`;
  if (cache.has(id)) { const hit=cache.get(id);cache.delete(id);cache.set(id,hit);return hit; }
  const canvas=document.createElement("canvas"); canvas.width=f.w;canvas.height=f.h;
  canvas.getContext("2d").putImageData(new ImageData(recolorFrame(source,mask,image.width,f,colors),f.w,f.h),0,0);
  cache.set(id,canvas);bytes+=f.w*f.h*4;
  while (bytes>LIMIT && cache.size>1) {
    const [old,value]=cache.entries().next().value; cache.delete(old);bytes-=value.width*value.height*4;
  }
  return canvas;
}
export function fireCacheStats() { return {frames:cache.size,bytes,limit:LIMIT}; }
