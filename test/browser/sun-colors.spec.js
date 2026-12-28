import { test, expect } from '@playwright/test';
import { signedTestAccount, discoverTestForms } from './local-lobby-service.js';

const equipment = {
  'c:sun:heat': 'c:sun:heat:white',
  'c:sun:radiance': 'c:sun:radiance:jade',
  'c:sun:brightness': 'c:sun:brightness:violet',
  'c:sun:hair': 'c:sun:hair:azure',
};
test.describe.configure({ timeout: 90000 });
test.beforeEach(async ({page}) => {
  await page.addInitScript(()=>{
    localStorage.setItem('elemental-settings', JSON.stringify({orientation:'auto',music:0,sfx:0}));
  });
  await page.route('**/app-config.json', r=>r.fulfill({json:{}}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__app?.screen==='home');
  expect(await page.evaluate(async()=>await (await import('/src/characters.js')).charactersReady)).toBe(true);
});

test('Sun V3 at native resolution, single regions and all four on every pose',async({page})=>{
  const report=await page.evaluate(async equipment=>{
    const {materialMasksReady,materialFrame,materialCacheStats}=await import('/src/material-cosmetic-renderer.js');
    const {sun}= (await import('/src/assets/sun-approved.json')).default;
    const art=new Image();art.src='/src/assets/sun-approved.webp';await art.decode();
    if(!await materialMasksReady('sun'))throw Error('Sun mask unavailable');
    const board=document.createElement('canvas');
    board.id='sun-qa';board.width=art.width;board.height=art.height;
    board.style='position:fixed;inset:0;z-index:99999;background:#123c3d;';
    document.body.append(board);
    const ctx=board.getContext('2d',{willReadFrequently:true});
    const mask=new Image();mask.src="/src/assets/material-masks/sun-sun-approved.png";await mask.decode();
    ctx.drawImage(mask,0,0);const weights=ctx.getImageData(0,0,mask.width,mask.height).data;ctx.clearRect(0,0,mask.width,mask.height);
    const eye=((sun.frames[0].y+80)*mask.width+sun.frames[0].x+91)*4;
    if(weights[eye]!==255||weights[eye+1]!==255||weights[eye+2]===0)throw Error('Sun iris missing from Hair and eyes');
    const missing=[],alpha=[],defaultChanges=[],leaks=[];
    for(const [i,f] of sun.frames.entries()){
      if(materialFrame('sun',art,f,{}))defaultChanges.push(i);
      ctx.drawImage(art,f.x,f.y,f.w,f.h,f.x,f.y,f.w,f.h);
      const src=ctx.getImageData(f.x,f.y,f.w,f.h).data;
      const variants=[...Object.entries(equipment).map(([slot,id])=>({[slot]:id})),equipment];
      const changed=new Uint8Array(f.w*f.h);
      for(const [v,choice] of variants.entries()){
        const result=materialFrame('sun',art,f,choice);
        const pixels=result.getContext('2d').getImageData(0,0,f.w,f.h).data;
        let count=0;
        for(let p=0;p<src.length;p+=4){
          if(src[p+3]!==pixels[p+3])alpha.push(i);
          if(src[p]===pixels[p]&&src[p+1]===pixels[p+1]&&src[p+2]===pixels[p+2])continue;
          const at=((f.y+Math.floor(p/4/f.w))*mask.width+f.x+p/4%f.w)*4;
          const [r,g,b]=weights.subarray(at,at+3);
          const hair=r===255&&g===255;
          const weight=hair?[0,0,0,b]:[r,g,b,0];
          // Overlapping fractional changes may round away in the separate
          // previews. A single-owner pixel must still match its sole preview.
          const owners=weight.filter(Boolean).length;
          if((v<4&&!weight[v])||(v===3&&changed[p/4])||
             (v===4&&(!owners||(owners===1&&!changed[p/4]))))leaks.push(i);
          count++;changed[p/4]=1;
        }
        if(!count)missing.push([i,v]);
        if(v===4){ctx.clearRect(f.x,f.y,f.w,f.h);ctx.drawImage(result,f.x,f.y);}
      }
    }
    return {missing,alpha:alpha.length,defaultChanges,leaks:leaks.length,cache:materialCacheStats()};
  },equipment);
  await page.setViewportSize({width:2048,height:1627});
  await page.locator('#sun-qa').screenshot({path:'test-results/sun-combined.png'});
  expect(report).toMatchObject({missing:[],alpha:0,defaultChanges:[],leaks:0});
  expect(report.cache.bytes).toBeLessThanOrEqual(report.cache.limit);
});

for(const [width,height] of [[390,844],[844,390]])test(`Sun account controls at ${width} × ${height}`,async({page})=>{
  await page.setViewportSize({width,height});
  await signedTestAccount(page,'Sun test');
  await discoverTestForms(page,['sun']);
  await page.evaluate(()=>__app.openProgress('cosmetics'));
  await page.locator('[data-cosmetic-group="materials"]').click();
  await page.locator('[data-material-element]').selectOption('sun');
  await expect(page.locator('[data-material-status]')).toHaveText('Equipped');
  await expect(page.locator('[data-material-region]')).toHaveText(['Heat','Radiance','Brightness','Hair and eyes']);
  await page.locator('[data-material-color="c:sun:heat:white"]').click();
  await expect(page.locator('[data-material-save]')).toBeDisabled();
  await expect(page.locator('[data-material-status]')).toContainText('Preview only');
  await page.evaluate(equipment=>{
    const s=__app.progressionStore();
    for(const id of Object.values(equipment))s.save.earned.unlocks[id]=new Date().toISOString();
    s.rebuild();s.persist();
  },equipment);
  for(const [slot,id] of Object.entries(equipment)){
    await page.locator(`[data-material-region="${slot.split(':')[2]}"]`).click();
    await page.locator(`[data-material-color="${id}"]`).click();
  }
  await page.locator('[data-material-save]').click();
  await expect(page.locator('[data-material-status]')).toHaveText('Equipped');
  expect(await page.evaluate(()=>{const s=__app.progressionStore();s.refreshFromDevice();return s.state.equipped;})).toMatchObject(equipment);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('[data-material-regions]').scrollIntoViewIfNeeded();
  const bounds=await page.locator('[data-material-regions]').boundingBox();
  expect(bounds.width).toBeGreaterThan(bounds.height);
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
  await page.screenshot({path:`test-results/sun-ui-${width}.png`});
  await page.locator('[data-material-motion]').click();
  await page.locator('[data-material-turn]').click();
  await page.locator('[data-material-reset]').click();
  expect(await page.evaluate(()=>Object.keys(__app.progressionStore().state.equipped).some(k=>k.startsWith('c:sun:')))).toBe(false);
});
