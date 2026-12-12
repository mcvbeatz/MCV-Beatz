import { test, expect } from '@playwright/test';
import { createLobbyServer } from '../../server/index.js';
import { mkdir } from 'node:fs/promises';
const shots='test-results/level-three-approved';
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
for(const element of ['divine','invincible','multi-dimensional','phoenix','terraformer']) test(`${element}: every frame, direction, portrait and victory uses approved atlas`,async({page})=>{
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

test('Dimensional teleport and Divine visibility outline retain effects and approved body poses',async({page})=>{
  await open(page,844,390);
  const result=await page.evaluate(async()=>{
    const {drawCharacter,drawDivineOutlineBody,characterPose}=await import('/src/characters.js');
    const {approvedAnimationFrame}=await import('/src/approved-animation.js');
    const {Combat,makeFighter}=await import('/src/combat.js');
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const c=canvas.getContext('2d'),calls=[];const draw=c.drawImage.bind(c);
    c.drawImage=(...args)=>{calls.push({url:args[0].src,xy:args.slice(1,3)});draw(...args);};
    const g=new Combat({mode:'duel',element:'multi-dimensional'}),a=g.player;
    g.map=null;Object.assign(a,{x:350,y:350,castTime:0,hitReact:0});
    const allowed=g.teleport(a,450,350);a.blink.remaining=.1;
    const before=JSON.stringify(a);c.save();c.translate(128,150);drawCharacter(c,a,.1);c.restore();
    const teleport=calls.at(-1).url,unchanged=before===JSON.stringify(a);
    const d=makeFighter('divine','divine',0,0,0);Object.assign(d,{fx:0,fy:-1,vx:0,vy:-100,movingTime:1,gaitDistance:40});
    c.save();c.translate(128,150);drawDivineOutlineBody(c,d,.3);c.restore();
    const f=(await import('/src/assets/divine-approved.json')).default.divine.frames[approvedAnimationFrame(d,characterPose(d),.3)];
    return {allowed,teleport,unchanged,outline:calls.at(-1),expected:[f.x,f.y]};
  });
  expect(result.allowed).toBe(true);expect(result.unchanged).toBe(true);
  expect(result.teleport).toContain('multi-dimensional-approved');
  expect(result.outline.url).toContain('divine-approved');expect(result.outline.xy).toEqual(result.expected);
});

for(const [width,height] of [[390,844],[844,390]]) test(`Level III setup, combat and victory ${width}x${height}`,async({page})=>{
  await open(page,width,height);
  const {discoverTestForms}=await import('./local-lobby-service.js');
  const elements=['divine','invincible','multi-dimensional','phoenix','terraformer'];
  await discoverTestForms(page,elements);
  await page.evaluate(()=>__app.chooseMode('fused3'));
  for(const element of elements){
    await page.locator(`[data-element="${element}"]`).click();
    await expect(page.locator(`.setup-champion canvas[data-character="${element}"]`)).toBeVisible();
    await page.screenshot({path:`${shots}/setup-${element}-${width}.png`});
  }
  await page.locator('#begin-btn').click();
  await page.waitForFunction(()=>__arena.started);
  await page.evaluate(async(elements)=>{
    const {makeFighter}=await import('/src/combat.js');
    const g=__arena.game,x=g.player.x,y=g.player.y;g.ai=()=>{};g.countdown=0;g.update=()=>{};
    g.fighters=elements.map((e,i)=>Object.assign(makeFighter(i?'review-'+i:'player',e,i?1:0,x+(i%3)*100,y+Math.floor(i/3)*110),{fx:[0,1,0,-1,0][i],fy:[1,0,-1,0,1][i],spawnFlash:0,invulnerable:0}));
    g.player=g.fighters[0];
  },elements);
  await page.screenshot({path:`${shots}/battle-${width}.png`});
  await page.evaluate(()=>{for(const f of __arena.game.fighters){f.victory=true;f.victoryTime=1;}});
  await page.screenshot({path:`${shots}/victory-${width}.png`});
});

test('two online clients display authoritative Level II and III fusions, movement, casting and victory',async({browser})=>{
  test.setTimeout(60000);
  const {makeFighter,recipe}=await import('../../src/combat.js');
  const contexts=await Promise.all([1,2].map(()=>browser.newContext()));
  const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));const errors=[];
  try{
    for(const p of[a,b]){await open(p,844,390);p.on('pageerror',e=>errors.push(e.message));}
    await a.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));
    await a.waitForFunction(()=>__app.lobby?.state);
    const id=await a.evaluate(()=>__app.lobby.state.roomId);
    await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
    await b.waitForFunction(()=>__app.lobby?.state);
    const room=service.rooms.get(id);room.startBattle();room.game.ai=()=>{};room.game.countdown=0;
    for(const p of[a,b])await p.waitForFunction(()=>__app.lobby.state.phase==='battle');
    const fighterId=await a.evaluate(()=>__arena.game.player.id);
    const fighter=room.game.fighters.find(f=>f.id===fighterId);
    // Use the map's legal spawn: (350,350) is outside the Garden's floor.
    const spawn={x:fighter.x,y:fighter.y};
    for(const element of ['sun','spirit','apparition','smoke','gravity','mud','cloud','blaze','mirror','terraformer','invincible','multi-dimensional','divine','phoenix']){
      const parts=recipe(element);
      Object.assign(fighter,makeFighter(fighter.id,parts[0],fighter.team,spawn.x,spawn.y));
      expect(room.game.applyFusion(fighter,parts.slice(1),{burst:false})).toBe(true);
      expect(fighter.element).toBe(element);
      for(const p of[a,b])await p.waitForFunction(({fighterId,element})=>__arena.game.fighters.find(f=>f.id===fighterId)?.element===element,{fighterId,element});
      await a.screenshot({path:`${shots}/online-${element}.png`});
    }
    const start=fighter.x;
    await a.bringToFront();
    await a.waitForFunction(()=>__app.screen==='battle' && !__app.slidesOpen && !__app.settingsOpen);
    await a.keyboard.down('d');await expect.poll(()=>fighter.x).toBeGreaterThan(start+5);await a.keyboard.up('d');
    await expect.poll(()=>b.evaluate(id=>__arena.game.fighters.find(f=>f.id===id)?.x,fighterId)).toBeGreaterThan(start+5);
    fighter.castCd=0;expect(room.game.cast(fighter,1,'light')).toBe(true);
    await expect.poll(()=>b.evaluate(id=>__arena.game.fighters.find(f=>f.id===id)?.castTime,fighterId),{intervals:[15]}).toBeGreaterThan(0);
    await a.screenshot({path:`${shots}/online-phoenix.png`});
    room.game.finish(fighter.team,'Approved Level III verification');
    for(const p of[a,b])await p.waitForFunction(id=>__arena.game.fighters.find(f=>f.id===id)?.victory && __arena.game.celebrationElapsed>.15,fighterId);
    await a.screenshot({path:`${shots}/online-victory.png`});expect(errors).toEqual([]);
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});
