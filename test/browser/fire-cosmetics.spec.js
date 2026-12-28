import {readFileSync} from 'node:fs';
import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { signedTestAccount, installLobbyService } from './local-lobby-service.js';
const route=installLobbyService(test),shots='docs/review/fire-colors';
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
test('native palette pixels and simultaneous red/yellow recolor preserve all frame alpha, unmasked pixels, immutable fighter state and cache bounds',async({page})=>{
 test.setTimeout(60000);await open(page,1400,1000);await mkdir(shots,{recursive:true});
 const result=await page.evaluate(async()=>{
  const {cosmeticFrame,fireCacheStats}=await import('/src/fire-cosmetic-renderer.js');
  const {FIRE_COSMETICS,FIRE_COLOR_SLOTS}=await import('/src/fire-cosmetics.js');
  const {drawCharacter,characterPose,paintPortraits}=await import('/src/characters.js');
  const {approvedAnimationFrame}=await import('/src/approved-animation.js');
  const {makeFighter}=await import('/src/combat.js');
  const spec=(await import('/src/assets/fire-approved.json')).default.fire;
  const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src;});
  const art=await load('/src/assets/fire-approved.webp'),mask=await load('/src/assets/fire-cosmetic-regions.png');
  const data=image=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0);return c.getContext('2d').getImageData(0,0,c.width,c.height).data;};
  const original=data(art),m=data(mask),equipped=Object.fromEntries(FIRE_COLOR_SLOTS.map(slot=>[slot,FIRE_COSMETICS.find(c=>c.slot===slot).id]));
  let badAlpha=0,badOutside=0,badMask=0,changed=0,changedFrames=0,mutations=0;const timings=[];
  for(let i=0;i<m.length;i+=4)if((m[i]||m[i+1])&&(!original[i+3]||m[i]+m[i+1]!==255))badMask++;
  const review=document.createElement('canvas');review.id='fire-review';review.width=1400;review.height=2200;review.style='position:absolute;top:0;left:0;z-index:99999;background:#12383c;width:1400px;height:2200px;max-width:none;max-height:none';document.body.append(review);const ctx=review.getContext('2d');ctx.fillStyle='#12383c';ctx.fillRect(0,0,1400,2200);
  for(let i=0;i<61;i++){
   const f=spec.frames[i],t=performance.now(),out=cosmeticFrame('fire',art,f,equipped);timings.push(performance.now()-t);const pixels=data(out);let count=0;
   for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const a=((f.y+y)*2048+f.x+x)*4,b=(y*f.w+x)*4;if(original[a+3]!==pixels[b+3])badAlpha++;
    const diff=original[a]!==pixels[b]||original[a+1]!==pixels[b+1]||original[a+2]!==pixels[b+2];if(diff){count++;if(!m[a]&&!m[a+1])badOutside++;}}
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
for(const [w,h] of [[390,844],[844,390]])test(`simple two-region swatches, locks, saved equipment and reset ${w}`,async({page})=>{
 test.setTimeout(60000);await open(page,w,h);await seed(page);await page.evaluate(()=>__app.openProgress('cosmetics'));
 await expect(page.locator('[data-cosmetic-group="outfit"]')).toHaveCount(0);
 await page.locator('[data-cosmetic-group="materials"]').click();
 await expect(page.locator('[data-material-element]')).toHaveCount(1);
 await page.locator('[data-material-element]').selectOption('fire');
 const editor=page.locator('[data-elemental-customizer]');await expect(editor).toBeVisible();
 await expect(editor.locator('[data-material-region]')).toHaveText(['Outer Flame','Inner Flame']);
 await expect(editor.locator('select')).toHaveCount(1);
 await expect(editor.locator('[data-material-element]')).toHaveValue('fire');
 await editor.locator('[data-material-color="fire:outfit:jade"]').click();await expect(editor.locator('[data-material-save]')).toBeDisabled();await expect(editor.locator('[data-material-status]')).toContainText('Level 5');
 await editor.locator('[data-material-color="fire:outfit:azure"]').click();
 await editor.locator('[data-material-region="skin"]').click();await editor.locator('[data-material-color="fire:skin:violet"]').click();
 await expect(editor.locator('[data-material-save]')).toBeEnabled();
 await editor.locator('[data-material-save]').click();
 expect(await page.evaluate(()=>Object.keys(__app.progressionStore().state.equipped).sort())).toEqual(['outfit','skin']);
 await expect(editor.locator('[data-material-status]')).toContainText('Equipped');
 await editor.scrollIntoViewIfNeeded();await editor.screenshot({path:`${shots}/customizer-${w}.png`});
 expect(await editor.evaluate(e=>e.scrollWidth>e.clientWidth+1)).toBe(false);
 await editor.locator('[data-material-motion]').click();await editor.locator('[data-material-turn]').click();
 await editor.locator('[data-material-reset]').click();await expect(editor.locator('[data-material-status]')).toContainText('Original');expect(await page.evaluate(()=>__app.progressionStore().state.equipped)).toEqual({});
});
test('two clients retain red/yellow colors through authoritative lobby, battle and reconnect',async({browser})=>{
 test.setTimeout(90000);const contexts=await Promise.all([1,2].map(()=>browser.newContext()));const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));
 try{
  await open(a,844,390);await seed(a);await a.evaluate(()=>__app.progressionStore().setFireColors({outfit:'fire:outfit:azure',skin:'fire:skin:violet'}));
  await open(b,844,390);
  await a.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));await a.waitForFunction(()=>__app.lobby?.state);
  const id=await a.evaluate(()=>__app.lobby.state.roomId);await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
  await b.waitForFunction(()=>__app.lobby?.state?.members.length===2);
  await expect.poll(()=>b.evaluate(()=>__app.lobby.state.members.find(m=>m.name==='fire-owner')?.cosmetics?.skin)).toBe('fire:skin:violet');
  await expect.poll(()=>a.evaluate(()=>__app.lobby.state.members.find(m=>m.name==='fire-owner')?.element)).toBe('fire');
  await a.evaluate(()=>__app.lobby.send({kind:'start'}));await a.waitForFunction(()=>__app.lobby.state.phase==='battle',null,{timeout:15000});
  await b.waitForFunction(()=>__arena?.game?.fighters?.some(f=>f.cosmetics?.skin==='fire:skin:violet'));
  await a.waitForFunction(()=>__arena.game.player.spawnFlash <= 0);
  await a.screenshot({path:`${shots}/online-battle.png`});
  await b.evaluate(()=>__app.lobby.socket?.close());
  // Explicit reconnect uses the existing room reservation path.
  await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);
  await expect.poll(()=>b.evaluate(()=>__app.lobby?.state?.members.some(m=>m.cosmetics?.outfit==='fire:outfit:azure'))).toBe(true);
 }finally{for(const c of contexts)await c.close();}
});

