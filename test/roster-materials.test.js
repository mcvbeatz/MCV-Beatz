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

test('material palette revisions preserve existing account keys and isolate Water Black',()=>{
  const item=id=>reviewedColors().find(c=>c.id===id);
  for(const region of ['trim','hair']){
    assert.equal(item('c:light:'+region+':rose').tone,'red');
    assert.equal(item('c:light:'+region+':violet').tone,'black');
  }
  assert.equal(item('c:water:outfit:black').level,10);
  assert.equal(item('c:cloud:outfit:black'),undefined);
  assert.equal(item('c:mirror:spear:rose').tone,'rose');
  assert.equal(reviewedRegions('multi-dimensional')[1][1],'Trim');
  assert.equal(reviewedRegions('sun')[3][1],'Hair and eyes');
  const state=emptyProgress();
  state.mastery.water=MAX_XP;
  unlockVisibleCosmetics(state,'2026-12-28T00:00:00Z');
  assert.ok(state.unlocks['c:water:outfit:black']);
});

test('Umber matches its swatch at the sampled skin midpoint and keeps highlights',()=>{
  const skin=reviewedColors().find(c=>c.id==='c:light:skin:umber');
  const refs=manifest.light[0].references;
  const n=Math.round(255*refs[1]);
  const pixels=new Uint8ClampedArray([n,n,n,255,255,255,255,255]);
  const result=recolorMaterials(pixels,{material6:true,data:new Uint8Array([127,127])},2,{x:0,y:0,w:2,h:1},[null,skin],refs);
  const expected=skin.color.slice(1).match(/../g).map(s=>parseInt(s,16));
  assert.ok(expected.every((v,i)=>Math.abs(v-result[i])<=1));
  assert.deepEqual(result.slice(4),pixels.slice(4));
});

test('Demonic antialiasing scales dye inside its own region and preserves source alpha',()=>{
  assert.equal(manifest.demonic[0].encoding,'coverage8');
  const mask={coverage8:true,data:Uint8Array.of(1,255,1,128,2,255)};
  const source=new Uint8ClampedArray([108,90,90,180,108,90,90,180,108,90,90,180]);
  const out=recolorMaterials(source,mask,3,{x:0,y:0,w:3,h:1},[{color:'#edf2ff'},null],[.4,.6]);
  assert.ok(out[0]>out[4]&&out[4]>source[4]);
  assert.ok(Math.abs(out[4]-(source[4]+out[0])/2)<1);
  assert.equal(out[3],180);
  assert.equal(out[7],180);
  assert.deepEqual(out.slice(8),source.slice(8));
});
