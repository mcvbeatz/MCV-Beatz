import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeFighter, Combat } from './combat-fixture.js';
import { characterPose } from '../src/characters.js';
import { lightAnimationFrame, LIGHT_FRAME_COUNT } from '../src/light-animation.js';
import atlas from '../src/assets/light-approved.json' with { type: 'json' };
const fighter = (fx=0, fy=1) => Object.assign(makeFighter('light','light',0,350,350),{fx,fy});
const frame = (a,t=0) => lightAnimationFrame(a,characterPose(a),t);

test('approved originals are preserved verbatim and all 61 crops retain source order',()=>{
  assert.equal(atlas.light.frames.length,LIGHT_FRAME_COUNT);
  for(const source of atlas.sources) {
    const bytes=readFileSync(new URL(`../art-source/light-approved/${source.file}`,import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
  }
  const actions=['stand','run','damaged','strike','throw'];
  for(let direction=0;direction<3;direction++) for(let row=0;row<5;row++) {
    const fs=atlas.light.frames.slice(direction*20+row*4,direction*20+row*4+4);
    assert.deepEqual(fs.map(f=>f.key),[0,1,2,3]);
    assert.equal(new Set(fs.map(f=>f.height)).size,1,'no per-frame body rescaling');
    for(const f of fs) {
      assert.equal(f.direction,['front','side','back'][direction]);
      assert.equal(f.action,actions[row]);
      assert.ok(f.w>0&&f.h>0&&f.anchorX>0&&f.anchorY>0);
      assert.ok(f.x>=4&&f.y>=4&&f.x+f.w<2048&&f.y+f.h<1841);
    }
    if(row===1) assert.equal(new Set(fs.map(f=>f.sourceCrop[1]+f.anchorY)).size,1,'fixed run floor');
  }
});
test('four running keys play in approved order, at equal distance intervals, in every direction',()=>{
  for(const [fx,fy,base,flip] of [[0,1,0,false],[1,0,20,false],[0,-1,40,false],[-1,0,20,true]]) {
    const a=Object.assign(fighter(fx,fy),{movingTime:1,vx:fx*150,vy:fy*150});
    const indices=[];
    for(let i=0;i<8;i++) {a.gaitDistance=i*75/8;indices.push(frame(a));}
    assert.deepEqual(indices,[4,4,5,5,6,6,7,7].map(i=>i+base));
    assert.equal(characterPose(a).flip,flip);
    a.gaitDistance=75;assert.equal(frame(a),base+4);
  }
});
test('directional strikes, damage and throws use all four supplied frames on existing timers',()=>{
  for(const [fx,fy,base] of [[0,1,0],[1,0,20],[0,-1,40],[-1,0,20]]) {
    for(const [prop,duration,row] of [['swing',0.22,3],['hitReact',0.24,2],['castTime',0.32,4]]) {
      const a=Object.assign(fighter(fx,fy),{castFx:fx,castFy:fy});
      for(let i=0;i<4;i++) {
        a[prop]=duration*(1-(i+.1)/4);
        assert.equal(frame(a),base+row*4+i,`${prop} ${fx},${fy} key ${i}`);
      }
      a[prop]=0;assert.equal(frame(a),base);
    }
  }
});
test('casts follow cast aim, side mirrors only, victory never leaks into ordinary states',()=>{
  const a=Object.assign(fighter(1,0),{castFx:0,castFy:-1,castTime:.3});
  assert.equal(frame(a),56);
  a.victory=true;assert.equal(frame(a),60);
  a.victory=false;a.castTime=0;assert.equal(frame(a),20);
  for(let i=0;i<4;i++) assert.equal(frame(a,i*.25),20+i);
});
test('drawing-frame selection does not modify combat state, cooldowns or gait distance',()=>{
  const a=Object.assign(fighter(),{movingTime:1,vx:100,gaitDistance:30});
  const before=structuredClone(a);
  for(let t=0;t<2;t+=.016) frame(a,t);
  assert.deepEqual(a,before);
});
test('Light melee still hits on the established contact and recovers without extra damage',()=>{
  const g=new Combat({element:'light'});g.map=null;g.countdown=0;g.ai=()=>{};
  const a=g.player,b=makeFighter('opponent','water',1,385,340);
  g.fighters=[a,b];Object.assign(a,{x:330,y:340,fx:1,fy:0,attackCd:0,stagger:0});
  g.strike(a);const hp=b.hp;
  for(let i=0;i<2;i++) g.update(.05,{x:0,y:0},false);
  assert.equal(b.hp,hp);assert.equal(atlas.light.frames[frame(a)].action,'strike');
  g.update(.011,{x:0,y:0},false);assert.ok(b.hp<hp);
  const contactHp=b.hp;
  for(let i=0;i<3;i++) g.update(.05,{x:0,y:0},false);
  assert.equal(a.swing,0);assert.equal(b.hp,contactHp);assert.ok(a.attackCd>0);
});
