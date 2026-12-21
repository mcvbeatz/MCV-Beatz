// Pure catalog/color math shared by the renderer, rewards and tests.
// No combat values are read or modified. Only Fire has verified masks.
export const FIRE_SLOTS = ["outfit", "skin", "hair", "weapon"];
const choices = {
  outfit: [["azure", "Azure", "#458dcf"], ["jade", "Jade", "#438d6b"]],
  skin: [["copper", "Copper", "#b87547"], ["umber", "Umber", "#704638"]],
  hair: [["violet", "Violet", "#995cce"], ["silver", "Silver", "#a0b5c3"]],
  weapon: [["emerald", "Emerald", "#42cda2"], ["azure", "Azure", "#499fea"]],
};
export const FIRE_COSMETICS = FIRE_SLOTS.flatMap(slot => choices[slot].map(([color, name, hex], i) => ({
  id: `fire:${slot}:${color}`, slot, element: "fire", level: i ? 5 : 2,
  name: `Fire ${name} ${slot === "hair" ? "Flame Crest" : slot === "skin" ? "Face" : slot === "weapon" ? "Weapon Magic" : "Body"}`,
  color: hex, tone: color, source: `Fire mastery Level ${i ? 5 : 2}`,
})));
const byId = new Map(FIRE_COSMETICS.map(c => [c.id, c]));
export function fireColors(element, equipped = {}) {
  if (element !== "fire") return [];
  return FIRE_SLOTS.map(slot => {
    const c = byId.get(equipped?.[slot]);
    return c?.slot === slot ? c.color : null;
  });
}
export const fireColorKey = colors => colors.some(Boolean) ? colors.map(c => c || "-").join(":") : "";
export function rgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
}
function hsl(r, g, b) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  const h = !d ? 0 : (hi === r ? (g-b)/d + (g<b ? 6:0) : hi === g ? (b-r)/d+2 : (r-g)/d+4) / 6;
  return [h, d ? d / (1-Math.abs(2*l-1)) : 0, l];
}
function fromHsl(h, s, l) {
  const a = s * Math.min(l, 1-l);
  return [0, 8, 4].map(n => { const k=(n+h*12)%12; return l-a*Math.max(-1,Math.min(k-3,9-k,1)); });
}
export function paletteFor(colors) {
  return colors.map(c => c ? hsl(...rgb(c)) : null);
}
// Preserve source lightness ordering, white highlights, black shadows and alpha.
// Saturation follows the original pixel, so empty/white glow isn't flat-painted.
export function recolorPixel(r, g, b, target, strength) {
  const [, s, l] = hsl(r/255, g/255, b/255);
  const lightness = l ** (Math.log(target[2]) / Math.log(.5));
  const tint = fromHsl(target[0], s * target[1], lightness);
  return [r,g,b].map((v,i) => Math.round(v + (tint[i]*255-v)*strength));
}
export function recolorFrame(source, mask, atlasWidth, frame, colors) {
  const result = new Uint8ClampedArray(frame.w * frame.h * 4);
  // Only 511 possible lightness values in 8-bit source pixels. Compile the
  // tone curve once per frame, avoiding exponentiation and temporary arrays
  // for each pixel. Cached frames do not execute this code again.
  const palette = paletteFor(colors).map(t => t && {
    saturation: t[1],
    lightness: Float64Array.from({length:511}, (_,i) => (i/510) ** (Math.log(t[2])/Math.log(.5))),
    factors: [0,8,4].map(n => {const k=(n+t[0]*12)%12;return Math.max(-1,Math.min(k-3,9-k,1));}),
  });
  for (let y=0; y<frame.h; y++) for (let x=0; x<frame.w; x++) {
    const at=((frame.y+y)*atlasWidth+frame.x+x)*4, out=(y*frame.w+x)*4;
    const r=source[at],g=source[at+1],b=source[at+2],alpha=source[at+3];
    result[out]=r;result[out+1]=g;result[out+2]=b;result[out+3]=alpha;
    const target=palette[mask[at]-1],strength=mask[at+1]/255;
    if (!target || !alpha || !strength) continue;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),sum=hi+lo;
    const denominator=255-Math.abs(sum-255);
    const saturation=denominator ? (hi-lo)/denominator : 0;
    const lightness=target.lightness[sum],a=target.saturation*saturation*Math.min(lightness,1-lightness);
    result[out]=Math.round(r+((lightness-a*target.factors[0])*255-r)*strength);
    result[out+1]=Math.round(g+((lightness-a*target.factors[1])*255-g)*strength);
    result[out+2]=Math.round(b+((lightness-a*target.factors[2])*255-b)*strength);
  }
  return result;
}
