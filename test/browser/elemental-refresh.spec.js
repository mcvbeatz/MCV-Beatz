import { test, expect } from '@playwright/test';
import { createLobbyServer } from '../../server/index.js';
import { mkdir } from 'node:fs/promises';
const shots='test-results/elemental-refresh';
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
for(const element of ['lightning','demonic','invincible']) test(`${element}: every frame, direction, portrait and victory uses approved atlas`,async({page})=>{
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


for(const element of ['mud','earth','demonic'])test(`${element}: native mask comparisons, all poses and cache`,async({page})=>{
 await open(page,1200,1900);
 const result=await page.evaluate(async element=>{
  const {drawCharacter}=await import('/src/characters.js');
  const {makeFighter}=await import('/src/combat.js');
  const {materialMasksReady,materialCacheStats}=await import('/src/material-cosmetic-renderer.js');
  const {reviewedColors,reviewedRegions}=await import('/src/elemental-colors.js');
  if(!await materialMasksReady(element))throw Error('Mask unavailable');
  const colors=reviewedColors(),regions=reviewedRegions(element),choices=regions.map(([id])=>colors.find(c=>c.element===element&&c.region===id));
  const canvas=document.createElement('canvas');canvas.id='material-review';canvas.width=1200;canvas.height=1900;canvas.style='position:fixed;inset:0;z-index:999999;background:#123c3d';document.body.append(canvas);const ctx=canvas.getContext('2d');ctx.fillStyle='#123c3d';ctx.fillRect(0,0,1200,1900);
  const stats=[],mutations=[];
  for(let i=0;i<61;i++){
   const direction=i<60?Math.floor(i/20):0,row=Math.floor(i%20/4),key=i%4;
   const [fx,fy]=[[0,1],[1,0],[0,-1]][direction];
   const a=Object.assign(makeFighter('review',element,0,0,0),{fx,fy,castFx:fx,castFy:fy});
   const time=key*.25;
   if(row===1)Object.assign(a,{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:key*75/4});
   if(row===2)a.hitReact=.24*(1-(key+.1)/4);
   if(row===3)a.swing=.22*(1-(key+.1)/4);
   if(row===4)a.castTime=.32*(1-(key+.1)/4);
   if(i===60)a.victory=true;
   for(let variant=0;variant<4;variant++){
    a.cosmetics=Object.fromEntries(choices.filter((_,k)=>variant===3||variant===k+1).map(c=>[c.slot,c.id]));
    const x=(i%3)*400+variant*100+50,y=Math.floor(i/3)*88+82;
    const before=JSON.stringify(a);ctx.save();ctx.translate(x,y);drawCharacter(ctx,a,time);ctx.restore();if(before!==JSON.stringify(a))mutations.push(i);
    if(i<3){ctx.fillStyle='#ffdf89';ctx.font='10px sans-serif';ctx.fillText(['Original',regions[0][1],regions[1][1],'Both'][variant],x-45,10);}
   }
  }
  const a=makeFighter('cache',element,0,0,0);a.cosmetics=Object.fromEntries(choices.map(c=>[c.slot,c.id]));
  for(let i=0;i<100;i++){const start=performance.now();drawCharacter(ctx,a,0);stats.push(performance.now()-start);}
  return {mutations,cache:materialCacheStats(),cacheMs:stats.slice(1).reduce((a,b)=>a+b,0)/99};
 },element);
 expect(result.mutations).toEqual([]);expect(result.cache.frames).toBeGreaterThan(0);expect(result.cache.bytes).toBeLessThanOrEqual(result.cache.limit);
 console.log(element,JSON.stringify(result));
 await page.locator('#material-review').screenshot({path:`${shots}/${element}-all-poses-colors.png`});
});

for(const [width,height] of [[390,844],[844,390]])test(`customizer ownership, default and persistence ${width}x${height}`,async({page})=>{
 await open(page,width,height);
 await page.evaluate(async()=>{
  const {mountElementalCustomizer}=await import('/src/elemental-customizer.js');
  const {ProgressionStore}=await import('/src/progression-storage.js');
  const {reviewedColors}=await import('/src/elemental-colors.js');
  const store=new ProgressionStore('material-browser',localStorage);
  store.complete({id:'material-discovery',date:'2026-12-24T00:00:00Z',mode:'ffa',completed:true,practice:false,result:'victory',duration:180,startingForm:'earth',finalForm:'mud',forms:{mud:{seconds:180,fusions:1}},objectives:{fusions:1},stats:{kills:0,deaths:0,damageDealt:0,damageReceived:0,healing:0}});
  store.save.earned.unlocks=Object.fromEntries(reviewedColors().filter(c=>c.element==='mud'&&c.level===2).map(c=>[c.id,'2026-12-24T00:00:00Z']));store.persist();store.refreshFromDevice();
  const root=document.createElement('main');root.id='material-ui';root.style='position:fixed;inset:0;overflow:auto;background:#123c3d;z-index:99999;padding:12px;color:white';document.body.append(root);
  window.materialStore=store;
  const mount=e=>mountElementalCustomizer(root,store,e=>mount(e),e);mount('mud');
 });
 await expect(page.locator('[data-material-status]')).toHaveText('Equipped');
 await page.locator('[data-material-color="c:mud:skin:azure"]').click();
 await expect(page.locator('[data-material-save]')).toBeEnabled();
 await page.locator('[data-material-save]').click();
 await expect(page.locator('[data-material-element]')).toHaveValue('mud');
 expect(await page.evaluate(()=>materialStore.state.equipped['c:mud:skin'])).toBe('c:mud:skin:azure');
 await page.locator('[data-material-color="c:mud:skin:violet"]').click();
 await expect(page.locator('[data-material-save]')).toBeDisabled();
 await expect(page.locator('[data-material-status]')).toContainText('Preview only');
 await page.locator('[data-material-turn]').click();await page.locator('[data-material-motion]').click();
 await page.screenshot({path:`${shots}/customizer-${width}.png`});
 await page.locator('[data-material-reset]').click();
 expect(await page.evaluate(()=>materialStore.state.equipped['c:mud:skin'])).toBeUndefined();
 await page.locator('[data-material-element]').selectOption('light');
 await expect(page.locator('[data-material-save]')).toBeDisabled();
 await page.locator('[data-material-color="c:light:hair:azure"]').click();
 await expect(page.locator('[data-material-status]')).toContainText('Preview only');
 await expect(page.locator('[data-material-save]')).toBeDisabled();
});

for(const [width,height] of [[390,844],[844,390]])test(`actual account color controls ${width}x${height}`,async({page})=>{
 await open(page,width,height);
 const {signedTestAccount}=await import('./local-lobby-service.js');await signedTestAccount(page,'Color Reviewer');
 await page.evaluate(()=>{
  const s=__app.progressionStore();
  s.complete({id:'review-discovery',date:'2026-12-24T00:00:00Z',mode:'ffa',completed:true,practice:false,result:'victory',duration:180,startingForm:'earth',finalForm:'mud',forms:{mud:{seconds:180,fusions:1}},objectives:{fusions:1},stats:{kills:0,deaths:0,damageDealt:0,damageReceived:0,healing:0}});
  __app.openProgress('cosmetics');
 });
 await page.locator('[data-cosmetic-group="materials"]').click();
 await page.locator('[data-material-element]').selectOption('mud');
 await expect(page.locator('[data-material-status]')).toHaveText('Equipped');
 await page.locator('[data-material-color="c:mud:skin:azure"]').click();
 await page.locator('[data-material-save]').click();
 await expect(page.locator('[data-material-element]')).toHaveValue('mud');
 await page.locator('[data-material-region="armor"]').click();
 await page.locator('[data-material-color="c:mud:armor:jade"]').click();
 await page.screenshot({path:`${shots}/account-colors-${width}.png`,fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('two clients retain material equipment through authoritative fusions, respawn and reconnect',async({browser})=>{
 test.setTimeout(90000);
 const {signedTestAccount}=await import('./local-lobby-service.js');
 const {makeFighter,recipe}=await import('../../src/combat.js');
 const contexts=await Promise.all([1,2].map(()=>browser.newContext({viewport:{width:844,height:390}})));
 const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));const errors=[];
 const equipment={'c:lightning:armor':'c:lightning:armor:azure','c:invincible:hair':'c:invincible:hair:jade','c:earth:skin':'c:earth:skin:sand','c:earth:under':'c:earth:under:slate','c:mud:skin':'c:mud:skin:azure','c:mud:armor':'c:mud:armor:jade','c:demonic:heat':'c:demonic:heat:azure','c:demonic:darkness':'c:demonic:darkness:midnight','c:sun:heat':'c:sun:heat:white','c:sun:radiance':'c:sun:radiance:jade','c:sun:brightness':'c:sun:brightness:violet','c:sun:hair':'c:sun:hair:azure'};
 try{
  for(const [i,p] of[a,b].entries()){await open(p,844,390);await signedTestAccount(p,i?'Observer':'Colors');p.on('pageerror',e=>errors.push(e.message));}
  await a.evaluate(equipment=>{const s=__app.progressionStore();for(const id of Object.values(equipment))s.save.earned.unlocks[id]='2026-12-24T00:00:00Z';s.rebuild();for(const e of ['earth','mud','demonic','sun','lightning','invincible'])s.setElementColors(e,equipment);__app.account.user.user_metadata.default_element='earth';__app.openLobby('tdm',false,{action:'create'});},equipment);
  await a.waitForFunction(()=>__app.lobby?.state);const id=await a.evaluate(()=>__app.lobby.state.roomId),room=service.rooms.get(id);
  await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);await b.waitForFunction(()=>__app.lobby?.state?.members.length===2);
  await a.evaluate(()=>__app.lobby.send({kind:'start'}));
  for(const p of[a,b])await p.waitForFunction(()=>__app.lobby?.state?.phase==='battle',null,{timeout:15000});
  room.game.ai=()=>{};room.game.countdown=0;
  const fid=await a.evaluate(()=>__arena.game.player.id),actor=room.game.fighters.find(f=>f.id===fid);
  expect(actor.cosmetics).toEqual(equipment);
  for(const element of ['mud','lightning','demonic','invincible','sun']){
   const parts=recipe(element),cosmetics=actor.cosmetics;
   Object.assign(actor,makeFighter(fid,parts[0],actor.team,actor.x,actor.y),{cosmetics,displayName:'Colors'});
   expect(room.game.applyFusion(actor,parts.slice(1),{burst:false})).toBe(true);
   for(const p of[a,b])await p.waitForFunction(({fid,element})=>__arena.game.fighters.find(f=>f.id===fid)?.element===element,{fid,element});
   for(const p of[a,b])expect(await p.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid).cosmetics,fid)).toEqual(equipment);
   await a.screenshot({path:`${shots}/online-${element}.png`});
  }
  room.game.respawn(actor);expect(actor.cosmetics).toEqual(equipment);
  for(const p of[a,b])await expect.poll(()=>p.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid)?.cosmetics,fid)).toEqual(equipment);
  await b.evaluate(()=>__app.lobby.socket.close());await b.waitForFunction(()=>__app.lobby.socket.readyState===3);
  await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);await b.waitForFunction(()=>__app.lobby?.state?.phase==='battle');
  await expect.poll(()=>b.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid)?.cosmetics,fid)).toEqual(equipment);
  expect(errors).toEqual([]);
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
