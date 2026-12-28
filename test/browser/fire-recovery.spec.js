import {spawn, execFileSync} from 'node:child_process';
import {test,expect} from '@playwright/test';
import {createLobbyServer} from '../../server/index.js';
import {signedTestAccount} from './local-lobby-service.js';
let server, preview;
test.beforeAll(async()=>{
 if(!process.env.RECOVERY_BASE_URL){
  execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{stdio:'pipe'});
  preview=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--port','4175','--strictPort','--host','127.0.0.1'],{stdio:'ignore'});
  for(let i=0;i<100;i++){try{if((await fetch(root)).ok)break;}catch{}await new Promise(r=>setTimeout(r,50));}
 }
 server=createLobbyServer({verifyUser:async id=>({id,user_metadata:{username:id}})});await new Promise(r=>server.server.listen(0,'127.0.0.1',r));});
test.afterAll(async()=>{await server.close();preview?.kill();});
const root=process.env.RECOVERY_BASE_URL || 'http://127.0.0.1:4175/';
async function open(page,id){
 await page.route('**/app-config.json',r=>r.fulfill({json:{multiplayerUrl:`ws://127.0.0.1:${server.server.address().port}`}}));
 await page.addInitScript(()=>{HTMLElement.prototype.requestFullscreen=undefined;localStorage.setItem('elemental-settings',JSON.stringify({orientation:'auto',music:0,sfx:0}));});
 await page.goto(root);await page.waitForFunction(()=>window.__app?.screen==='home');await signedTestAccount(page,id);
}
test('built production preserves legacy inventory and offers only red/yellow color controls',async({page})=>{
 const masks=[];page.on('request',r=>{if(r.url().includes('fire-cosmetic-regions'))masks.push(r.url());});
 await open(page,'recovery-player');
 await page.evaluate(()=>{const s=__app.progressionStore();for(const id of ['fire:outfit:azure','fire:skin:copper','fire:hair:violet','fire:weapon:emerald'])s.save.earned.unlocks[id]='2026-12-20';s.rebuild();s.setFireColors({outfit:'fire:outfit:azure',skin:'fire:skin:copper',hair:'fire:hair:violet',weapon:'fire:weapon:emerald'});__app.openProgress('cosmetics');});
 await expect(page.locator('[data-cosmetic-group="outfit"]')).toHaveCount(0);
 await page.locator('[data-cosmetic-group="materials"]').click();
 await expect(page.locator('[data-material-element]')).toHaveCount(1);
 await page.locator('[data-material-element]').selectOption('fire');
 await expect(page.locator('[data-material-region]')).toHaveText(['Outer Flame','Inner Flame']);
 await expect(page.locator('[data-material-color^="fire:hair:"]')).toHaveCount(0);
 await expect(page.locator('[data-material-color^="fire:weapon:"]')).toHaveCount(0);
 expect(await page.evaluate(()=>Object.keys(__app.progressionStore().state.equipped).sort())).toEqual(['hair','outfit','skin','weapon']);
 expect(masks.length).toBeGreaterThan(0);
});
test('two independent built clients: directory, room-ID join, countdown, authoritative movement, results and reconnection',async({browser})=>{
 test.setTimeout(90000);const contexts=await Promise.all([1,2].map(()=>browser.newContext()));const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));const errors=[];
 try{
  for(const p of[a,b])p.on('pageerror',e=>errors.push(e.message));await open(a,'Alice');await open(b,'Bob');
  await a.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));await a.waitForFunction(()=>__app.lobby?.state);
  const id=await a.evaluate(()=>__app.lobby.state.roomId),room=server.rooms.get(id);
  await b.evaluate(()=>__app.openLobby('tdm',false,{action:'browse'}));await b.locator('[data-choose-join]').click();await expect(b.locator('[data-join]').first()).toBeVisible();
  await b.evaluate(id=>__app.lobby.joinRoom(id),id);await b.waitForFunction(()=>__app.lobby?.state?.members.length===2);
  await a.evaluate(()=>__app.lobby.send({kind:'start'}));await a.waitForFunction(()=>__app.lobby.state.phase==='battle',null,{timeout:15000});await b.waitForFunction(()=>__app.lobby.state.phase==='battle');
  room.game.ai=()=>{};const fid=await a.evaluate(()=>__arena.game.player.id),actor=room.game.fighters.find(f=>f.id===fid),x=actor.x;
  await a.keyboard.down('d');await expect.poll(()=>actor.x).toBeGreaterThan(x+5);await a.keyboard.up('d');
  await expect.poll(()=>b.evaluate(id=>__arena.game.fighters.find(f=>f.id===id)?.x,fid)).toBeGreaterThan(x+5);
  await b.evaluate(()=>__app.lobby.socket.close());await b.waitForFunction(()=>__app.lobby.socket.readyState===3);
  await b.evaluate(id=>__app.openLobby('tdm',false,{action:'join',roomId:id}),id);await b.waitForFunction(()=>__app.lobby?.state?.phase==='battle');
  room.game.finish(actor.team,'Local recovery verification');
  for(const p of[a,b])await p.waitForFunction(()=>__app.progressionStore().state.totals.matches===1);
  const ids=await Promise.all([a,b].map(p=>p.evaluate(()=>__app.progressionStore().save.matches[0].id)));expect(ids[0]).not.toEqual(ids[1]);
  expect(errors).toEqual([]);
 }finally{for(const c of contexts)await c.close();}
});

