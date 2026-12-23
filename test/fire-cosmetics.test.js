import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FIRE_COSMETICS, FIRE_SLOTS, fireColors, recolorFrame, recolorPixel, paletteFor, FIRE_COLOR_SLOTS, FIRE_REGION_PALETTES, usesNeutralBridge, FIRE_REGION_LABELS } from '../src/fire-cosmetics.js';
import { cosmeticCatalog, unlockVisibleCosmetics } from '../src/rewards.js';
import { emptyProgress } from '../src/progression.js';
import { ProgressionStore } from '../src/progression-storage.js';
import { LobbyRoom } from '../src/lobby-room.js';
const choices=Object.fromEntries(FIRE_COLOR_SLOTS.map(slot=>[slot,FIRE_COSMETICS.find(c=>c.slot===slot).id]));
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test('Fire regions are bound to unchanged production art, metadata and all 61 frames',()=>{
 const report=JSON.parse(readFileSync('src/assets/fire-cosmetic-regions.json'));
 for(const [path,key] of [['fire-approved.webp','sourceSha256'],['fire-approved.json','metadataSha256']]) assert.equal(createHash('sha256').update(readFileSync(`src/assets/${path}`)).digest('hex'),report[key]);
 assert.deepEqual(report.dimensions,[2048,1523]);assert.equal(report.frameCoverage.length,61);
 assert.equal(report.outsideSourcePixels,0);assert.equal(report.uncoveredChromaticPixels,0);
 for(const f of report.frameCoverage) { assert.ok(f.pixels.red>0);assert.ok(f.pixels.yellow>0); }
});
test('only Fire can resolve the two color regions; arbitrary IDs and wrong-slot IDs fail closed',()=>{
 assert.equal(fireColors('water',choices).length,0);
 assert.equal(fireColors('fire',{outfit:choices.skin})[0],null);
 assert.equal(fireColors('fire',{outfit:'#ff0000'})[0],null);
 assert.equal(fireColors('fire',choices).filter(Boolean).length,2);
 assert.ok(cosmeticCatalog().filter(c=>FIRE_SLOTS.includes(c.slot)).every(c=>c.element==='fire'));
});
test('independent red/yellow colors replace source hue through translucent edges without affecting alpha or highlights',()=>{
 const source=new Uint8ClampedArray([255,0,0,80, 255,255,0,120, 255,128,0,255, 255,255,255,255, 0,0,0,255, 0,0,0,0]);
 const mask=new Uint8ClampedArray([255,0,0,255, 0,255,0,255, 127,128,0,255, 0,0,0,255, 0,0,0,255, 0,0,0,255]);
 const frame={x:0,y:0,w:6,h:1},colors=['#0080ff','#00ff80'];
 const out=recolorFrame(source,mask,6,frame,colors);
 for(let i=0;i<6;i++)assert.equal(out[i*4+3],source[i*4+3]);
 assert.deepEqual(out.slice(12),source.slice(12));
 for(let i=0;i<3;i++)assert.equal(out[i*4],0,'no residual red layer or feathered warm outline');
 assert.deepEqual(recolorFrame(source,mask,6,frame,[colors[0],null]).slice(4,8),source.slice(4,8));
 assert.deepEqual(recolorFrame(source,mask,6,frame,[null,colors[1]]).slice(0,4),source.slice(0,4));
 assert.deepEqual(recolorFrame(source,mask,6,frame,[]),source);
});
test('authored ramps retain neutral highlights and shadow ordering while making the inner flame brighter',()=>{
 assert.deepEqual(FIRE_REGION_LABELS,{outfit:'Outer Flame',skin:'Inner Flame'});
 const light=p=>(Math.max(...p)+Math.min(...p))/2;
 for(const name of Object.keys(FIRE_REGION_PALETTES.outfit)){
  const palette=paletteFor([FIRE_REGION_PALETTES.outfit[name],FIRE_REGION_PALETTES.skin[name]]);
  assert.ok(palette[1][2]>palette[0][2]);
  for(const value of [0,32,128,240,255])assert.deepEqual(recolorPixel(value,value,value,palette,.5),[value,value,value]);
  for(const t of [0,1]){
   let previous=-1;
   for(let step=0;step<=510;step++){
    const p=step<=255?[step,step/2,0]:[255,128+(step-255)/2,step-255];
    const out=recolorPixel(...p,palette,t);assert.ok(light(out)>=previous);previous=light(out);
   }
  }
  assert.ok(light(recolorPixel(255,128,0,palette,1))>light(recolorPixel(255,128,0,palette,0)));
 }
});
function hue(rgb){
 const max=Math.max(...rgb),min=Math.min(...rgb),d=max-min;
 if(d<2)return null;
 const [r,g,b]=rgb;return ((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
}
const distance=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
test('Azure / Original has no green contamination anywhere across the flame transition',()=>{
 const palette=paletteFor([FIRE_REGION_PALETTES.outfit.azure,null]);
 assert.ok(usesNeutralBridge(palette));
 for(let g=0;g<=255;g+=5)for(let weight=0;weight<=255;weight++){
  const out=recolorPixel(255,g,0,palette,weight/255),h=hue(out);
  assert.ok(h===null||h<70||h>170,`Unexpected green at ${g}, ${weight}: ${out}`);
 }
});
test('all 64 region pairs use only their intended hues or a controlled neutral transition',()=>{
 const outer=[null,...Object.values(FIRE_REGION_PALETTES.outfit)],inner=[null,...Object.values(FIRE_REGION_PALETTES.skin)];
 for(const o of outer)for(const i of inner){
  const palette=paletteFor([o,i]),a=palette[0]?.[0]*360,b=palette[1]?.[0]*360;
  for(let weight=0;weight<=255;weight++){
   const out=recolorPixel(255,128,0,palette,weight/255),h=hue(out);
   if(h===null)continue;
   // Integer RGB rounding can move low-chroma hue by up to 60/chroma degrees.
   // Test that bound rather than treating a nearly grey 8-step ramp as saturated.
   const tolerance=60/(Math.max(...out)-Math.min(...out))+.01;
   const start=Number.isFinite(a)?a:hue([255,128,0]),end=Number.isFinite(b)?b:hue([255,128,0]);
   if(usesNeutralBridge(palette))assert.ok(Math.min(distance(h,start),distance(h,end))<=tolerance,`${o}/${i}: ${out}`);
   else assert.ok(distance(h,start)+distance(h,end)<=distance(start,end)+2*tolerance);
  }
 }
});
test('reasonable Fire mastery milestones unlock active color rewards without other mastery or combat changes',()=>{
 const s=emptyProgress();s.mastery.fire=100000;const before=JSON.stringify({mastery:s.mastery,totals:s.totals});
 unlockVisibleCosmetics(s,'2026-12-20');for(const c of FIRE_COSMETICS)assert.equal(!!s.unlocks[c.id],!c.hidden);
 assert.equal(JSON.stringify({mastery:s.mastery,totals:s.totals}),before);
});
test('equipment saves atomically per account, rejects locked choices and resets only Fire colors',()=>{
 const disk=storage(),s=new ProgressionStore('alice',disk);
 assert.equal(s.setFireColors(choices),false);assert.deepEqual(s.state.equipped,{});
 for(const id of Object.values(choices))s.save.earned.unlocks[id]='2026-12-20';
 s.rebuild();s.persist();assert.equal(s.setFireColors(choices),true);
 const b=new ProgressionStore('alice',disk);assert.deepEqual(b.state.equipped,choices);
 assert.deepEqual(new ProgressionStore('bob',disk).state.equipped,{});
 assert.deepEqual(new ProgressionStore(null,disk).state.equipped,{});
 b.save.earned.unlocks['visible:five']='2026-12-20';b.rebuild();b.equip('visible:five');
 assert.equal(b.setFireColors({outfit:choices.skin}),false);assert.equal(b.state.equipped.outfit,choices.outfit);
 assert.equal(b.setFireColors({}),true);assert.deepEqual(new ProgressionStore('alice',disk).state.equipped,{attack:'visible:five'});
});
test('two Fire regions use the existing authenticated cloud RPC and round-trip to a new device',async()=>{
 const s=new ProgressionStore('alice',storage());for(const id of Object.values(choices))s.save.earned.unlocks[id]='2026-12-20';s.rebuild();s.setFireColors(choices);
 let saved=null;
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'alice'}}}})},
 from(){return {select(){return this;},eq(){return this;},order(){return this;},range:async()=>({data:[],error:null}),maybeSingle:async()=>({data:saved,error:null})};},
 rpc:async(name,args)=>{assert.equal(name,'save_progression_cosmetics');assert.equal(args.p_user_id,'alice');saved={equipped:structuredClone(args.p_equipped),earned:structuredClone(args.p_earned),updated_at:args.p_updated_at};return {error:null};}};
 assert.equal(await s.sync(client),true);assert.deepEqual(saved.equipped,choices);
 const other=new ProgressionStore('alice',storage());assert.equal(await other.sync(client),true);assert.deepEqual(other.state.equipped,choices);
 assert.equal(s.setFireColors({}),true);assert.equal(await s.sync(client),true);assert.deepEqual(saved.equipped,{});
});

