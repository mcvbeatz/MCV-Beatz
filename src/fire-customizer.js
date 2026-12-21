import { FIRE_SLOTS, FIRE_COSMETICS } from "./fire-cosmetics.js";
import { drawCharacter, drawCharacterStrike, charactersReady } from "./characters.js";
import { fireMasksReady } from "./fire-cosmetic-renderer.js";
import { makeFighter } from "./combat.js";
import { cosmeticTone, drawCosmeticAura } from "./cosmetic-effects.js";

export function mountFireCustomizer(root, store, onSave) {
  let draft = { ...store.state.equipped }, ready = false;
  const labels = { outfit:"Outfit · flame body", skin:"Skin · face", hair:"Hair · flame crest", weapon:"Weapon · embedded magic" };
  root.innerHTML = `<section class="fire-customizer" aria-label="Fire live customization"><h3>Fire · Live customization</h3><p>Preview all four colors together. Original outlines, highlights and animation poses are retained. Other fighters keep their original artwork.</p><div class="fire-customizer-grid"><div class="fire-live-stage"><canvas width="320" height="300" aria-label="Animated Fire cosmetic preview"></canvas><label>Animation<select data-fire-animation><option value="stand">Stand</option><option value="run">Run</option><option value="strike">Strike</option><option value="cast">Cast · weapon preview</option><option value="victory">Victory</option></select></label><label>Facing<select data-fire-facing><option value="front">Front</option><option value="side">Side</option><option value="back">Back</option></select></label></div><div class="fire-color-controls">${FIRE_SLOTS.map(slot => `<label>${labels[slot]}<select data-fire-color="${slot}" aria-label="${labels[slot]}"><option value="">Default · original</option>${FIRE_COSMETICS.filter(c=>c.slot===slot).map(c=>`<option value="${c.id}">${c.name.replace(/^Fire /,"")} · ${store.state.equipped[slot]===c.id ? "Equipped" : store.state.unlocks[c.id] ? "Unlocked" : `Locked (Level ${c.level})`}</option>`).join("")}</select></label>`).join("")}<p data-fire-status role="status"></p><button data-fire-save>Equip preview</button><button data-fire-reset>Reset Fire colors to default</button></div></div></section>`;
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d"), status = root.querySelector("[data-fire-status]"), save = root.querySelector("[data-fire-save]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let animation="stand", direction="front", last=-Infinity;
  const previewFighter = makeFighter("preview", "fire", 0, 0, 0);
  function paint(time=0) {
    ctx.clearRect(0,0,320,300);
    if (!ready) return;
    const a=previewFighter;
    Object.assign(a,{movingTime:0,vx:0,vy:0,gaitDistance:0,swing:0,castTime:0,victory:false});
    const [fx,fy]=direction==="front" ? [0,1] : direction==="side" ? [1,0] : [0,-1];
    Object.assign(a,{fx,fy,castFx:fx,castFy:fy,cosmetics:draft});
    const t=time/1000, cycle=(t%1.2)/1.2;
    if(animation==="run") Object.assign(a,{movingTime:1,vx:fx*100,vy:fy*100,gaitDistance:t*75});
    if(animation==="strike") a.swing=.22*(1-cycle);
    if(animation==="cast") a.castTime=.32*(1-cycle);
    if(animation==="victory") a.victory=true;
    ctx.save();ctx.translate(160,235);ctx.scale(2.3,2.3);
    const aura=cosmeticTone(draft.aura); if(aura) drawCosmeticAura(ctx,aura,0,-6);
    drawCharacter(ctx,a,t);
    if(animation==="strike") drawCharacterStrike(ctx,a);
    ctx.restore();
  }
  function refresh() {
    const locked=FIRE_SLOTS.map(slot=>FIRE_COSMETICS.find(c=>c.id===draft[slot])).filter(c=>c&&!store.state.unlocks[c.id]);
    const same=FIRE_SLOTS.every(slot=>(draft[slot]||"")===(store.state.equipped[slot]||""));
    status.textContent=locked.length ? `Previewing locked colors: ${locked.map(c=>c.source).filter((v,i,a)=>a.indexOf(v)===i).join("; ")}.` : same ? (FIRE_SLOTS.some(s=>draft[s]) ? "Equipped appearance." : "Default appearance.") : "Previewing · ready to equip.";
    save.disabled=!!locked.length||same;
    paint(reduced.matches?0:performance.now());
  }
  for(const select of root.querySelectorAll("[data-fire-color]")) {
    select.value=draft[select.dataset.fireColor]||"";
    select.onchange=()=>{
      draft[select.dataset.fireColor]=select.value;
      if(select.dataset.fireColor === "weapon") {
        animation="cast"; root.querySelector("[data-fire-animation]").value=animation;
      }
      refresh();
    };
  }
  root.querySelector("[data-fire-animation]").onchange=e=>{animation=e.target.value;refresh();};
  root.querySelector("[data-fire-facing]").onchange=e=>{direction=e.target.value;refresh();};
  save.onclick=()=>{if(store.setFireColors(draft)) onSave(); else {status.textContent="These colors are still locked or this save is read-only.";}};
  root.querySelector("[data-fire-reset]").onclick=()=>{if(store.setFireColors({})) onSave(); else status.textContent="This save is read-only.";};
  // Stops as soon as the section is removed. Skip off-screen/hidden previews;
  // no per-frame layout queries. IntersectionObserver tracks visibility.
  let visible=true;
  const observer = new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});observer.observe(canvas);
  function tick(time) {
    if (!root.isConnected) { observer.disconnect(); return; }
    if (ready && visible && !document.hidden && !reduced.matches && time-last>=1000/24) {last=time;paint(time);}
    requestAnimationFrame(tick);
  }
  refresh();
  Promise.all([charactersReady,fireMasksReady]).then(([,masks])=>{ready=true;refresh();if(!masks)status.textContent="Color masks could not load. Showing original artwork; reload to retry.";});
  requestAnimationFrame(tick);
}