test('both built War clients retain Jade through deaths, timed respawns and peer reconnect',async({browser})=>{
 test.setTimeout(90000);
 const contexts=await Promise.all([1,2].map(()=>browser.newContext({viewport:{width:390,height:844}})));
 const [a,b]=await Promise.all(contexts.map(c=>c.newPage()));
 const colors={outfit:'fire:outfit:jade',skin:'fire:skin:jade'};
 try{
  await open(a,'Jade');await open(b,'Observer');
  await a.evaluate(colors=>{
   const s=__app.progressionStore();for(const id of Object.values(colors))s.save.earned.unlocks[id]='2026-12-23';s.rebuild();s.setFireColors(colors);
   __app.account.user.user_metadata.default_element='fire';
   __app.openLobby('war',false,{action:'create'});
  },colors);
  await a.waitForFunction(()=>__app.lobby?.state);
  const id=await a.evaluate(()=>__app.lobby.state.roomId);
  await b.evaluate(id=>__app.openLobby('war',false,{action:'join',roomId:id}),id);
  await b.waitForFunction(()=>__app.lobby?.state?.members.length===2);
  await a.evaluate(()=>__app.lobby.send({kind:'start'}));
  await a.waitForFunction(()=>__app.lobby.state.phase==='battle',null,{timeout:15000});
  await b.waitForFunction(()=>__app.lobby.state.phase==='battle');
  const room=server.rooms.get(id),g=room.game;g.ai=()=>{};
  const fid=await a.evaluate(()=>__arena.game.player.id),actor=g.fighters.find(f=>f.id===fid),enemy=g.fighters.find(f=>f.team!==actor.team);
  expect(actor.cosmetics).toEqual(colors);
  for(let life=0;life<2;life++){
   g.fell(actor,{killer:enemy});
   for(const p of [a,b])await p.waitForFunction(fid=>__arena.game.fighters.find(f=>f.id===fid)?.alive===false,fid);
   if(life)actor.respawnAt=g.time+.3; // First death exercises the full 10-second War timer.
   for(const p of [a,b]){
    await p.waitForFunction(fid=>__arena.game.fighters.find(f=>f.id===fid)?.alive===true,fid,{timeout:15000});
    expect(await p.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid)?.cosmetics,fid)).toEqual(colors);
    expect(await p.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid)?.displayName,fid)).toBe('Jade');
   }
   expect(actor.deaths).toBe(life+1);
  }
  await a.waitForFunction(()=>__arena.game.player.spawnFlash<=0);
  await a.screenshot({path:'docs/review/fire-colors/jade-after-respawn.png'});
  await b.evaluate(()=>__app.lobby.socket.close());await b.waitForFunction(()=>__app.lobby.socket.readyState===3);
  await b.evaluate(id=>__app.openLobby('war',false,{action:'join',roomId:id}),id);
  await b.waitForFunction(()=>__app.lobby?.state?.phase==='battle');
  expect(await b.evaluate(fid=>__arena.game.fighters.find(f=>f.id===fid)?.cosmetics,fid)).toEqual(colors);
 }finally{for(const c of contexts)await c.close();}
});
