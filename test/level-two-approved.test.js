import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeFighter } from './combat-fixture.js';
import { characterPose } from '../src/characters.js';
import { approvedAnimationFrame, APPROVED_FRAME_COUNT } from '../src/approved-animation.js';
const elements=['mirror','sun','spirit','apparition','smoke','gravity','mud','cloud','blaze'];
const frame=a=>approvedAnimationFrame(a,characterPose(a),0);
for(const element of elements) {
  const atlas=JSON.parse(readFileSync(new URL(`../src/assets/${element}-approved.json`,import.meta.url)));
  test(`${element}: originals remain verbatim; 61 frames, approved order and fixed run anchors`,()=>{
    const frames=atlas[element].frames;
    assert.equal(frames.length,APPROVED_FRAME_COUNT);
    assert.ok(atlas.sources.length>=4);
    assert.deepEqual(atlas.missing,[]);
    for(const source of atlas.sources) {
      const bytes=readFileSync(new URL(`../art-source/level-two-approved/${source.file}`,import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
    }
    for(let d=0;d<3;d++) for(let r=0;r<5;r++){
      const fs=frames.slice(d*20+r*4,d*20+r*4+4);
      assert.deepEqual(fs.map(f=>f.key),[0,1,2,3]);
      assert.equal(new Set(fs.map(f=>f.height)).size,1);
      for(const f of fs) {
        assert.equal(f.direction,['front','side','back'][d]);
        assert.equal(f.action,['stand','run','damaged','strike','throw'][r]);
        assert.ok(f.w>0&&f.h>0&&f.anchorX>0&&f.anchorY>0);
        assert.ok(f.x>=4&&f.y>=4&&f.x+f.w<2048);
      }
      if(r===1)assert.equal(new Set(fs.map(f=>Math.round(f.sourceCrop[1]+f.anchorY))).size,1);
    }
    assert.equal(frames[60].action,'victory');
  });
  test(`${element}: run/flight, damage, strike and casting retain facing and do not mutate combat`,()=>{
    for(const [fx,fy,base,flip] of [[0,1,0,false],[1,0,20,false],[0,-1,40,false],[-1,0,20,true]]) {
      const a=Object.assign(makeFighter('approved',element,0,350,350),{fx,fy,castFx:fx,castFy:fy,movingTime:1,vx:fx*150,vy:fy*150});
      for(let i=0;i<8;i++) {
        a.gaitDistance=i*75/8;
        assert.equal(frame(a),base+4+Math.floor(i/2));
        assert.equal(characterPose(a).flip,flip);
      }
      a.movingTime=0;a.vx=a.vy=0;
      for(const [prop,duration,row] of [['swing',.22,3],['hitReact',.24,2],['castTime',.32,4]]) {
        for(let i=0;i<4;i++){
          a[prop]=duration*(1-(i+.1)/4);
          const before=structuredClone(a);
          assert.equal(frame(a),base+row*4+i);
          assert.deepEqual(a,before);
        }
        a[prop]=0;
      }
      a.victory=true;assert.equal(frame(a),60);
      a.victory=false;assert.equal(frame(a),base);
    }
  });
}

test('Level II source inventory records every supplied original and exact missing directions',()=>{
  const inventory=JSON.parse(readFileSync(new URL('../art-source/level-two-approved/inventory.json',import.meta.url)));
  let originals=0,missing=0;
  for(const [element,item] of Object.entries(inventory)) {
    assert.deepEqual(item.missing,['front','side','back','victory'].filter(d=>!item.sources[d]));
    for(const source of Object.values(item.sources)) {
      const bytes=readFileSync(new URL(`../art-source/level-two-approved/${source.file}`,import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
      originals++;
    }
    missing+=item.missing.length;
  }
  assert.equal(originals,36);assert.equal(missing,0);
  assert.deepEqual(inventory.mirror.missing,[]);
  assert.equal(inventory.gravity.sources.victory.file,'8-ChatGPT-Image-Dec-11-2026-at-12_31_09-AM.png');
});
