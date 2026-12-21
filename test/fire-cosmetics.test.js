import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FIRE_COSMETICS, FIRE_SLOTS, fireColors, recolorFrame, recolorPixel, paletteFor } from '../src/fire-cosmetics.js';
import { cosmeticCatalog, unlockVisibleCosmetics } from '../src/rewards.js';
import { emptyProgress } from '../src/progression.js';
import { ProgressionStore } from '../src/progression-storage.js';
import { LobbyRoom } from '../src/lobby-room.js';
const choices=Object.fromEntries(FIRE_SLOTS.map(slot=>[slot,FIRE_COSMETICS.find(c=>c.slot===slot).id]));
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test('Fire regions are bound to unchanged production art, metadata and all 61 frames',()=>{
 const report=JSON.parse(readFileSync('src/assets/fire-cosmetic-regions.json'));
 for(const [path,key] of [['fire-approved.webp','sourceSha256'],['fire-approved.json','metadataSha256']]) assert.equal(createHash('sha256').update(readFileSync(`src/assets/${path}`)).digest('hex'),report[key]);
 assert.deepEqual(report.dimensions,[2048,1523]);assert.equal(report.frameCoverage.length,61);
 assert.equal(report.outsideSourcePixels,0);assert.equal(report.overlappingCategories,0);
 for(const f of report.frameCoverage) { assert.ok(f.pixels.outfit>0);assert.ok(f.pixels.hair>0);if(f.direction==='back')assert.equal(f.pixels.skin,0); }
});
test('only Fire can resolve the four slots; arbitrary IDs and wrong-slot IDs fail closed',()=>{
 assert.equal(fireColors('water',choices).length,0);
 assert.equal(fireColors('fire',{outfit:choices.hair})[0],null);
 assert.equal(fireColors('fire',{outfit:'#ff0000'})[0],null);
 assert.equal(fireColors('fire',choices).filter(Boolean).length,4);
 assert.ok(cosmeticCatalog().filter(c=>FIRE_SLOTS.includes(c.slot)).every(c=>c.element==='fire'));
});
test('all four colors change only their isolated pixels, retain exact alpha and leave unmasked pixels unchanged',()=>{
 const source=new Uint8ClampedArray(Array.from({length:6},(_,i)=>[250,130,20,i===5?0:200]).flat());
 const mask=new Uint8ClampedArray(Array.from({length:6},(_,i)=>[i<4?i+1:0,255,0,255]).flat());
 const f={x:0,y:0,w:6,h:1},colors=fireColors('fire',choices);
 const all=recolorFrame(source,mask,6,f,colors);
 for(let i=0;i<6;i++) {assert.equal(all[i*4+3],source[i*4+3]);if(i>=4)assert.deepEqual(all.slice(i*4,i*4+4),source.slice(i*4,i*4+4));else assert.notDeepEqual(all.slice(i*4,i*4+3),source.slice(i*4,i*4+3));}
 for(let slot=0;slot<4;slot++) {const only=colors.map((c,i)=>i===slot?c:null),out=recolorFrame(source,mask,6,f,only);for(let i=0;i<6;i++)if(i!==slot)assert.deepEqual(out.slice(i*4,i*4+4),source.slice(i*4,i*4+4));}
 assert.deepEqual(recolorFrame(source,mask,6,f,[]),source);
});
test('white highlights and black shadows survive recoloring, detail remains ordered',()=>{
 const tone=paletteFor(['#458dcf'])[0];
 assert.deepEqual(recolorPixel(255,255,255,tone,1),[255,255,255]);assert.deepEqual(recolorPixel(0,0,0,tone,1),[0,0,0]);
 const values=[[60,20,0],[160,80,20],[255,190,100]].map(p=>recolorPixel(...p,tone,1).reduce((a,b)=>a+b,0));
 assert.ok(values[0]<values[1]&&values[1]<values[2]);
});
test('reasonable Fire mastery milestones unlock all four categories without other mastery or combat changes',()=>{
 const s=emptyProgress();s.mastery.fire=100000;const before=JSON.stringify({mastery:s.mastery,totals:s.totals});
 unlockVisibleCosmetics(s,'2026-12-20');for(const c of FIRE_COSMETICS)assert.ok(s.unlocks[c.id]);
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
 assert.equal(b.setFireColors({outfit:choices.hair}),false);assert.equal(b.state.equipped.outfit,choices.outfit);
 assert.equal(b.setFireColors({}),true);assert.deepEqual(new ProgressionStore('alice',disk).state.equipped,{attack:'visible:five'});
});
test('optimized recolor kernel matches the reference tone curve across shading and feather weights',()=>{
 const source=new Uint8ClampedArray(1000*4),mask=new Uint8ClampedArray(1000*4),colors=fireColors('fire',choices),palette=paletteFor(colors);
 for(let i=0;i<1000;i++){source.set([(i*17)%256,(i*53)%256,(i*97)%256,255],i*4);mask.set([i%4+1,i%256,0,255],i*4);}
 const out=recolorFrame(source,mask,1000,{x:0,y:0,w:1000,h:1},colors);
 for(let i=0;i<1000;i++){const ref=recolorPixel(...source.slice(i*4,i*4+3),palette[i%4],mask[i*4+1]/255);for(let c=0;c<3;c++)assert.ok(Math.abs(ref[c]-out[i*4+c])<=1);}
});
test('four Fire slots use the existing authenticated cloud RPC and round-trip to a new device',async()=>{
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