test('rapid Fire equipment changes retain monotonic cloud preference timestamps',()=>{
 const store=new ProgressionStore('alice',storage());
 store.save.preferencesUpdatedAt=Date.now()+100;
 const before=store.save.preferencesUpdatedAt;
 store.setFireColors({});assert.ok(store.save.preferencesUpdatedAt>before);
 const reset=store.save.preferencesUpdatedAt;
 store.setFireColors({});assert.ok(store.save.preferencesUpdatedAt>reset);
});

test('cached-frame kernel agrees with reference hue replacement for varied source shades and both weights',()=>{
 const source=new Uint8ClampedArray(1000*4),mask=new Uint8ClampedArray(1000*4),colors=['#0080ff','#a000ff'],palette=paletteFor(colors);
 for(let i=0;i<1000;i++){source.set([(i*17)%256,(i*53)%256,(i*97)%256,255],i*4);mask.set([255-i%256,i%256,0,255],i*4);}
 const out=recolorFrame(source,mask,1000,{x:0,y:0,w:1000,h:1},colors);
 for(let i=0;i<1000;i++){const ref=recolorPixel(...source.slice(i*4,i*4+3),palette,mask[i*4+1]/255);for(let c=0;c<3;c++)assert.ok(Math.abs(ref[c]-out[i*4+c])<=1);}
});

