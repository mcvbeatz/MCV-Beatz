import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ELEMENTAL_REGIONS,ELEMENTAL_COLORS,reviewedColors,reviewedRegions,colorSlot,materialColors,recolorMaterials} from '../src/elemental-colors.js';
import {cosmeticCatalog,unlockVisibleCosmetics} from '../src/rewards.js';
import {emptyProgress,MAX_XP} from '../src/progression.js';
import {ProgressionStore} from '../src/progression-storage.js';
import {characterScale,hasApprovedAnimation} from '../src/characters.js';
import {makeFighter} from './combat-fixture.js';
import {approvedAnimationFrame} from '../src/approved-animation.js';
import {characterPose} from '../src/characters.js';

test('all 24 remaining forms have explicit material definitions and unique stable IDs',()=>{
 assert.equal(Object.keys(ELEMENTAL_REGIONS).length,24);
 assert.equal(new Set(ELEMENTAL_COLORS.map(c=>c.id)).size,ELEMENTAL_COLORS.length);
 for(const c of ELEMENTAL_COLORS)assert.ok([2,5,10].includes(c.level));
});
test('restricted palettes and per-material fade follow the requested limits',()=>{
 for(const e of ['water','cloud']){
  assert.deepEqual([...new Set(ELEMENTAL_COLORS.filter(c=>c.element===e&&c.region==='skin').map(c=>c.tone))],['azure','glacier','deep','clear']);
  assert.ok(!ELEMENTAL_COLORS.some(c=>c.element===e&&c.region==='outfit'&&c.tone==='rose'));
 }
 for(const e of ['dark','ice'])assert.ok(ELEMENTAL_COLORS.some(c=>c.element===e&&c.region==='garb'&&c.tone==='white'));
 assert.equal(ELEMENTAL_COLORS.filter(c=>c.fade).length,2);
});
test('unreviewed material options cannot enter rewards or be equipped',()=>{
 const catalog=new Set(cosmeticCatalog().map(c=>c.id));
 for(const c of ELEMENTAL_COLORS)assert.equal(catalog.has(c.id),reviewedRegions(c.element).some(r=>r[0]===c.region));
});
test('mastery unlocks are persistent, idempotent and scoped to the corresponding fighter',()=>{
 const state=emptyProgress();state.mastery.mud=MAX_XP;
 const earned=unlockVisibleCosmetics(state,'2026-12-24T00:00:00Z');
 for(const c of reviewedColors().filter(c=>c.element==='mud'))assert.ok(earned.includes(c.id));
 assert.ok(!earned.some(id=>id.startsWith('c:earth:')));
 assert.deepEqual(unlockVisibleCosmetics(state,'2026-12-25T00:00:00Z'),[]);
});
test('native material recolors are independent, preserve alpha and never touch unassigned detail',()=>{
 const src=new Uint8ClampedArray([150,100,60,255,50,150,170,127,255,255,255,255,12,16,20,0]);
 const mask=new Uint8ClampedArray([1,255,0,255,2,255,128,255,0,0,0,255,1,255,255,255]);
 const f={x:0,y:0,w:4,h:1};
 assert.deepEqual(recolorMaterials(src,mask,4,f,[],[.5,.5]),src);
 const r=recolorMaterials(src,mask,4,f,[{color:'#2060b0'},null],[.5,.5]);
 assert.notDeepEqual([...r.slice(0,3)],[...src.slice(0,3)]);assert.deepEqual(r.slice(4),src.slice(4));
 const both=recolorMaterials(src,mask,4,f,[{color:'#2060b0'},{color:'#a070d0'}],[.5,.5]);
 assert.deepEqual(both.slice(0,4),r.slice(0,4));assert.notDeepEqual(both.slice(4,7),src.slice(4,7));
 for(let i=3;i<src.length;i+=4)assert.equal(both[i],src[i]);
});
test('Apparition fade affects only selected material alpha and leaves hue, other regions and gameplay alone',()=>{
 const src=new Uint8ClampedArray([30,40,50,255,30,40,50,255,30,40,50,255]);
 const mask=new Uint8ClampedArray([1,255,0,255,1,255,255,255,2,255,255,255]);
 const out=recolorMaterials(src,mask,3,{x:0,y:0,w:3,h:1},[{fade:true},null],[]);
 assert.deepEqual([...out],[30,40,50,255,30,40,50,0,30,40,50,255]);
});
test('account equipment validates all regions atomically and reset preserves other fighters and aura',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const store=new ProgressionStore('material-test',storage);
 // Stable earned history, as reconstructed by existing account persistence.
 const colors=reviewedColors().filter(c=>c.element==='mud').slice(0,1);
 store.save.earned.unlocks[colors[0].id]='2026-12-24T00:00:00Z';store.persist();store.refreshFromDevice();
 assert.equal(store.setElementColors('mud',{[colors[0].slot]:colors[0].id}),true);
 const again=new ProgressionStore('material-test',storage);assert.equal(again.state.equipped[colors[0].slot],colors[0].id);
 assert.equal(again.setElementColors('light',{'c:light:hair':'c:light:hair:azure'}),false);
 assert.equal(again.setElementColors('mud',{'c:mud:skin':'c:earth:skin:sand'}),false);
 assert.equal(again.state.equipped[colors[0].slot],colors[0].id);
 assert.equal(again.setElementColors('mud',{}),true);assert.equal(again.state.equipped[colors[0].slot],undefined);
 assert.deepEqual(materialColors('water',{[colors[0].slot]:colors[0].id}),[null,null]);
});
for(const e of ['lightning','demonic','invincible'])test(`${e}: supplied art provenance, 61 poses and directional timing`,()=>{
 const j=JSON.parse(readFileSync(new URL(`../src/assets/${e}-approved.json`,import.meta.url)));
 assert.equal(j[e].frames.length,61);assert.equal(hasApprovedAnimation(e),true);
 for(const s of j.sources)assert.equal(createHash('sha256').update(readFileSync(new URL(`../${j.sourceRoot}/${s.file}`,import.meta.url))).digest('hex'),s.sha256);
 for(const [d,[fx,fy]] of [[0,1],[1,0],[0,-1]].entries())for(let key=0;key<4;key++){
  const a=Object.assign(makeFighter('review',e,0,0,0),{fx,fy,castFx:fx,castFy:fy,movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:key*75/4});
  assert.equal(approvedAnimationFrame(a,characterPose(a),0),d*20+4+key);
  const f=j[e].frames[d*20+4+key];assert.equal(f.direction,['front','side','back'][d]);assert.equal(f.key,key);
 }
});
test('Invincible matches Abyssal presentation size without mutating combat state',()=>{
 assert.equal(characterScale('invincible'),characterScale('abyssal'));
 const a=makeFighter('test','invincible',0,0,0),before=structuredClone(a);characterScale(a.element);assert.deepEqual(a,before);assert.equal(a.maxHp,120);
});
