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
export const FIRE_REGION_LABELS = {outfit: "Outer Flame", skin: "Inner Flame"};
export const FIRE_PALETTE_REVISION = 4;
// Same saved reward IDs, different authored color ramps for silhouette vs core.
export const FIRE_REGION_PALETTES = {
  outfit: {azure:"#2354bd",jade:"#188452",violet:"#7137c7",rose:"#b52b70",silver:"#78818f",copper:"#a44e27",umber:"#663b2c"},
  skin: {azure:"#76c4ff",jade:"#83efc5",violet:"#b18aff",rose:"#ff91c7",silver:"#d9e8f5",copper:"#ffbd82",umber:"#dba984"},
};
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
for (const c of FIRE_COSMETICS) {
  if (!c.hidden) c.color = FIRE_REGION_PALETTES[c.slot][c.tone];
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
// Each region gets its own fixed hue and monotonic tonal ramp. Never walk
// around the hue wheel between two colors: blue-to-yellow otherwise becomes
// saturated green. Contrasting ramps meet through a neutral shading bridge;
// neighboring hues (e.g. Azure/Violet) blend directly in RGB.
function hueGap(a,b) {
  const d=Math.abs(a-b)%1;
  return Math.min(d,1-d)*360;
}
export function usesNeutralBridge(palette) {
  return hueGap(palette[0]?.[0] ?? 10/360,palette[1]?.[0] ?? 50/360)>75;
}
function tone(lightness,target) {
  return lightness ** (Math.log(target)/Math.log(.5));
}
// Warm hue variation carries fine shading that HSL lightness alone discards
// (e.g. fully saturated orange and yellow both have L=.5). Retain that signal
// relative to each original red/yellow ramp, without brightening white details.
// The native outer ramp reaches orange at 18°; the inner ramp ends at yellow.
const SOURCE_RAMP_LUMA = [.2126+.7152*(18/60), .2126+.7152];
function shadeDetail(r,g,b,region) {
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
  const reference=lo+d*SOURCE_RAMP_LUMA[region];
  return reference ? Math.min(1,(.2126*r+.7152*g+.0722*b)/reference) : 1;
}
function mixRegions(outer,inner,t,bridge) {
  if(!bridge) return outer.map((v,c)=>Math.round(v+(inner[c]-v)*t));
  // Achromatic midpoint retains the average ramp lightness, never a third hue.
  const neutral=(Math.max(...outer)+Math.min(...outer)+Math.max(...inner)+Math.min(...inner))/4;
  return t<=.5 ? outer.map(v=>Math.round(v+(neutral-v)*t*2))
    : inner.map(v=>Math.round(neutral+(v-neutral)*(t-.5)*2));
}
export function recolorPixel(r,g,b,palette,innerWeight) {
  const [,s,l]=hsl(r/255,g/255,b/255),original=[r,g,b];
  if(!s || !palette.some(Boolean))return original;
  const t=innerWeight;
  if((!t&&!palette[0]) || (t===1&&!palette[1]))return original;
  const ramps=[0,1].map(i=>palette[i] ? fromHsl(palette[i][0],s*palette[i][1],tone(l*shadeDetail(r,g,b,i),palette[i][2])).map(v=>v*255) : original);
  return mixRegions(ramps[0],ramps[1],t,usesNeutralBridge(palette));
}
export function recolorFrame(source,mask,atlasWidth,frame,colors) {
  const result=new Uint8ClampedArray(frame.w*frame.h*4),palette=paletteFor(colors);
  const enabled=palette.some(Boolean),bridge=usesNeutralBridge(palette);
  const ramps=[0,1].map(i=>palette[i] && {
    lightness:Float64Array.from({length:4097},(_,step)=>tone(step/4096,palette[i][2])*255),
    amplitude:Float64Array.from({length:4097},(_,step)=>{
      const light=tone(step/4096,palette[i][2]);
      return Math.min(light,1-light)*palette[i][1]*255;
    }),
    factors:[0,8,4].map(n=>{const k=(n+palette[i][0]*12)%12;return Math.max(-1,Math.min(k-3,9-k,1));}),
  });
  const [outer,inner]=ramps;
  // No allocations or trigonometry in the pixel loop; cache hits skip it entirely.
  for(let y=0;y<frame.h;y++)for(let x=0;x<frame.w;x++){
    const at=((frame.y+y)*atlasWidth+frame.x+x)*4,out=(y*frame.w+x)*4;
    const r=source[at],g=source[at+1],b=source[at+2],alpha=source[at+3],weight=mask[at+1];
    result[out]=r;result[out+1]=g;result[out+2]=b;result[out+3]=alpha;
    if(!enabled||!alpha||(!mask[at]&&!weight)||(!weight&&!outer)||(weight===255&&!inner))continue;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,sum=hi+lo;
    if(!d)continue;
    const saturation=d/(255-Math.abs(sum-255)),t=weight/255;
    const luminance=.2126*r+.7152*g+.0722*b;
    const oi=Math.round(sum/510*Math.min(1,luminance/(lo+d*SOURCE_RAMP_LUMA[0]))*4096);
    const ii=Math.round(sum/510*Math.min(1,luminance/(lo+d*SOURCE_RAMP_LUMA[1]))*4096);
    const ol=outer?outer.lightness[oi]:sum/2,il=inner?inner.lightness[ii]:sum/2;
    const oa=outer?outer.amplitude[oi]*saturation:0,ia=inner?inner.amplitude[ii]*saturation:0;
    const or=outer?ol-oa*outer.factors[0]:r,og=outer?ol-oa*outer.factors[1]:g,ob=outer?ol-oa*outer.factors[2]:b;
    const ir=inner?il-ia*inner.factors[0]:r,ig=inner?il-ia*inner.factors[1]:g,ib=inner?il-ia*inner.factors[2]:b;
    if(!bridge){
      result[out]=Math.round(or+(ir-or)*t);result[out+1]=Math.round(og+(ig-og)*t);result[out+2]=Math.round(ob+(ib-ob)*t);
    }else{
      const neutral=(ol+il)/2;
      if(t<=.5){
        const mix=t*2;
        result[out]=Math.round(or+(neutral-or)*mix);result[out+1]=Math.round(og+(neutral-og)*mix);result[out+2]=Math.round(ob+(neutral-ob)*mix);
      }else{
        const mix=(t-.5)*2;
        result[out]=Math.round(neutral+(ir-neutral)*mix);result[out+1]=Math.round(neutral+(ig-neutral)*mix);result[out+2]=Math.round(neutral+(ib-neutral)*mix);
      }
    }
  }
  return result;
}