test('retired hair/weapon choices never recolor Fire and cannot create independent body-region overrides',()=>{
 assert.deepEqual(fireColors('fire',{hair:'fire:hair:violet',weapon:'fire:weapon:emerald'}),[null,null]);
 assert.equal(FIRE_COSMETICS.filter(c=>!c.hidden).length,14);
 assert.deepEqual([...new Set(FIRE_COSMETICS.filter(c=>!c.hidden).map(c=>c.slot))],['outfit','skin']);
});

test('warm hue shading remains distinct in eyes and fine contours instead of collapsing to a flat color',()=>{
 const luminance=p=>.2126*p[0]+.7152*p[1]+.0722*p[2];
 for(const name of Object.keys(FIRE_REGION_PALETTES.outfit)){
  const palette=paletteFor([FIRE_REGION_PALETTES.outfit[name],FIRE_REGION_PALETTES.skin[name]]);
  for(const [region,shades] of [[0,[0,25,50,75]],[1,[140,175,210,245]]]){
   const output=shades.map(g=>recolorPixel(255,g,0,palette,region));
   assert.equal(new Set(output.map(p=>p.join(','))).size,4,`${name} region ${region}: shading lost`);
   for(let i=1;i<output.length;i++)assert.ok(luminance(output[i])>luminance(output[i-1]));
   assert.ok(luminance(output.at(-1))-luminance(output[0])>10);
  }
 }
});
