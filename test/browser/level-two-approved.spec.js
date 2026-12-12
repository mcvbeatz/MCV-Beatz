import { test, expect } from '@playwright/test';
import { createLobbyServer } from '../../server/index.js';
import { mkdir } from 'node:fs/promises';
const shots='test-results/level-two-approved';
let service;
test.beforeAll(async()=>{
  service=createLobbyServer({verifyUser:async(id)=>({id})});
  await new Promise(r=>service.server.listen(0,'127.0.0.1',r));
  await mkdir(shots,{recursive:true});
});
test.afterAll(async()=>service.close());
async function open(page,width=390,height=844){
  await page.setViewportSize({width,height});
  await page.route('**/app-config.json',r=>r.fulfill({json:{multiplayerUrl:`ws://127.0.0.1:${service.server.address().port}`}}));
  await page.addInitScript(()=>{
    HTMLElement.prototype.requestFullscreen=undefined;
    localStorage.setItem('elemental-settings',JSON.stringify({orientation:'auto',music:0,sfx:0}));
  });
  await page.goto('/');
  await page.waitForFunction(()=>window.__app?.screen==='home');
  expect(await page.evaluate(async()=>await(await import('/src/characters.js')).charactersReady)).toBe(true);
}
for(const element of ['mirror','sun','spirit','apparition','smoke','gravity','mud','cloud','blaze']) test(`${element}: every frame, direction, portrait and victory uses approved atlas`,async({page})=>{
  await open(page,1600,1000);
  const result=await page.evaluate(async(element)=>{
    const {drawCharacter,characterPose,drawFallenCharacter,paintPortraits}=await import('/src/characters.js');
    const {approvedAnimationFrame}=await import('/src/approved-animation.js');
    const {makeFighter}=await import('/src/combat.js');
    const spec=(await import(`/src/assets/${element}-approved.json`)).default[element];
    const canvas=document.createElement('canvas');canvas.id='base-review';canvas.width=1600;canvas.height=1000;
    canvas.style='position:fixed;inset:0;z-index:99999;background:#123c3d';document.body.append(canvas);
    const c=canvas.getContext('2d'),calls=[],draw=c.drawImage.bind(c);
    c.drawImage=(...args)=>{calls.push({url:args[0].src,xy:args.slice(1,3)});draw(...args);};
    c.fillStyle='#123c3d';c.fillRect(0,0,1600,1000);
    const hashes=[],bad=[],mutations=[];
    for(const [di,[fx,fy,name]] of [[0,1,'FRONT'],[1,0,'RIGHT'],[0,-1,'BACK'],[-1,0,'LEFT']].entries()) {
      for(let row=0;row<5;row++) for(let key=0;key<4;key++) {
        const a=Object.assign(makeFighter('review',element,0,0,0),{fx,fy,castFx:fx,castFy:fy});
        const t=key*.25;
        if(row===1) Object.assign(a,{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:key*75/4});
        if(row===2) a.hitReact=.24*(1-(key+.1)/4);
        if(row===3) a.swing=.22*(1-(key+.1)/4);
        if(row===4) a.castTime=.32*(1-(key+.1)/4);
        const before=JSON.stringify(a),i=approvedAnimationFrame(a,characterPose(a),t),f=spec.frames[i];
        const x=di*400+key*100+50,y=row*140+123;
        c.fillStyle='#ffe6a0';c.font='11px sans-serif';c.fillText(`${name} ${['stand','run','hurt','strike','throw'][row]} ${key+1}`,x-38,y-112);
        c.strokeStyle='#466265';c.beginPath();c.moveTo(x-38,y);c.lineTo(x+38,y);c.stroke();
        c.save();c.translate(x,y);drawCharacter(c,a,t);c.restore();
        const call=calls.at(-1);
        if(!call.url.includes(`${element}-approved`)||call.xy[0]!==f.x||call.xy[1]!==f.y)bad.push(i);
        if(JSON.stringify(a)!==before)mutations.push(i);
        hashes.push(i);
      }
    }
    const a=makeFighter('win',element,0,0,0);a.victory=true;
    c.save();c.translate(160,810);drawCharacter(c,a,0);c.restore();
    const victory=calls.at(-1);
    a.victory=false;
    c.save();c.translate(450,805);drawFallenCharacter(c,{fighter:a,elapsed:.1,duration:1});c.restore();
    const fallen=calls.at(-1);
    // UI previews also use the exact new atlas, not a retained legacy portrait.
    const host=document.createElement('div');host.innerHTML=[0,1,2].map(v=>`<canvas data-character="${element}" data-view="${v}" width="96" height="96"></canvas>`).join('');
    paintPortraits(host);
    const portraits=[...host.children].map(x=>x.toDataURL());
    return {bad,mutations,distinct:new Set(hashes).size,victory:victory.url,fallen:fallen.url,portraits:new Set(portraits).size};
  },element);
  expect(result).toMatchObject({bad:[],mutations:[],distinct:60,portraits:3});
  expect(result.victory).toContain(`${element}-approved`);expect(result.fallen).toContain(`${element}-approved`);
  await page.locator('#base-review').screenshot({path:`${shots}/${element}-runtime-all-directions.png`});
});

for(const [width,height] of [[390,844],[844,390]]) test(`Level II setup, combat and victory ${width}x${height}`,async({page})=>{
  await open(page,width,height);
  const {discoverTestForms}=await import('./local-lobby-service.js');
  await discoverTestForms(page,['mirror','sun','spirit','apparition','smoke','gravity','mud','cloud','blaze']);
  await page.evaluate(()=>__app.chooseMode('fused'));
  for(const element of ['sun','spirit','apparition','smoke','gravity','mud','cloud','blaze','mirror']) {
    await page.locator(`[data-element="${element}"]`).click();
    await expect(page.locator(`.setup-champion canvas[data-character="${element}"]`)).toBeVisible();
    await page.screenshot({path:`${shots}/setup-${element}-${width}.png`});
  }
  await page.locator('#begin-btn').click();
  await page.waitForFunction(()=>__arena.started);
  await page.evaluate(()=>{__arena.game.ai=()=>{};__arena.game.countdown=0;});
  const start=await page.evaluate(()=>__arena.game.player.x);
  await page.keyboard.down('d');
  await expect.poll(()=>page.evaluate(()=>__arena.game.player.x)).toBeGreaterThan(start+5);
  await page.keyboard.up('d');
  await page.screenshot({path:`${shots}/battle-mirror-${width}.png`});
  await page.evaluate(()=>__arena.game.finish(__arena.game.player.team,'Approved Mirror verification'));
  // The match-ending slow-motion scene intentionally suppresses victory poses.
  // Capture the normal celebration only after that three-second sequence.
  await page.waitForFunction(()=>__arena.game.player.victory && __arena.game.celebrationElapsed>.15);
  await page.screenshot({path:`${shots}/victory-mirror-${width}.png`});
});
