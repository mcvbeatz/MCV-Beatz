import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyProgress,MAX_XP } from '../src/progression.js';
import { reviewedColors,materialColors } from '../src/elemental-colors.js';
import { unlockVisibleCosmetics } from '../src/rewards.js';
import { sunFramePixels } from '../src/sun-colors.js';

const equipped={'c:sun:heat':'c:sun:heat:white','c:sun:radiance':'c:sun:radiance:jade',
  'c:sun:brightness':'c:sun:brightness:violet','c:sun:hair':'c:sun:hair:azure'};
const choices=materialColors('sun',equipped);

test('Sun mastery grants the 22 color choices once and keeps other forms separate',()=>{
  const state=emptyProgress();
  state.mastery.sun=MAX_XP;
  const colors=reviewedColors().filter(c=>c.element==='sun');
  assert.equal(colors.length,22);
  assert.deepEqual(new Set(colors.map(c=>c.level)),new Set([2,5,10]));
  const earned=unlockVisibleCosmetics(state,'2026-12-27');
  assert.deepEqual(earned.filter(id=>id.startsWith('c:')).sort(),colors.map(c=>c.id).sort());
  assert.deepEqual(unlockVisibleCosmetics(state,'2026-12-28'),[]);
});

test('White Heat follows V3 shading with unchanged alpha and isolated hair and face',()=>{
  const frame={x:1,y:0,w:4,h:1};
  const source=new Uint8ClampedArray([184,31,19,205,184,31,19,191,184,31,19,255,255,255,255,255]);
  const mask=Uint8Array.of(0,0,0,255,0,0,255,255,255,0,0,0,0,0,255);
  const heat=sunFramePixels(source,mask,5,frame,[choices[0]]);
  const v=255*Math.pow((.76*184+.24*(.2126*184+.7152*31+.0722*19))/255,.72);
  assert.deepEqual(heat.slice(0,4),new Uint8ClampedArray([v*.99,v*.995,v,205]));
  assert.deepEqual(heat.slice(4),source.slice(4));
  const all=sunFramePixels(source,mask,5,frame,choices);
  assert.deepEqual(all.slice(0,4),heat.slice(0,4));
  assert.notDeepEqual(all.slice(4,7),source.slice(4,7));
  assert.equal(all[7],191);
  assert.deepEqual(all.slice(8),source.slice(8));
});

test('Feathered Sun boundaries use source-relative weights, without sequential tinting',()=>{
  const f={x:0,y:0,w:1,h:1},src=Uint8ClampedArray.of(178,105,73,127);
  const render=(...mask)=>sunFramePixels(src,mask,1,f,choices);
  const heat=render(255,0,0),gold=render(0,255,0),mix=render(100,90,0);
  for(let i=0;i<3;i++){
    const expected=(100*heat[i]+90*gold[i]+65*src[i])/255;
    assert.ok(Math.abs(expected-mix[i])<=1);
  }
  assert.equal(mix[3],127);
  assert.deepEqual(render(0,0,0),src);
});
