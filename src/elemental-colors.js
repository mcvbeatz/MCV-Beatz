import reviewed from "./assets/material-masks/reviewed.json" with { type: "json" };
// Presentation-only material catalog. Region IDs are stable account preferences;
// neither these palettes nor their masks are consulted by combat physics.
const palettes = {
  colors: {azure:'#285fbc',jade:'#267e60',violet:'#7848ad',rose:'#ad477b',gold:'#c99c3d',white:'#dfe5ee'},
  noRed: {azure:'#285fbc',jade:'#267e60',violet:'#684aad',gold:'#c99c3d',white:'#dfe5ee'},
  blue: {azure:'#268be0',glacier:'#84d7ef',deep:'#2755a0',clear:'#e2f7ff'},
  dark: {midnight:'#17263b',onyx:'#27272f',plum:'#392b45',pine:'#203b35',white:'#e0e6ee'},
  bright: {azure:'#8acbfa',jade:'#86d9b3',violet:'#baa0e8',gold:'#f2d581',white:'#eef4fc'},
  skin: {porcelain:'#f2c9ad',sand:'#cf9d71',copper:'#ad7150',umber:'#734b39'},
  earthBright: {sand:'#d1ad6d',ochre:'#c49e45',clay:'#cfaa85',limestone:'#d5cbb3'},
  earthDark: {umber:'#594332',peat:'#39382b',slate:'#4c5156',bark:'#624c38'},
};
// Label, constrained palette. Defaults always retain the exact source pixels.
export const ELEMENTAL_REGIONS = {
 light:[['hair','Hair','colors'],['skin','Skin','skin'],['trim','Trim','colors']],
 dark:[['skin','Skin','skin'],['garb','Garb','dark']],
 water:[['skin','Skin','blue'],['outfit','Outfit','noRed']],
 air:[['jewels','Horns / jewels','bright'],['under','Under armor','dark']],
 earth:[['skin','Skin','earthBright'],['under','Under armor','earthDark']],
 ice:[['frost','Frost','blue'],['skin','Skin','skin'],['garb','Garb','dark']],
 mud:[['skin','Skin','noRed'],['armor','Armor','colors']],
 spirit:[['power','Eyes and hair','bright'],['skin','Skin','skin'],['armor','Armor','bright']],
 mirror:[['armor','Armor and shield','colors'],['spear','Spear','colors'],['cloak','Cloak','colors']],
 sun:[['heat','Heat','colors'],['radiance','Radiance','bright'],['brightness','Brightness','bright'],['hair','Hair and eyes','colors']],
 blaze:[['heat','Heat','colors'],['radiance','Radiance','bright'],['hair','Hair','colors']],
 cloud:[['skin','Skin','blue'],['outfit','Outfit','noRed']],
 smoke:[['skin','Skin','skin'],['darkness','Darkness','dark'],['heat','Heat','colors']],
 gravity:[['skin','Skin','skin'],['darkness','Darkness','dark'],['crystal','Crystal','bright']],
 apparition:[['garb','Garb','dark'],['armor','Armor','colors']],
 abyssal:[['power','Power','bright'],['under','Under armor','dark'],['armor','Armor','colors']],
 demonic:[['darkness','Darkness','dark'],['heat','Heat','colors']],
 divine:[['brightness','Brightness','bright'],['radiance','Radiance','colors'],['spear','Spear','colors']],
 'multi-dimensional':[['cloak','Cloak','colors'],['armor','Trim','colors'],['power','Power','bright']],
 lightning:[['cloak','Cloak','colors'],['power','Power','bright'],['armor','Armor and weapons','colors']],
 invincible:[['skin','Skin','skin'],['hair','Hair','colors'],['cloak','Cloak','colors'],['armor','Armor','colors']],
 phoenix:[['heat','Heat','colors'],['brightness','Brightness','bright']],
 terraformer:[['armor','Armor','colors'],['aura','Aura','bright']],
 sanctuary:[['cloak','Cloak','colors'],['skin','Skin','bright'],['water','Water','blue']],
};
export const colorSlot=(element,region)=>`c:${element}:${region}`;
export const regionSlots=element=>(ELEMENTAL_REGIONS[element]||[]).map(([id])=>colorSlot(element,id));
export const regionLabel=slot=>{
 const [,element,id]=slot.split(':');return ELEMENTAL_REGIONS[element]?.find(r=>r[0]===id)?.[1] || slot;
};
export const ELEMENTAL_COLORS=Object.entries(ELEMENTAL_REGIONS).flatMap(([element,regions])=>regions.flatMap(([region,label,palette],index)=>{
 const colors=Object.entries(palettes[palette]);
 if(element==='sun'){
   const accents={heat:['white','#f8faff'],radiance:['jade','#4dd2a0'],brightness:['violet','#a67ee2'],hair:['azure','#6698f6']};
   const [tone,hex]=accents[region];
   colors.find(pair=>pair[0]===tone)[1]=hex;
 }
 if(element==='apparition')colors.push(['fade',null]);
 if(element==='water'&&region==='outfit')colors.push(['black','#171923']);
 // Keep inventory and equipment keys stable across palette changes.
 return colors.map(([key,hex],i)=>{
  const [tone,color]=(element==='light'&&{rose:['red','#cd2424'],violet:['black','#191a22']}[key])||[key,hex];
  return {
   id:`c:${element}:${region}:${key}`,slot:colorSlot(element,region),element,region,index,
   name:`${element[0].toUpperCase()+element.slice(1)} ${tone[0].toUpperCase()+tone.slice(1)} · ${label}`,tone,color,fade:tone==='fade',
   level:i<2?2:i<4?5:10,source:`${element} mastery Level ${i<2?2:i<4?5:10}`,
  };
 });
}));
const byId=new Map(ELEMENTAL_COLORS.map(c=>[c.id,c]));
export function materialColors(element,equipped={}){
 return regionSlots(element).map(slot=>{
  const item=byId.get(equipped?.[slot]);return item?.slot===slot?item:null;
 });
}
// Monotonic luminance ramp retains small shading differences and white glints.
// A pixel belongs to exactly one material; there is no hue-wheel interpolation.
export function recolorMaterials(source,mask,width,f,choices,references,sourceIsCropped=false){
 const out=new Uint8ClampedArray(f.w*f.h*4);
 const ramps=choices.map((choice,i)=>{
  if(!choice?.color)return null;
  const rgb=[1,3,5].map(j=>parseInt(choice.color.slice(j,j+2),16)/255);
  const base=references?.[i]||.5;
  // Compress the midpoint shift for extreme pairs (white on black fabric,
  // midnight on silver). Keep both halves of the shading ramp visible.
  const matchSwatch=choice.tone==='black'||(choice.region==='skin'&&choice.tone==='umber');
  const midpoint=mask.material6 ? Math.max(.24,Math.min(.85,.1+base*.8)) : Math.max(.08,Math.min(.92,base));
  const reference=matchSwatch ? Math.min(.99,Math.max(.01,base)) : midpoint;
  return Array.from({length:256},(_,n)=>{
   const l=n/255;
   if(mask.material6&&choice.tone==='clear'){
    // Glassy ice/water has cool shadows, with the original specular detail
    // and alpha. Do not flatten the upper luminance range to solid white.
    return [.64,.85,1].map(c=>Math.round(255*(l+(c-.52)*l*(1-l)*1.6)));
   }
   // Anchor skin at the swatch and reserve neutral highlights for true glints.
   const highlight=Math.max(0,(l-reference)/(1-reference));
   const lift=matchSwatch ? .18*highlight+.82*highlight**2.6 : highlight;
   return rgb.map(c=>Math.round(255*(l<=reference?c*l/reference:c+(1-c)*lift)));
  });
 });
 for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
  const at=((f.y+y)*width+f.x+x)*4,to=(y*f.w+x)*4;
  const sourceAt=sourceIsCropped?to:at;
  for(let c=0;c<4;c++)out[to+c]=source[sourceAt+c];
  const data=mask.data||mask,maskAt=mask.data?at/2:at;
  // A native grayscale texel encodes a two-bit region and six-bit coverage.
  const packed=mask.material6?data[at/4]:0;
  if(mask.material6&&!packed)continue;
  const region=mask.material6?packed>>6:data[maskAt]-1,choice=choices[region];
  if(!source[sourceAt+3]||!choice)continue;
  if(choice.fade){
   const t=mask.material6?y/Math.max(1,f.h-1):data[maskAt+(mask.data?1:2)]/255;
   const fade=mask.material6?t*t*(3-2*t):t;
   out[to+3]=Math.round(source[sourceAt+3]*(1-fade));continue;
  }
  const ramp=ramps[region];if(!ramp)continue;
  const luminance=Math.round(.2126*source[sourceAt]+.7152*source[sourceAt+1]+.0722*source[sourceAt+2]);
  // The fine gold embroidery is antialiased into white fabric. Estimate
  // the pigment coverage from chroma, leaving the fabric contribution
  // neutral. A luminance-only ramp darkens the pale edges into thick lines.
  if(choice.element==='light' && choice.region==='trim'){
   const red=source[sourceAt], blue=source[sourceAt+2];
   const ink=Math.min(1,Math.max(0,(red-blue)/Math.max(1,red*.7)));
   const shade=ramp[Math.round(.65*red)];
   for(let c=0;c<3;c++)out[to+c]=Math.round(red*(1-ink)+shade[c]*ink);
   continue;
  }
  const weight=mask.material6?(packed&63)/63:mask.coverage8?data[maskAt+1]/255:1;
  for(let c=0;c<3;c++)out[to+c]=Math.round(out[to+c]*(1-weight)+ramp[luminance][c]*weight);
 }
 return out;
}

export const reviewedRegions = element => (ELEMENTAL_REGIONS[element] || []).filter(([id]) => reviewed[element]?.includes(id));
export const reviewedColors = () => ELEMENTAL_COLORS.filter(c=>reviewed[c.element]?.includes(c.region));
