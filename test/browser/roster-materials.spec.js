import {test, expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import manifest from '../../src/assets/material-masks/runtime.json' with {type:'json'};

const roster = Object.keys(manifest).filter(e=>manifest[e][0].encoding==='material6');
test('all reviewed materials, native animation frames and equipped portraits',async({page},info)=>{
  test.setTimeout(240000);
  await page.route('**/app-config.json',r=>r.fulfill({json:{}}));
  await page.goto('/');
  await page.waitForFunction(()=>window.__app?.screen==='home');
  expect(roster).toHaveLength(20);
  for(const e of roster){
    const result=await page.evaluate(async({e,entries})=>{
      const {materialMasksReady,materialFrame}=await import('/src/material-cosmetic-renderer.js');
      const {charactersReady,drawCharacter,applyPortraitCosmetics}=await import('/src/characters.js');
      const {makeFighter}=await import('/src/combat.js');
      const {reviewedColors,reviewedRegions}=await import('/src/elemental-colors.js');
      await charactersReady;
      if(!await materialMasksReady(e))throw Error(e+' masks failed');
      const colors=reviewedColors().filter(c=>c.element===e);
      const items=reviewedRegions(e).map(([id,,palette],i)=>{
        const choices=colors.filter(c=>c.region===id);
        const tone=palette==='blue'?'clear':palette==='dark'?'white':palette==='skin'?'umber':['jade','violet','azure','rose'][i];
        return choices.find(c=>c.tone===tone)||choices[0];
      });
      const all=Object.fromEntries(items.map(c=>[c.slot,c.id]));
      const variants=[{},...items.map(c=>({[c.slot]:c.id})),all];
      if(e==='apparition')for(const item of colors.filter(c=>c.fade))variants.push({[item.slot]:item.id});
      function canvas(w,h){
        const c=document.createElement('canvas');c.width=w;c.height=h;
        return c.getContext('2d',{willReadFrequently:true});
      }
      const portrait=canvas(128,128),holder=document.createElement('div');
      const champion=document.createElement('div');champion.className='setup-champion';
      holder.append(champion);champion.append(portrait.canvas);portrait.canvas.dataset.character=e;
      const shots=canvas(variants.length*112,112*5);
      const poseSheet=canvas(10*80,7*80*variants.length);
      for(const c of [shots,poseSheet]){
        c.fillStyle='#0d3035';c.fillRect(0,0,c.canvas.width,c.canvas.height);
      }
      function compare(render){
        const a=render({}),b=render(all);
        return a!==b;
      }
      const portraitChanged=compare(equipment=>{
        applyPortraitCosmetics(holder,equipment);
        return portrait.canvas.toDataURL();
      });
      const actor=makeFighter('qa',e,0,0,0), battle=canvas(176,176);
      const poses=[];
      for(const [fx,fy] of [[0,1],[1,0],[0,-1]]){
        for(const motion of [{},{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:31},{victory:true,victoryTime:1}]){
          Object.assign(actor,{fx,fy,castFx:fx,castFy:fy,vx:0,vy:0,movingTime:0,victory:false},motion);
          poses.push(compare(equipment=>{
            battle.clearRect(0,0,176,176);battle.save();battle.translate(88,128);
            actor.cosmetics=equipment;drawCharacter(battle,actor,1);battle.restore();
            return battle.canvas.toDataURL();
          }));
        }
      }
      let frames=0,leaks=0,alpha=0,defaults=0;
      const changed=items.map(()=>0);
      for(const {atlas,mask} of entries){
        const metadata=(await import('/src/assets/'+atlas+'.json')).default;
        const fs=Object.entries(metadata).filter(([key])=>key.split(':')[0]===e).flatMap(([,v])=>v.frames||[v]);
        const art=new Image(),map=new Image();
        art.src='/src/assets/'+atlas+'.webp';map.src='/src/assets/material-masks/'+mask;
        await Promise.all([art.decode(),map.decode()]);
        const pixels=canvas(map.width,map.height);pixels.drawImage(map,0,0);
        const regions=pixels.getImageData(0,0,map.width,map.height).data;
        // Frame-local landmarks on the original production art. These catch
        // semantic mistakes which a check against the entire mask cannot.
        const points={
          invincible:[[120,69,'skin'],[120,34,'hair'],[38,138,'cloak'],[96,92,'armor']],
          mirror:[[40,28,'spear'],[180,113,'armor'],[114,18,'cloak'],[110,196,null]],
          water:[[102,129,'outfit'],[109,99,'skin'],[74,188,'skin'],[79,156,null]],
          dark:[[59,57,'skin'],[81,60,'skin']],
          air:[[92,88,null],[108,146,'jewels'],[47,79,'jewels'],[95,163,'under']],
          gravity:[[115,55,'darkness'],[33,144,null],[39,133,'crystal']],
          'multi-dimensional':[[80,206,null],[126,44,'armor']],
          light:[[38,20,null],[100,90,'skin']],
          blaze:[[98,15,'hair'],[104,83,'radiance']],
          apparition:[[24,104,null],[111,32,'armor']],
        };
        for(const [x,y,expected] of points[e]||[]){
          const value=regions[((fs[0].y+y)*map.width+fs[0].x+x)*4];
          const region=value?items[value>>6].region:null;
          if(region!==expected)throw Error(e+' incorrect region at '+x+','+y);
        }
        // Check both low horn tips from behind and the side-running
        // spear head, shaft and butt on the alternate animation frame.
        const posesToSample={
          air:[[40,40,91,'jewels'],[40,160,91,'jewels']],
          divine:[[25,169,47,'spear'],[25,161,95,'spear'],[25,156,192,'spear'],[25,89,59,'brightness']],
        };
        for(const [pose,x,y,expected] of posesToSample[e]||[]){
          const f=fs[pose], value=regions[((f.y+y)*map.width+f.x+x)*4];
          if(!value||items[value>>6].region!==expected)throw Error(e+' region mismatch at '+[pose,x,y]);
        }
        if(e==='light'){
          // Native landmarks on the front crest, side hem, turning run,
          // back star and victory pose. Include gold fittings but protect spell, silver and leather.
          for(const [pose,x,y,trim] of [
            [0,94,30,true],[20,137,31,true],[20,106,62,true],
            [24,148,58,true],[40,81,37,true],[60,124,116,true],
            [16,124,38,false],[30,102,80,true],[20,74,78,true],
            [0,52,73,true],[0,122,100,true],[0,99,118,true],[40,95,150,true],[40,86,159,true],[60,128,70,true],
            [0,64,180,false],[0,38,20,false],
          ]){
            const f=fs[pose], value=regions[((f.y+y)*map.width+f.x+x)*4];
            if((value===191)!==trim)throw Error('Light hood mismatch at '+[pose,x,y]);
          }
          for(const [pose,f] of fs.entries()){
            let hood=0,lower=0;
            for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
              const value=regions[((f.y+y)*map.width+f.x+x)*4];
              if(value>>6!==2)continue;
              if(y>f.h*.56)lower++;
              else hood++;
            }
            if(hood<20||lower<20)throw Error('Missing upper or lower trim in pose '+pose);
          }
        }
        for(const f of fs){
          const base=canvas(f.w,f.h);base.drawImage(art,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
          const src=base.getImageData(0,0,f.w,f.h).data;
          for(const [v,eq] of variants.entries()){
            const img=materialFrame(e,art,f,eq);
            if(!v&&img)defaults++;
            const equip=Object.values(eq);
            const fade=equip[0]?.endsWith(':fade');
            const rendered=img||base.canvas;
            if(v){
              const dest=img.getContext('2d').getImageData(0,0,f.w,f.h).data;
              for(let i=0;i<src.length;i+=4){
                if(!fade&&src[i+3]!==dest[i+3])alpha++;
                if(src[i]===dest[i]&&src[i+1]===dest[i+1]&&src[i+2]===dest[i+2]&&src[i+3]===dest[i+3])continue;
                const label=regions[((f.y+Math.floor(i/4/f.w))*map.width+f.x+(i/4)%f.w)*4];
                if(!label||!eq[items[label>>6].slot])leaks++;
                else if(v<=items.length)changed[v-1]++;
              }
            }
            function put(ctx,x,y,size){
              const scale=(size-4)/Math.max(f.w,f.h);
              ctx.save();ctx.translate(x+(size-scale*f.w)/2,y+(size-scale*f.h)/2);ctx.scale(scale,scale);
              if(f.clip){ctx.beginPath();for(const pt of f.clip)ctx.lineTo(...pt);ctx.clip()}
              ctx.drawImage(rendered,0,0);ctx.restore();
            }
            put(poseSheet,(frames%10)*80,(7*v+Math.floor(frames/10))*80,80);
            const row=(entries.length===1?[0,14,25,41,60]:[0,5,10,17,27]).indexOf(frames);
            if(row!==-1)put(shots,v*112,row*112,112);
          }
          frames++;
        }
      }
      return {e,frames,portraitChanged,poses,changed,alpha,leaks,defaults,
        sheets:[shots,poseSheet].map(s=>s.canvas.toDataURL().split(',')[1])};
    },{e,entries:manifest[e]});
    const {sheets,...checks}=result;
    console.log(JSON.stringify(checks));
    for(const [i,b64] of sheets.entries())await writeFile(info.outputPath(e+(i?'-poses':'')+'.png'),Buffer.from(b64,'base64'));
    expect.soft(checks,e).toMatchObject({portraitChanged:true,alpha:0,leaks:0,defaults:0});
    expect.soft(checks.changed.every(Boolean),e).toBe(true);
    expect.soft(checks.poses.every(Boolean),e).toBe(true);
  }
});
