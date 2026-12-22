import { FIRE_COLOR_SLOTS, FIRE_COSMETICS, FIRE_REGION_LABELS } from "./fire-cosmetics.js";
import { drawCharacter, charactersReady } from "./characters.js";
import { fireMasksReady } from "./fire-cosmetic-renderer.js";
import { makeFighter } from "./combat.js";
import { cosmeticTone, drawCosmeticAura } from "./cosmetic-effects.js";

export function mountFireCustomizer(root, store, onSave) {
  let draft = { ...store.state.equipped }, ready = false, slot = "outfit", running = false, facing = 0;
  root.innerHTML = `<section class="fire-customizer" aria-label="Fire colors"><h3>Fire colors</h3><div class="fire-customizer-grid"><div class="fire-color-controls"><div class="fire-region-tabs" role="group" aria-label="Color region">${FIRE_COLOR_SLOTS.map(s=>`<button data-fire-region="${s}" aria-pressed="${s===slot}">${FIRE_REGION_LABELS[s]}</button>`).join("")}</div><div class="fire-swatches" role="group" aria-label="Color choices"></div></div><div class="fire-live-stage"><canvas width="320" height="270" aria-label="Animated Fire color preview"></canvas><div class="fire-preview-tools"><button data-fire-turn aria-label="Turn character">↻ Turn</button><button data-fire-motion aria-pressed="false">Run</button></div><p data-fire-status role="status"></p><div class="fire-equip-actions"><button data-fire-save>Equip</button><button data-fire-reset>Default</button></div></div></div></section>`;
  const canvas=root.querySelector("canvas"),ctx=canvas.getContext("2d"),status=root.querySelector("[data-fire-status]"),save=root.querySelector("[data-fire-save]"),swatches=root.querySelector(".fire-swatches");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)"), actor=makeFighter("preview","fire",0,0,0);
  let last=-Infinity,visible=true;
  function paint(time=0) {
    ctx.clearRect(0,0,320,270);if(!ready)return;
    const [fx,fy]=[[0,1],[1,0],[0,-1]][facing],t=time/1000;
    Object.assign(actor,{fx,fy,castFx:fx,castFy:fy,cosmetics:draft,movingTime:running?1:0,vx:running?fx*100:0,vy:running?fy*100:0,gaitDistance:running?t*75:0});
    ctx.save();ctx.translate(160,218);ctx.scale(2.3,2.3);
    const aura=cosmeticTone(draft.aura);if(aura)drawCosmeticAura(ctx,aura,0,-6);
    drawCharacter(ctx,actor,t);ctx.restore();
  }
  function refresh() {
    const options=[{id:"",tone:"original",name:"Original",color:slot==="outfit"?"#ff4825":"#ffe02f"},...FIRE_COSMETICS.filter(c=>!c.hidden&&c.slot===slot)];
    swatches.innerHTML=options.map(c=>{
      const locked=c.id&&!store.state.unlocks[c.id],selected=(draft[slot]||"")===c.id,equipped=(store.state.equipped[slot]||"")===c.id;
      return `<button class="fire-swatch" data-fire-color="${c.id}" style="--swatch:${c.color}" aria-pressed="${selected}" aria-label="${c.tone} · ${locked?`Locked, Fire Level ${c.level}`:equipped?"Equipped":"Unlocked"}"><span class="fire-swatch-paint" aria-hidden="true">${selected?"✓":""}</span><span>${c.tone[0].toUpperCase()+c.tone.slice(1)}</span><small>${locked?`Lv ${c.level}`:equipped?"Equipped":""}</small></button>`;
    }).join("");
    for(const b of swatches.querySelectorAll("button"))b.onclick=()=>{draft[slot]=b.dataset.fireColor;refresh();};
    for(const b of root.querySelectorAll("[data-fire-region]"))b.setAttribute("aria-pressed",String(b.dataset.fireRegion===slot));
    const locked=FIRE_COLOR_SLOTS.map(s=>FIRE_COSMETICS.find(c=>c.id===draft[s])).find(c=>c&&!store.state.unlocks[c.id]);
    const same=FIRE_COLOR_SLOTS.every(s=>(draft[s]||"")===(store.state.equipped[s]||""));
    status.textContent=!ready?"Loading preview…":locked?`Preview only · Fire Level ${locked.level} required`:same?(FIRE_COLOR_SLOTS.some(s=>draft[s])?"Equipped":"Original colors"):"Previewing";
    save.disabled=!ready||!!locked||same;save.textContent=same?"Equipped":"Equip";
    paint(reduced.matches?0:performance.now());
  }
  for(const b of root.querySelectorAll("[data-fire-region]"))b.onclick=()=>{slot=b.dataset.fireRegion;refresh();};
  root.querySelector("[data-fire-turn]").onclick=()=>{facing=(facing+1)%3;paint(reduced.matches?0:performance.now());};
  root.querySelector("[data-fire-motion]").onclick=e=>{running=!running;e.currentTarget.setAttribute("aria-pressed",String(running));e.currentTarget.textContent=running?"Stand":"Run";paint(0);};
  save.onclick=()=>{const colors=Object.fromEntries(FIRE_COLOR_SLOTS.map(s=>[s,draft[s]]));if(store.setFireColors(colors))onSave();else status.textContent="Color locked or save unavailable.";};
  root.querySelector("[data-fire-reset]").onclick=()=>{if(store.setFireColors({}))onSave();else status.textContent="Save unavailable.";};
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});observer.observe(canvas);
  function tick(time){if(!root.isConnected){observer.disconnect();return;}if(ready&&visible&&!document.hidden&&!reduced.matches&&time-last>=1000/24){last=time;paint(time);}requestAnimationFrame(tick);}
  refresh();Promise.all([charactersReady,fireMasksReady]).then(([,masks])=>{ready=!!masks;refresh();if(!masks)status.textContent="Preview unavailable. Your saved colors are unchanged; reload to retry.";});requestAnimationFrame(tick);
}
