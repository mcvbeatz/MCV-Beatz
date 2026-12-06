import { test, expect } from '@playwright/test';
import { createLobbyServer } from '../../server/index.js';
import { mkdir } from 'node:fs/promises';
const shots=process.env.LIGHT_SCREENSHOTS || 'test-results/light-approved';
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
test('every approved frame renders from the new atlas, with no gameplay mutation; inspect directional sheet',async({page})=>{
  await open(page,1280,900);
  const result=await page.evaluate(async()=>{
    const {drawCharacter,characterPose,drawFallenCharacter,paintPortraits}=await import('/src/characters.js');
    const {lightAnimationFrame}=await import('/src/light-animation.js');
    const {makeFighter}=await import('/src/combat.js');
    const spec=(await import('/src/assets/light-approved.json')).default.light;
    const canvas=document.createElement('canvas');canvas.id='light-review';canvas.width=1280;canvas.height=820;
    canvas.style='position:fixed;inset:0;z-index:99999;background:#123c3d';document.body.append(canvas);
    const c=canvas.getContext('2d'),calls=[],draw=c.drawImage.bind(c);
    c.drawImage=(...args)=>{calls.push({url:args[0].src,xy:args.slice(1,3)});draw(...args);};
    c.fillStyle='#123c3d';c.fillRect(0,0,1280,820);
    const hashes=[],bad=[],mutations=[];
    for(const [di,[fx,fy,name]] of [[0,1,'FRONT'],[1,0,'RIGHT'],[0,-1,'BACK'],[-1,0,'LEFT']].entries()) {
      for(let row=0;row<5;row++) for(let key=0;key<4;key++) {
        const a=Object.assign(makeFighter('review','light',0,0,0),{fx,fy,castFx:fx,castFy:fy});
        const t=key*.25;
        if(row===1) Object.assign(a,{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:key*75/4});
        if(row===2) a.hitReact=.24*(1-(key+.1)/4);
        if(row===3) a.swing=.22*(1-(key+.1)/4);
        if(row===4) a.castTime=.32*(1-(key+.1)/4);
        const before=JSON.stringify(a),i=lightAnimationFrame(a,characterPose(a),t),f=spec.frames[i];
        const x=di*320+key*80+40,y=row*140+123;
        c.fillStyle='#ffe6a0';c.font='11px sans-serif';c.fillText(`${name} ${['stand','run','hurt','strike','throw'][row]} ${key+1}`,x-38,y-112);
        c.strokeStyle='#466265';c.beginPath();c.moveTo(x-38,y);c.lineTo(x+38,y);c.stroke();
        c.save();c.translate(x,y);drawCharacter(c,a,t);c.restore();
        const call=calls.at(-1);
        if(!call.url.includes('light-approved')||call.xy[0]!==f.x||call.xy[1]!==f.y)bad.push(i);
        if(JSON.stringify(a)!==before)mutations.push(i);
        hashes.push(i);
      }
    }
    const a=makeFighter('win','light',0,0,0);a.victory=true;
    c.save();c.translate(160,810);drawCharacter(c,a,0);c.restore();
    const victory=calls.at(-1);
    a.victory=false;
    c.save();c.translate(450,805);drawFallenCharacter(c,{fighter:a,elapsed:.1,duration:1});c.restore();
    const fallen=calls.at(-1);
    // UI previews also use the exact new atlas, not a retained legacy portrait.
    const host=document.createElement('div');host.innerHTML=[0,1,2].map(v=>`<canvas data-character="light" data-view="${v}" width="96" height="96"></canvas>`).join('');
    paintPortraits(host);
    const portraits=[...host.children].map(x=>x.toDataURL());
    return {bad,mutations,distinct:new Set(hashes).size,victory:victory.url,fallen:fallen.url,portraits:new Set(portraits).size};
  });
  expect(result).toMatchObject({bad:[],mutations:[],distinct:60,portraits:3});
  expect(result.victory).toContain('light-approved');expect(result.fallen).toContain('light-approved');
  await page.locator('#light-review').screenshot({path:`${shots}/runtime-all-directions.png`});
});
for(const [width,height]of [[390,844],[844,390]]) test(`Light setup, movement, casting and victory ${width}x${height}`,async({page})=>{
  await open(page,width,height);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.evaluate(()=>__app.chooseMode('duel'));
  await page.locator('[data-element="light"]').click();
  await page.screenshot({path:`${shots}/setup-${width}.png`});
  await page.locator('#begin-btn').click();
  await page.evaluate(async()=>{
    const g=__arena.game;g.ai=()=>{};g.countdown=0;g.map=null;
    const {makeFighter}=await import('/src/combat.js');
    Object.assign(g.player,{x:350,y:350});
    g.fighters=[g.player,makeFighter('review-enemy','water',1,480,350)];
  });
  for(const [key,axis,sign]of [['d','x',1],['s','y',1],['a','x',-1],['w','y',-1]]){
    const before=await page.evaluate(axis=>__arena.game.player[axis],axis);
    await page.keyboard.down(key);
    await expect.poll(()=>page.evaluate(({axis,before,sign})=>(__arena.game.player[axis]-before)*sign,{axis,before,sign})).toBeGreaterThan(5);
    await page.keyboard.up(key);
  }
  const result=await page.evaluate(async()=>{
    const g=__arena.game,a=g.player,b=g.fighters.find(f=>f.team!==a.team);
    g.update=()=>{};a.spawnFlash=0;a.invulnerable=0;
    const oldHp=a.hp;g.damage(b,a,5);const damaged=a.hp<oldHp,reacted=a.hitReact>0;
    a.hitReact=0;a.castTime=0;a.castCd=0;
    const cast=g.cast(a,1,'light');
    const {characterPose}=await import('/src/characters.js');
    const {lightAnimationFrame}=await import('/src/light-animation.js');
    return {damaged,reacted,cast,frame:lightAnimationFrame(a,characterPose(a),g.time)};
  });
  expect(result,JSON.stringify(result)).toMatchObject({damaged:true,reacted:true,cast:true});expect(result.reacted).toBe(true);expect(result.cast).toBe(true);expect(result.frame%20).toBeGreaterThanOrEqual(16);
  await page.screenshot({path:`${shots}/battle-cast-${width}.png`});
  await page.evaluate(()=>{const g=__arena.game;g.celebrate([g.player.id]);});
  await page.screenshot({path:`${shots}/victory-${width}.png`});
  expect(errors).toEqual([]);
});
test('two connected players use new Light in lobby showcase, authoritative movement, cast and victory',async({browser})=>{
  test.setTimeout(60000);
  const contexts=await Promise.all([1,2].map(()=>browser.newContext()));
  const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));
  const errors=[];
  try{
    for(const p of [a,b]) {await open(p,844,390);p.on('pageerror',e=>errors.push(e.message));}
    await a.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));
    await a.waitForFunction(()=>__app.lobby?.state);
    const id=await a.evaluate(()=>__app.lobby.state.roomId);
    await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
    await b.waitForFunction(()=>__app.lobby?.state);
    for(const p of[a,b]){
      await p.locator('[data-lobby-tab=elemental]').click();
      const popup=p.locator('.lobby-element-dialog');
      await popup.locator('[data-choice=light]').click();
      if(p===a) await p.screenshot({path:`${shots}/lobby-showcase.png`});
      await popup.locator('[data-confirm]').click();
      await p.waitForFunction(()=>__arena.game.player.element==='light');
    }
    await a.screenshot({path:`${shots}/lobby-light.png`});
    const room=service.rooms.get(id);room.startBattle();room.game.ai=()=>{};room.game.countdown=0;
    for(const p of[a,b]) await p.waitForFunction(()=>__app.lobby.state.phase==='battle');
    const fighterId=await a.evaluate(()=>__arena.game.player.id);
    const authoritative=room.game.fighters.find(f=>f.id===fighterId);
    const start=authoritative.x;
    await a.keyboard.down('d');await expect.poll(()=>authoritative.x).toBeGreaterThan(start+5);await a.keyboard.up('d');
    await expect.poll(()=>b.evaluate(id=>__arena.game.fighters.find(f=>f.id===id)?.x,fighterId)).toBeGreaterThan(start+5);
    expect(room.game.fighters.filter(f=>f.element==='light').length).toBeGreaterThanOrEqual(2);
    authoritative.castCd=0;room.game.cast(authoritative,1,'light');
    await expect.poll(()=>b.evaluate(id=>__arena.game.fighters.find(f=>f.id===id)?.castTime,fighterId),{intervals:[15]}).toBeGreaterThan(0);
    await a.screenshot({path:`${shots}/online-light.png`});
    room.game.finish(authoritative.team,'Approved Light verification');
    for(const p of[a,b]) await p.waitForFunction(id=>__arena.game.fighters.find(f=>f.id===id)?.victory,fighterId);
    await a.screenshot({path:`${shots}/online-victory.png`});
    expect(errors).toEqual([]);
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});
