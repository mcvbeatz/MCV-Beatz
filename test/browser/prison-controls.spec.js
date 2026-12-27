import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
for (const [width,height] of [[390,844],[844,390]]) test(`Stone Prison cues follow available escape actions ${width}x${height}`, async({page})=>{
 await page.setViewportSize({width,height});
 await page.addInitScript(()=>{HTMLElement.prototype.requestFullscreen=undefined;localStorage.setItem('elemental-settings',JSON.stringify({orientation:'auto',music:0,sfx:0}));});
 await page.goto('/');await page.waitForFunction(()=>window.__app?.screen==='home');
 await page.evaluate(()=>__app.chooseMode('duel'));await page.locator('#begin-btn').click();await page.waitForFunction(()=>__arena.started);
 await page.evaluate(async()=>{
  const {makeFighter}=await import('/src/combat.js'),g=__arena.game,a=g.player;
  g.update=()=>{};g.ai=()=>{};g.countdown=0;g.countingDown=false;
  Object.assign(a,makeFighter(a.id,'blaze',0,a.x,a.y),{prisonHp:65,spawnFlash:0,invulnerable:0});
 });
 await expect(page.locator('#attack-btn')).toHaveClass(/prison-escape/);
 await expect(page.locator('#utility-btn')).toHaveClass(/prison-escape/);
 await expect(page.locator('#charge-btn')).not.toHaveClass(/prison-escape/);
 await mkdir('test-results/prison-controls',{recursive:true});
 await page.screenshot({path:`test-results/prison-controls/prison-${width}.png`});
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(page.locator('#attack-btn')).toHaveCSS('animation-name','none');
 await page.evaluate(()=>{__arena.game.player.prisonHp=1;});
 await page.locator('#attack-btn').click();
 await expect.poll(()=>page.evaluate(()=>__arena.game.player.prisonHp)).toBe(0);
 await expect(page.locator('.prison-escape')).toHaveCount(0);
 // Zombies keeps picked-up actions on Ice. Existing labels/handlers remain.
 await page.evaluate(async()=>{const {Combat}=await import('/src/combat.js');const g=__arena.game;Object.assign(g,new Combat({mode:'zombies',players:2}));Object.assign(g.player,{prisonHp:65,zombieSkills:['teleport','burst','healing'],zombieCooldowns:{}});});
 await expect(page.locator('#utility-btn')).toHaveClass(/prison-escape/);
 await expect(page.locator('#extra-skill-0')).toHaveClass(/prison-escape/);
 await expect(page.locator('#extra-skill-1')).not.toHaveClass(/prison-escape/);
 await page.evaluate(()=>{__arena.game.player.zombieCooldowns.teleport=__arena.game.time+5;});
 await expect(page.locator('#utility-btn')).not.toHaveClass(/prison-escape/);
 await page.evaluate(()=>{__arena.game.player.alive=false;});
 await expect(page.locator('.prison-escape')).toHaveCount(0);
 await page.evaluate(()=>{const g=__arena.game;g.player.alive=true;g.lobby=true;});
 await expect(page.locator('.prison-escape')).toHaveCount(0);
});
