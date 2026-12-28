import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import manifest from '../src/assets/material-masks/runtime.json' with {type:'json'};
import {reviewedColors, reviewedRegions, ELEMENTAL_REGIONS, recolorMaterials} from '../src/elemental-colors.js';
import {cosmeticCatalog,legacyCosmeticCatalog,ACHIEVEMENTS,unlockVisibleCosmetics} from '../src/rewards.js';
import {emptyProgress,MAX_XP} from '../src/progression.js';
import {ProgressionStore} from '../src/progression-storage.js';

test('current artwork, frame metadata and packed regions have matching provenance',()=>{
  const sha=path=>createHash('sha256').update(readFileSync(new URL('../src/assets/'+path,import.meta.url))).digest('hex');
  let entries=0;
  for(const [element,regions] of Object.entries(ELEMENTAL_REGIONS)){
    assert.deepEqual(reviewedRegions(element),regions);
    for(const record of manifest[element]){
      assert.equal(sha(record.atlas+'.webp'),record.sha256);
      if(record.encoding!=='material6')continue;
      entries++;
      assert.equal(sha(record.atlas+'.json'),record.metadataSHA256);
      assert.equal(sha('material-masks/'+record.mask),record.maskSHA256);
      assert.equal(regions.length,record.references.length);
    }
  }
  assert.equal(entries,28);
  assert.deepEqual(manifest.lightning.map(r=>r.atlas),['lightning-approved']);
  assert.ok(manifest.sanctuary.some(r=>r.atlas==='run-repair-sanctuary'));
});

test('Apparition fades restart at each local frame, independently and in combination',()=>{
  const mask={material6:true,data:new Uint8Array(Array(6).fill([63,127,0]).flat())};
  const source=new Uint8ClampedArray(6*3*4).fill(200);
  for(const y of [0,3]){
    for(const [garb,armor] of [[true,false],[false,true],[true,true]]){
      const pixels=recolorMaterials(source,mask,3,{x:0,y,w:3,h:3},[garb&&{fade:true},armor&&{fade:true}],[]);
      const alpha=pixels.filter((_,i)=>i%4===3);
      assert.deepEqual([...alpha],[200,200,200,garb?100:200,armor?100:200,200,garb?0:200,armor?0:200,200]);
    }
  }
});

test('every material unlocks through its own mastery and saves within account limits',()=>{
  const state=emptyProgress(), date='2026-12-26T00:00:00.000Z';
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=new ProgressionStore('roster',storage);
  const equipment={};
  for(const e of Object.keys(ELEMENTAL_REGIONS)){
    state.mastery[e]=MAX_XP;
    unlockVisibleCosmetics(state,date);
    const items=reviewedColors().filter(c=>c.element===e);
    for(const item of items){
      assert.ok(state.unlocks[item.id]);
      if((equipment[item.slot]?.length||0)<item.id.length)equipment[item.slot]=item.id;
    }
    assert.equal(store.setElementColors(e,equipment),false);
  }
  store.save.earned.unlocks={...state.unlocks};
  store.rebuild();
  for(const e of Object.keys(ELEMENTAL_REGIONS))assert.ok(store.setElementColors(e,equipment));
  const restored=new ProgressionStore('roster',storage);
  assert.deepEqual(restored.state.equipped,equipment);
  assert.deepEqual(new ProgressionStore('other',storage).state.equipped,{});
  const all=[...cosmeticCatalog(),...legacyCosmeticCatalog()];
  const dates=items=>Object.fromEntries(items.map(item=>[item.id,date]));
  const sqlSize=obj=>Buffer.byteLength(JSON.stringify(obj).replaceAll('":','": ').replaceAll(',',', '));
  for(const {slot,id} of cosmeticCatalog())if((equipment[slot]?.length||0)<id.length)equipment[slot]=id;
  assert.ok(sqlSize(equipment)<=4096);
  assert.ok(sqlSize({achievements:dates(ACHIEVEMENTS),unlocks:dates(all)})<=32000);
});

test('Light trim keeps pale thread edges light and leaves neighboring gold intact',()=>{
  const azure=reviewedColors().find(c=>c.id==='c:light:trim:azure');
  const mask={material6:true,data:new Uint8Array([191,191,0])};
  const source=new Uint8ClampedArray([254,216,74,255,253,252,245,255,254,216,74,255]);
  const out=recolorMaterials(source,mask,3,{x:0,y:0,w:3,h:1},[null,null,azure],manifest.light[0].references);
  assert.ok(out[2]>out[0]+100);
  assert.ok(out[4]>230&&out[6]>out[4]);
  assert.deepEqual(out.slice(8),source.slice(8));
  assert.equal(out[3],255);
});
