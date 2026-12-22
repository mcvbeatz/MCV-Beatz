import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgressionStore } from '../src/progression-storage.js';
import { FIRE_COSMETICS } from '../src/fire-cosmetics.js';
import { FIRE_COSMETICS_ENABLED } from '../src/fire-cosmetic-release.js';
import { cosmeticFrame, fireMasksReady } from '../src/fire-cosmetic-renderer.js';
test('Node never loads browser masks and legacy catalog remains compatible',async()=>{
 assert.equal(FIRE_COSMETICS_ENABLED,true);assert.equal(await fireMasksReady,false);
 assert.equal(cosmeticFrame('fire',{}, {},{outfit:'fire:outfit:azure'}),null);
});
test('legacy four-slot saves preserve all Fire inventory, equipment, XP and history through rebuild, save and remote merge',()=>{
 const data=new Map(),disk={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const s=new ProgressionStore('saved-account',disk);
 const date='2026-12-20T00:00:00Z';
 for(const c of FIRE_COSMETICS)s.save.earned.unlocks[c.id]=date;
 s.save.earned.unlocks['visible:five']=date;s.save.earned.achievements.five=date;
 s.rebuild();const four={outfit:'fire:outfit:azure',skin:'fire:skin:copper',hair:'fire:hair:violet',weapon:'fire:weapon:emerald'};
 assert.equal(s.setFireColors(four),true);s.equip('visible:five');s.persist();
 const before=structuredClone(s.save),loaded=new ProgressionStore('saved-account',disk);
 loaded.merge([],{equipped:before.equipped,earned:before.earned,updated:before.preferencesUpdatedAt});loaded.persist();
 assert.deepEqual(loaded.save,before);assert.deepEqual(loaded.state.equipped,before.equipped);
 assert.deepEqual(new ProgressionStore('another-account',disk).state.equipped,{});
});