test('original and both independent color regions at actual 64-unit gameplay scale',async({page})=>{
 await open(page,1000,900);await mkdir(shots,{recursive:true});
 await page.evaluate(async()=>{
  const {drawCharacter}=await import('/src/characters.js'),{makeFighter}=await import('/src/combat.js');
  const canvas=document.createElement('canvas');canvas.id='fire-comparison';canvas.width=960;canvas.height=800;
  canvas.style='position:absolute;top:0;left:0;z-index:999999;width:960px;height:800px;max-width:none;max-height:none;background:#12383c';document.body.append(canvas);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#12383c';ctx.fillRect(0,0,960,800);ctx.fillStyle='#ffe4a2';ctx.font='16px sans-serif';
  ['Original','Outer Flame → Azure','Inner Flame → Violet','Both'].forEach((name,i)=>ctx.fillText(name,i*240+20,28));
  const looks=[{}, {outfit:'fire:outfit:azure'}, {skin:'fire:skin:violet'}, {outfit:'fire:outfit:azure',skin:'fire:skin:violet'}];
  const rows=['Front','Side','Back','Running','Damaged','Strike','Casting','Victory'];
  for(let row=0;row<rows.length;row++)for(let col=0;col<4;col++){
   const a=makeFighter('compare','fire',0,0,0);Object.assign(a,{cosmetics:looks[col],fx:row===1?1:0,fy:row===2?-1:row===1?0:1,castFx:0,castFy:1});
   if(row===3)Object.assign(a,{movingTime:1,vx:0,vy:100,gaitDistance:25});
   if(row===4)a.hitReact=.15;if(row===5)a.swing=.1;if(row===6)a.castTime=.2;if(row===7)a.victory=true;
   ctx.save();ctx.translate(col*240+120,110+row*94);drawCharacter(ctx,a,0);ctx.restore();
   ctx.fillStyle='#c7d8d5';ctx.font='11px sans-serif';ctx.fillText(rows[row],col*240+10,115+row*94);
  }
 });
 await page.locator('#fire-comparison').screenshot({path:`${shots}/gameplay-scale-comparison.png`});
});

