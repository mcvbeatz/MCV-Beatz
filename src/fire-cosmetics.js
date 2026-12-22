// Pure catalog/color math shared by the renderer, rewards and tests.
// No combat values are read or modified. Only Fire uses the two-region palette.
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
// Preserve existing reward IDs and slots for account/server compatibility.
// Retired hair/weapon IDs remain in the catalog but are never rendered or offered.
export const FIRE_COLOR_SLOTS = ["outfit", "skin"];
export const FIRE_REGION_LABELS = {outfit: "Red parts", skin: "Yellow parts"};
for (const c of FIRE_COSMETICS) {
  c.hidden = !FIRE_COLOR_SLOTS.includes(c.slot);
  if (!c.hidden) c.name = `Fire ${c.tone[0].toUpperCase()+c.tone.slice(1)} · ${FIRE_REGION_LABELS[c.slot]}`;
}
const extra = [["azure","Azure","#258aff"],["jade","Jade","#19c889"],["violet","Violet","#9c4dff"],["rose","Rose","#ef398b"],["silver","Silver","#b9b9b9"],["copper","Copper","#b87547"],["umber","Umber","#704638"]];
for (const slot of FIRE_COLOR_SLOTS) for (const [tone,label,color] of extra) {
  if (FIRE_COSMETICS.some(c=>c.slot===slot && c.tone===tone)) continue;
  const level = ["azure","copper","violet"].includes(tone) ? 2 : 5;
  FIRE_COSMETICS.push({id:`fire:${slot}:${tone}`,slot,element:"fire",level,
    name:`Fire ${label} · ${FIRE_REGION_LABELS[slot]}`,color,tone,source:`Fire mastery Level ${level}`});
}
const byId = new Map(FIRE_COSMETICS.map(c => [c.id, c]));
export function fireColors(element, equipped = {}) {
  if (element !== "fire") return [];
  return FIRE_COLOR_SLOTS.map(slot => {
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
// Replace hue, never alpha-blend a new layer over the original color. Keep
// every source pixel's HSL lightness and fine saturation variation. White
// highlights, dark outlines and transparent edges retain their source values.
const arc = (a,b) => ((b-a+.5)%1+1)%1-.5;
export function recolorPixel(r,g,b, palette, yellowWeight) {
  const [h,s,l] = hsl(r/255,g/255,b/255);
  if (!s || !palette.some(Boolean)) return [r,g,b];
  const t=yellowWeight, red=palette[0] || [0,1,.5], yellow=palette[1] || [1/6,1,.5];
  if ((!t && !palette[0]) || (t===1 && !palette[1])) return [r,g,b];
  // Retain hue variation outside the red-to-yellow interval (e.g. red's
  // subtle magenta edges). Both palettes interpolate along the shortest arc.
  const sourceHue=h>.5?h-1:h, detail=sourceHue-t/6;
  const hue=((red[0]+arc(red[0],yellow[0])*t+detail)%1+1)%1;
  return fromHsl(hue,s*(red[1]*(1-t)+yellow[1]*t),l).map(v=>Math.round(v*255));
}
export function recolorFrame(source, mask, atlasWidth, frame, colors) {
  const result = new Uint8ClampedArray(frame.w * frame.h * 4);
  const palette=paletteFor(colors),enabled=palette.some(Boolean);
  const red=palette[0] || [0,1,.5],yellow=palette[1] || [1/6,1,.5];
  const shift=new Float64Array(256),sat=new Float64Array(256);
  for(let i=0;i<256;i++){const t=i/255;shift[i]=red[0]+arc(red[0],yellow[0])*t-t/6;sat[i]=red[1]*(1-t)+yellow[1]*t;}
  for (let y=0; y<frame.h; y++) for (let x=0; x<frame.w; x++) {
    const at=((frame.y+y)*atlasWidth+frame.x+x)*4,out=(y*frame.w+x)*4;
    const r=source[at],g=source[at+1],b=source[at+2],alpha=source[at+3],weight=mask[at+1];
    result[out]=r;result[out+1]=g;result[out+2]=b;result[out+3]=alpha;
    if(!enabled||!alpha||(!mask[at]&&!weight)||(!weight&&!palette[0])||(weight===255&&!palette[1]))continue;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    if(!d)continue;
    let hue=(hi===r?(g-b)/d+(g<b?6:0):hi===g?(b-r)/d+2:(r-g)/d+4)/6;
    if(hue>.5)hue--;
    hue=((hue+shift[weight])%1+1)%1;
    const light=(hi+lo)/510,saturation=d/(255-Math.abs(hi+lo-255)),a=saturation*sat[weight]*Math.min(light,1-light);
    // Scalar channel work avoids allocating temporary arrays per source pixel.
    for(let c=0;c<3;c++){
      const k=((c===0?0:c===1?8:4)+hue*12)%12;
      result[out+c]=Math.round((light-a*Math.max(-1,Math.min(k-3,9-k,1)))*255);
    }
  }
  return result;
}
