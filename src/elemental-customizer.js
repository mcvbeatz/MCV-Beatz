import { ELEMENTAL_REGIONS, reviewedRegions, reviewedColors, colorSlot } from './elemental-colors.js';
import { materialMasksReady } from './material-cosmetic-renderer.js';
import { drawCharacter, charactersReady } from './characters.js';
import { makeFighter, nameOf } from './combat.js';
import { formDiscovered } from './fusion-discovery.js';
import { cosmeticTone, drawCosmeticAura } from './cosmetic-effects.js';
// One preview uses the exact battle renderer. Unreviewed masks cannot be equipped.
export function mountElementalCustomizer(root,store,onSave,initialElement){
 const elements=Object.keys(ELEMENTAL_REGIONS).filter(e=>formDiscovered(store.state,e));
 let element=elements.includes(initialElement)?initialElement:elements.find(e=>reviewedRegions(e).length)||elements[0],draft={...store.state.equipped},region=null,ready=false,generation=0,running=false,facing=0;
 const catalog=reviewedColors();
 root.innerHTML=`<section class="fire-customizer" aria-label="Elemental colors"><label>Elemental <select data-material-element>${elements.map(e=>`<option value="${e}">${nameOf(e)}</option>`).join('')}</select></label><div class="fire-customizer-grid"><div class="fire-color-controls"><div class="fire-region-tabs" data-material-regions></div><div class="fire-swatches" data-material-swatches></div></div><div class="fire-live-stage"><canvas width="320" height="270" aria-label="Live elemental color preview"></canvas><div class="fire-preview-tools"><button data-material-turn>↻ Turn</button><button data-material-motion aria-pressed="false">Run</button></div><p data-material-status role="status"></p><div class="fire-equip-actions"><button data-material-save>Equip</button><button data-material-reset>Default</button></div></div></div></section>`;
 const select=root.querySelector('select'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('[data-material-status]'),save=root.querySelector('[data-material-save]'),reset=root.querySelector('[data-material-reset]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let actor,last=0;
 function paint(t=0){
  ctx.clearRect(0,0,320,270);if(!actor)return;
  const [fx,fy]=[[0,1],[1,0],[0,-1]][facing];
  Object.assign(actor,{cosmetics:draft,fx,fy,castFx:fx,castFy:fy,movingTime:running?1:0,vx:running?100*fx:0,vy:running?100*fy:0,gaitDistance:running?t/1000*75:0});
  ctx.save();ctx.translate(160,224);ctx.scale(1.9,1.9);const tone=cosmeticTone(draft.aura);if(tone)drawCosmeticAura(ctx,tone,0,-6);drawCharacter(ctx,actor,t/1000);ctx.restore();
 }
 function refresh(){
  const regions=reviewedRegions(element),slot=colorSlot(element,region);
  const options=[{id:'',tone:'original',color:'#c6b487'},...catalog.filter(c=>c.slot===slot)];
  root.querySelector('[data-material-regions]').innerHTML=ELEMENTAL_REGIONS[element].map(([id,label])=>`<button data-material-region="${id}" aria-pressed="${id===region}" ${regions.some(r=>r[0]===id)?'':'disabled'}>${label}${regions.some(r=>r[0]===id)?'':' · Not available yet'}</button>`).join('');
  root.querySelector('[data-material-swatches]').innerHTML=regions.length?options.map(c=>{
   const locked=c.id&&!store.state.unlocks[c.id],selected=(draft[slot]||'')===c.id,equipped=(store.state.equipped[slot]||'')===c.id;
   return `<button class="fire-swatch" data-material-color="${c.id}" style="--swatch:${c.color||'#bbc8d4'}" aria-pressed="${selected}" aria-label="${c.tone} · ${locked?'Locked':equipped?'Equipped':'Unlocked'}"><span class="fire-swatch-paint">${selected?'✓':''}</span><span>${c.tone[0].toUpperCase()+c.tone.slice(1)}</span><small>${locked?'Lv '+c.level:equipped?'Equipped':''}</small></button>`;
  }).join(''):'';
  for(const b of root.querySelectorAll('[data-material-region]'))b.onclick=()=>{region=b.dataset.materialRegion;refresh();};
  for(const b of root.querySelectorAll('[data-material-color]'))b.onclick=()=>{draft[slot]=b.dataset.materialColor;refresh();};
  const slots=regions.map(([id])=>colorSlot(element,id));const locked=slots.some(s=>draft[s]&&!store.state.unlocks[draft[s]]),same=slots.every(s=>(draft[s]||'')===(store.state.equipped[s]||''));
  status.textContent=!regions.length?'Colors for this fighter are not available yet. Original artwork is preserved.':!ready?'Loading preview…':locked?'Preview only · Reach the displayed mastery level to equip.':same?'Equipped':'Previewing';
  save.disabled=!ready||locked||same;reset.disabled=!ready||!regions.length;paint(performance.now());
 }
 async function choose(){
  const token=++generation;element=select.value;region=reviewedRegions(element)[0]?.[0];ready=false;actor=makeFighter('preview',element,0,0,0);refresh();
  const [,masks]=await Promise.all([charactersReady,materialMasksReady(element)]);if(token!==generation||!root.isConnected)return;
  ready=!!masks;refresh();if(reviewedRegions(element).length&&!ready)status.textContent='Preview unavailable. Your saved colors are unchanged; reload to retry.';
 }
 select.value=element;select.onchange=choose;
 root.querySelector('[data-material-turn]').onclick=()=>{facing=(facing+1)%3;paint(performance.now());};
 root.querySelector('[data-material-motion]').onclick=e=>{running=!running;e.currentTarget.setAttribute('aria-pressed',String(running));e.currentTarget.textContent=running?'Stand':'Run';paint(performance.now());};
 save.onclick=()=>{if(store.setElementColors(element,draft)){onSave(element);}else status.textContent='Color locked or save unavailable.';};
 reset.onclick=()=>{if(store.setElementColors(element,{}))onSave(element);else status.textContent='Save unavailable.';};
 function tick(t){if(!root.isConnected)return;if(!document.hidden&&!reduced.matches&&t-last>1000/24){last=t;paint(t);}requestAnimationFrame(tick);}
 choose();requestAnimationFrame(tick);
}