test('contrasting flame palettes preserve real atlas alpha and never turn Azure / original transitions green',async({page})=>{
 test.setTimeout(90000);await open(page,1200,1100);await mkdir(shots,{recursive:true});
 const audit=await page.evaluate(async()=>{
  const {cosmeticFrame}=await import('/src/fire-cosmetic-renderer.js');
  const {drawCharacter}=await import('/src/characters.js'),{makeFighter}=await import('/src/combat.js');
  const spec=(await import('/src/assets/fire-approved.json')).default.fire;
  const art=await new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.src='/src/assets/fire-approved.webp';});
  const canvas=document.createElement('canvas');canvas.width=art.width;canvas.height=art.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(art,0,0);
  const original=ctx.getImageData(0,0,art.width,art.height).data;
  const combinations=[['azure','violet'],['azure','copper'],['jade','rose'],['rose','jade'],['violet','umber'],['copper','azure'],['silver','violet'],['umber','silver']];
  let badAlpha=0,greenContamination=0,preservedOriginalTints=0;let checked=0;
  for(const [outer,inner] of combinations)for(const f of spec.frames){
   const out=cosmeticFrame('fire',art,f,{outfit:`fire:outfit:${outer}`,skin:`fire:skin:${inner}`});
   ctx.clearRect(0,0,f.w,f.h);ctx.drawImage(out,0,0);const pixels=ctx.getImageData(0,0,f.w,f.h).data;
   for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
    if(original[((f.y+y)*2048+f.x+x)*4+3]!==pixels[(y*f.w+x)*4+3])badAlpha++;
   }
   checked++;
  }
  for(const f of spec.frames){
   const out=cosmeticFrame('fire',art,f,{outfit:'fire:outfit:azure'});
   ctx.clearRect(0,0,f.w,f.h);ctx.drawImage(out,0,0);const p=ctx.getImageData(0,0,f.w,f.h).data;
   for(let i=0;i<p.length;i+=4){
    // Canvas unpremultiplication is noisy on nearly transparent fringes. Check
    // visible chromatic pixels; exact alpha at every opacity is audited above.
    if(p[i+3]<128)continue;
    const r=p[i],g=p[i+1],b=p[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    if(d<16)continue;
    const h=((hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
    if(h>70&&h<170){
     const x=(i/4)%f.w,y=Math.floor(i/4/f.w),at=((f.y+y)*2048+f.x+x)*4;
     // The immutable WebP contains a few yellow-green near-white highlights.
     // Retain those original pixels; reject any NEW green from recoloring.
     if(r===original[at]&&g===original[at+1]&&b===original[at+2])preservedOriginalTints++;
     else greenContamination++;
    }
   }
  }
  const sheet=document.createElement('canvas');sheet.id='fire-contrast';sheet.width=1120;sheet.height=1040;
  sheet.style='position:absolute;top:0;left:0;z-index:999999;width:1120px;height:1040px;max-width:none;max-height:none;background:#12383c';document.body.append(sheet);
  const s=sheet.getContext('2d');s.fillStyle='#12383c';s.fillRect(0,0,1120,1040);s.fillStyle='#ffe4a2';s.font='17px sans-serif';
  ['Original','Outer Flame only','Inner Flame only','Both'].forEach((n,c)=>s.fillText(n,c*280+15,25));
  combinations.forEach(([outer,inner],row)=>{
   const looks=[{}, {outfit:`fire:outfit:${outer}`},{skin:`fire:skin:${inner}`},{outfit:`fire:outfit:${outer}`,skin:`fire:skin:${inner}`}];
   for(let c=0;c<4;c++){
    s.fillStyle='#c7d8d5';s.font='13px sans-serif';s.fillText(`${outer} / ${inner}`,c*280+15,row*125+49);
    for(let side=0;side<2;side++){
     const actor=Object.assign(makeFighter('compare','fire',0,0,0),{cosmetics:looks[c],fx:0,fy:side?-1:1});
     s.save();s.translate(c*280+85+side*115,row*125+126);drawCharacter(s,actor,0);s.restore();
    }
   }
  });
  return {badAlpha,greenContamination,checked,preservedOriginalTints};
 });
 console.log('Contrast atlas audit',JSON.stringify(audit));
 expect(audit).toMatchObject({badAlpha:0,greenContamination:0,checked:488});
 expect(audit.preservedOriginalTints).toBeGreaterThan(0);
 await page.locator('#fire-contrast').screenshot({path:`${shots}/contrasting-palettes.png`});
});

