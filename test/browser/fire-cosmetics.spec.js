import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { signedTestAccount, installLobbyService } from './local-lobby-service.js';
const route=installLobbyService(test),shots='docs/review/fire-cosmetics';
async function open(page,w=390,h=844){
 await page.setViewportSize({width:w,height:h});await route(page);
 await page.addInitScript(()=>{HTMLElement.prototype.requestFullscreen=undefined;localStorage.setItem('elemental-settings',JSON.stringify({orientation:'auto',music:0,sfx:0}));});
 await page.goto('/');await page.waitForFunction(()=>window.__app?.screen==='home');
 await page.evaluate(async()=>{await (await import('/src/characters.js')).charactersReady;await(await import('/src/fire-cosmetic-renderer.js')).fireMasksReady;});
}
async function seed(page){await signedTestAccount(page,'fire-owner');await page.evaluate(async()=>{
 const {FIRE_COSMETICS}=await import('/src/fire-cosmetics.js');const s=__app.progressionStore();
 for(const c of FIRE_COSMETICS.filter(c=>c.level===2))s.save.earned.unlocks[c.id]=new Date().toISOString();s.rebuild();s.persist();
 __app.account.user.user_metadata.default_element='fire';
 });}
test('actual mask pixels and simultaneous recolor preserve all frame alpha, unmasked pixels, immutable fighter state and cache bounds',async({page})=>{
 test.setTimeout(60000);await open(page,1400,1000);await mkdir(shots,{recursive:true});
 const result=await page.evaluate(async()=>{
  const {cosmeticFrame,fireCacheStats}=await import('/src/fire-cosmetic-renderer.js');
  const {FIRE_COSMETICS,FIRE_SLOTS}=await import('/src/fire-cosmetics.js');
  const {drawCharacter,characterPose,paintPortraits}=await import('/src/characters.js');
  const {approvedAnimationFrame}=await import('/src/approved-animation.js');
  const {makeFighter}=await import('/src/combat.js');
  const spec=(await import('/src/assets/fire-approved.json')).default.fire;
  const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src;});
  const art=await load('/src/assets/fire-approved.webp'),mask=await load('/src/assets/fire-cosmetic-regions.png');
  const data=image=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0);return c.getContext('2d').getImageData(0,0,c.width,c.height).data;};
  const original=data(art),m=data(mask),equipped=Object.fromEntries(FIRE_SLOTS.map(slot=>[slot,FIRE_COSMETICS.find(c=>c.slot===slot).id]));
  let badAlpha=0,badOutside=0,badMask=0,changed=0,changedFrames=0,mutations=0;const timings=[];
  for(let i=0;i<m.length;i+=4)if(m[i]&&(!original[i+3]||m[i]>4))badMask++;
  const review=document.createElement('canvas');review.id='fire-review';review.width=1400;review.height=2200;review.style='position:absolute;top:0;left:0;z-index:99999;background:#12383c;width:1400px;height:2200px;max-width:none;max-height:none';document.body.append(review);const ctx=review.getContext('2d');ctx.fillStyle='#12383c';ctx.fillRect(0,0,1400,2200);
  for(let i=0;i<61;i++){
   const f=spec.frames[i],t=performance.now(),out=cosmeticFrame('fire',art,f,equipped);timings.push(performance.now()-t);const pixels=data(out);let count=0;
   for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const a=((f.y+y)*2048+f.x+x)*4,b=(y*f.w+x)*4;if(original[a+3]!==pixels[b+3])badAlpha++;
    const diff=original[a]!==pixels[b]||original[a+1]!==pixels[b+1]||original[a+2]!==pixels[b+2];if(diff){count++;if(!m[a])badOutside++;}}
   changed+=count;if(count)changedFrames++;
   const cellX=(i%7)*200,cellY=Math.floor(i/7)*240;
   const scale=Math.min(180/f.w,195/f.h);ctx.drawImage(out,cellX+(200-f.w*scale)/2,cellY+195-f.h*scale,f.w*scale,f.h*scale);ctx.fillStyle='#ffe2a0';ctx.font='12px sans-serif';ctx.fillText(`${i} ${f.direction} ${f.action}`,cellX+5,cellY+215);
  }
  const f=spec.frames[0],warm=cosmeticFrame('fire',art,f,equipped),start=performance.now();for(let i=0;i<1000;i++)cosmeticFrame('fire',art,f,equipped);const warmMs=(performance.now()-start)/1000;
  const same=warm===cosmeticFrame('fire',art,f,equipped),cache=fireCacheStats();
  let badAnimations=0;
  const audit=document.createElement('canvas');audit.width=audit.height=256;const ac=audit.getContext('2d');
  let call;const draw=ac.drawImage.bind(ac);ac.drawImage=(...args)=>{call=args;draw(...args);};
  for(let i=0;i<61;i++) {
   const f=spec.frames[i],key=f.key||0,t=key*.25;
   const [fx,fy]=f.direction==='side'?[1,0]:f.direction==='back'?[0,-1]:[0,1];
   const actor=Object.assign(makeFighter('audit','fire',0,0,0),{cosmetics:equipped,fx,fy,castFx:fx,castFy:fy});
   if(f.action==='run')Object.assign(actor,{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:key*75/4});
   if(f.action==='damaged')actor.hitReact=.24*(1-(key+.1)/4);
   if(f.action==='strike')actor.swing=.22*(1-(key+.1)/4);
   if(f.action==='throw')actor.castTime=.32*(1-(key+.1)/4);
   if(i===60)actor.victory=true;
   const before=JSON.stringify(actor);drawCharacter(ac,actor,t);
   if(JSON.stringify(actor)!==before)mutations++;
   if(approvedAnimationFrame(actor,characterPose(actor),t)!==i || call[0].width!==f.w || call[0].height!==f.h)badAnimations++;
  }
  const host=document.createElement('div');host.innerHTML='<canvas data-character="fire" width="200" height="200"></canvas>';paintPortraits(host);const base=host.firstChild.toDataURL();for(const [s,id] of Object.entries(equipped))host.firstChild.dataset[s]=id;paintPortraits(host);const portraitChanged=base!==host.firstChild.toDataURL();
  return {badAnimations,badAlpha,badOutside,badMask,changedFrames,changed,mutations,portraitChanged,same,cache,coldMean:timings.reduce((a,b)=>a+b)/61,coldMax:Math.max(...timings),warmMs};
 });
 expect(result).toMatchObject({badAnimations:0,badAlpha:0,badOutside:0,badMask:0,changedFrames:61,mutations:0,portraitChanged:true,same:true});expect(result.cache.bytes).toBeLessThanOrEqual(result.cache.limit);console.log('Fire measured frame processing',JSON.stringify(result));
 await page.locator('#fire-review').screenshot({path:`${shots}/all-61-combined.png`});
});
for(const [w,h] of [[390,844],[844,390]])test(`live account customization, locks, saved equipment and reset ${w}`,async({page})=>{
 test.setTimeout(60000);await open(page,w,h);await seed(page);await page.evaluate(()=>__app.openProgress('cosmetics'));
 const editor=page.locator('[data-fire-customizer]');await expect(editor).toBeVisible();
 await editor.locator('[data-fire-color=outfit]').selectOption('fire:outfit:jade');await expect(editor.locator('[data-fire-save]')).toBeDisabled();await expect(editor.locator('[data-fire-status]')).toContainText('locked');
 for(const [slot,color] of [['outfit','azure'],['skin','copper'],['hair','violet'],['weapon','emerald']])await editor.locator(`[data-fire-color=${slot}]`).selectOption(`fire:${slot}:${color}`);
 await expect(editor.locator('[data-fire-save]')).toBeEnabled();
 await editor.locator('[data-fire-animation]').selectOption('cast');
 await editor.locator('canvas').scrollIntoViewIfNeeded();await page.screenshot({path:`${shots}/customizer-${w}.png`});
 await editor.locator('[data-fire-save]').click();
 expect(await page.evaluate(()=>Object.keys(__app.progressionStore().state.equipped).sort())).toEqual(['hair','outfit','skin','weapon']);
 await expect(editor.locator('[data-fire-status]')).toContainText('Equipped');
 const persisted=await page.evaluate(async()=>{const {ProgressionStore}=await import('/src/progression-storage.js');return new ProgressionStore('fire-owner').state.equipped;});expect(persisted.hair).toBe('fire:hair:violet');
 const overflow=await editor.evaluate(e=>e.scrollWidth>e.clientWidth+1);expect(overflow).toBe(false);
 await editor.locator('[data-fire-reset]').click();await expect(editor.locator('[data-fire-status]')).toContainText('Default');expect(await page.evaluate(()=>__app.progressionStore().state.equipped)).toEqual({});
});
test('two clients retain all four appearance slots through authoritative lobby, battle and reconnect',async({browser})=>{
 test.setTimeout(90000);const contexts=await Promise.all([1,2].map(()=>browser.newContext()));const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));
 try{
  await open(a,844,390);await seed(a);await a.evaluate(()=>__app.progressionStore().setFireColors({outfit:'fire:outfit:azure',skin:'fire:skin:copper',hair:'fire:hair:violet',weapon:'fire:weapon:emerald'}));
  await open(b,844,390);
  await a.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));await a.waitForFunction(()=>__app.lobby?.state);
  const id=await a.evaluate(()=>__app.lobby.state.roomId);await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
  await b.waitForFunction(()=>__app.lobby?.state?.members.length===2);
  await expect.poll(()=>b.evaluate(()=>__app.lobby.state.members.find(m=>m.name==='fire-owner')?.cosmetics?.weapon)).toBe('fire:weapon:emerald');
  await expect.poll(()=>a.evaluate(()=>__app.lobby.state.members.find(m=>m.name==='fire-owner')?.element)).toBe('fire');
  await a.evaluate(()=>__app.lobby.send({kind:'start'}));await a.waitForFunction(()=>__app.lobby.state.phase==='battle',null,{timeout:15000});
  await b.waitForFunction(()=>__arena?.game?.fighters?.some(f=>f.cosmetics?.hair==='fire:hair:violet'));
  await a.waitForFunction(()=>__arena.game.player.spawnFlash <= 0);
  await a.screenshot({path:`${shots}/online-battle.png`});
  await b.evaluate(()=>__app.lobby.socket?.close());
  // Explicit reconnect uses the existing room reservation path.
  await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
  await expect.poll(()=>b.evaluate(()=>__app.lobby?.state?.members.some(m=>m.cosmetics?.outfit==='fire:outfit:azure'))).toBe(true);
 }finally{for(const c of contexts)await c.close();}
});