test('fine-detail comparison uses identical original frame geometry for original, previous and corrected colors',async({page})=>{
 const previous=readFileSync(new URL('../fixtures/fire-palette-v3.js',import.meta.url),'utf8');
 await page.route('**/__previous_fire_palette.js',r=>r.fulfill({contentType:'application/javascript',body:previous}));
 await open(page,1000,1300);
 for(const color of ['azure','jade']){
  await page.evaluate(async color=>{
   const {recolorFrame:before}=await import('/__previous_fire_palette.js');
   const {cosmeticFrame}=await import('/src/fire-cosmetic-renderer.js');
   const {fireColors}=await import('/src/fire-cosmetics.js');
   const spec=(await import('/src/assets/fire-approved.json')).default.fire;
   const load=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.src=src;});
   const [art,mask]=await Promise.all([load('/src/assets/fire-approved.webp'),load('/src/assets/fire-cosmetic-regions.png')]);
   const read=image=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d');x.drawImage(image,0,0);return x.getImageData(0,0,c.width,c.height).data;};
   const source=read(art),weights=read(mask),equipment={outfit:`fire:outfit:${color}`,skin:`fire:skin:${color}`};
   document.querySelector('#fire-details')?.remove();
   const sheet=document.createElement('canvas');sheet.id='fire-details';sheet.width=960;sheet.height=1200;sheet.style='position:absolute;top:0;left:0;z-index:999999;width:960px;height:1200px;max-width:none;max-height:none';document.body.append(sheet);
   const ctx=sheet.getContext('2d');ctx.fillStyle='#12383c';ctx.fillRect(0,0,960,1200);ctx.fillStyle='#ffe4a2';ctx.font='18px sans-serif';
   ['Original',`Previous ${color}`,`Updated ${color}`].forEach((s,i)=>ctx.fillText(s,i*320+14,28));
   [0,20,24,28,36,60].forEach((index,row)=>{
    const f=spec.frames[index],original=document.createElement('canvas'),old=document.createElement('canvas');
    for(const c of [original,old]){c.width=f.w;c.height=f.h;}
    original.getContext('2d').drawImage(art,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
    old.getContext('2d').putImageData(new ImageData(before(source,weights,2048,f,fireColors('fire',equipment)),f.w,f.h),0,0);
    [original,old,cosmeticFrame('fire',art,f,equipment)].forEach((image,col)=>{
     for(const [height,x] of [[144,col*320+125],[64,col*320+265]]){
      const scale=height/f.height;ctx.drawImage(image,x-f.anchorX*scale,210+row*190-f.anchorY*scale,f.w*scale,f.h*scale);
     }
     ctx.fillStyle='#c7d8d5';ctx.font='12px sans-serif';ctx.fillText(`${f.direction} · ${f.action}`,col*320+14,55+row*190);
    });
   });
  },color);
  await page.locator('#fire-details').screenshot({path:`${shots}/detail-${color}.png`});
 }
});
