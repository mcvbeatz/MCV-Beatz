import { FORMS } from "./progression.js";
import { reviewedRegions, reviewedColors, colorSlot } from "./elemental-colors.js";
import { materialMasksReady } from "./material-cosmetic-renderer.js";
import { FIRE_COLOR_SLOTS, FIRE_COSMETICS, FIRE_REGION_LABELS } from "./fire-cosmetics.js";
import { FIRE_COSMETICS_ENABLED } from "./fire-cosmetic-release.js";
import { fireMasksReady } from "./fire-cosmetic-renderer.js";
import { drawCharacter, charactersReady } from "./characters.js";
import { makeFighter, nameOf } from "./combat.js";
import { formDiscovered } from "./fusion-discovery.js";
import { cosmeticTone, drawCosmeticAura } from "./cosmetic-effects.js";

// One picker, with Fire's existing palette and saved slots kept intact.
export function regionsFor(element) {
  if (element === "fire") {
    if (!FIRE_COSMETICS_ENABLED) return [];
    return FIRE_COLOR_SLOTS.map(slot => ({
      id: slot, slot, label: FIRE_REGION_LABELS[slot],
      original: slot === "outfit" ? "#ff4825" : "#ffe02f",
    }));
  }
  return reviewedRegions(element).map(([id, label]) => ({
    id, label, slot: colorSlot(element, id), original: "#c6b487",
  }));
}

// The account picker can preview locked colors. Lobby taps equip immediately.
export function colorSwatches({ slot, original }, catalog, state, draft) {
  const options = [{id:"", tone:"original", color:original}, ...catalog.filter(c => c.slot === slot && !c.hidden)];
  return options.map(c => {
    const locked = c.id && !state.unlocks[c.id];
    const selected = ((draft ?? state.equipped)[slot] || "") === c.id;
    const equipped = (state.equipped[slot] || "") === c.id;
    const status = locked ? `Locked, Level ${c.level}` : equipped ? "Equipped" : "Unlocked";
    return `<button class="fire-swatch" ${locked && !draft ? "disabled" : ""} data-material-color="${c.id}" style="--swatch:${c.color || "#bbc8d4"}" aria-pressed="${selected}" aria-label="${c.tone} · ${status}"><span class="fire-swatch-paint" aria-hidden="true">${selected ? "✓" : ""}</span><span>${c.tone[0].toUpperCase() + c.tone.slice(1)}</span><small>${locked ? "Lv " + c.level : equipped ? "Equipped" : ""}</small></button>`;
  }).join("");
}

export function mountElementalCustomizer(root, store, onSave, initialElement) {
  const elements = FORMS.filter(e => formDiscovered(store.state, e) &&
    (e === "fire" ? FIRE_COSMETICS_ENABLED : reviewedRegions(e).length));
  const catalog = [...reviewedColors(), ...FIRE_COSMETICS.filter(c => !c.hidden)];
  const draft = { ...store.state.equipped };
  let element, actor, regions, region, ready = false, failed = false;
  let generation = 0, running = false, facing = 0, last = -Infinity, visible = true;

  root.innerHTML = `<section class="fire-customizer" aria-label="Elemental colors">
    <label>Elemental <select data-material-element>${elements.map(e => `<option value="${e}">${nameOf(e)}</option>`).join("")}</select></label>
    <div class="fire-customizer-grid">
      <div class="fire-color-controls">
        <div class="fire-region-tabs" role="group" aria-label="Color region" data-material-regions></div>
        <div class="fire-swatches" role="group" aria-label="Color choices" data-material-swatches></div>
      </div>
      <div class="fire-live-stage">
        <canvas width="320" height="270" aria-label="Live elemental color preview"></canvas>
        <div class="fire-preview-tools"><button data-material-turn aria-label="Turn character">↻ Turn</button><button data-material-motion aria-pressed="false">Run</button></div>
        <p data-material-status role="status"></p>
        <div class="fire-equip-actions"><button data-material-save>Equip</button><button data-material-reset>Default</button></div>
      </div>
    </div>
  </section>`;
  const select = root.querySelector("select");
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const status = root.querySelector("[data-material-status]");
  const save = root.querySelector("[data-material-save]"), reset = root.querySelector("[data-material-reset]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function paint(time) {
    ctx.clearRect(0, 0, 320, 270);
    if (!ready) return;
    const [fx, fy] = [[0, 1], [1, 0], [0, -1]][facing];
    const t = reduced.matches ? 0 : time / 1000;
    Object.assign(actor, {
      cosmetics: draft, fx, fy, castFx: fx, castFy: fy, movingTime: running ? 1 : 0,
      vx: running ? 100 * fx : 0, vy: running ? 100 * fy : 0, gaitDistance: running ? t * 75 : 0,
    });
    const fire = element === "fire", scale = fire ? 2.3 : 1.9;
    ctx.save();
    ctx.translate(160, fire ? 218 : 224);
    ctx.scale(scale, scale);
    const tone = cosmeticTone(draft.aura);
    if (tone) drawCosmeticAura(ctx, tone, 0, -6);
    drawCharacter(ctx, actor, t);
    ctx.restore();
  }

  function refresh() {
    const { slot } = region;
    for (const button of root.querySelectorAll("[data-material-region]"))
      button.setAttribute("aria-pressed", String(button.dataset.materialRegion === region.id));
    root.querySelector("[data-material-swatches]").innerHTML = colorSwatches(region, catalog, store.state, draft);
    for (const b of root.querySelectorAll("[data-material-color]")) {
      b.onclick = () => {
        draft[slot] = b.dataset.materialColor;
        refresh();
        root.querySelector('[data-material-color][aria-pressed="true"]').focus({preventScroll:true});
      };
    }
    const locked = regions.find(r => draft[r.slot] && !store.state.unlocks[draft[r.slot]]);
    const same = regions.every(r => (draft[r.slot] || "") === (store.state.equipped[r.slot] || ""));
    if (failed) status.textContent = "Preview unavailable. Your saved colors are unchanged. Reload to retry.";
    else if (!ready) status.textContent = "Loading preview…";
    else if (locked) {
      const item = catalog.find(c => c.id === draft[locked.slot]);
      status.textContent = `Preview only · ${nameOf(element)} Level ${item.level} required`;
    } else if (same) {
      status.textContent = element === "fire" && !regions.some(r => draft[r.slot]) ? "Original colors" : "Equipped";
    } else status.textContent = "Previewing";
    save.disabled = !ready || !!locked || same;
    reset.disabled = !ready;
    paint(performance.now());
  }

  async function choose() {
    const token = ++generation;
    element = select.value;
    regions = regionsFor(element);
    region = regions[0];
    ready = failed = false;
    actor = makeFighter("preview", element, 0, 0, 0);
    const tabs = root.querySelector("[data-material-regions]");
    tabs.innerHTML = regions.map(r => `<button data-material-region="${r.id}">${r.label}</button>`).join("");
    regions.forEach((r,i) => tabs.children[i].onclick = () => { region = r; refresh(); });
    refresh();
    const [, masks] = await Promise.all([charactersReady, element === "fire" ? fireMasksReady : materialMasksReady(element)]);
    if (token !== generation || !root.isConnected) return;
    ready = !!masks;
    failed = !ready;
    refresh();
  }

  function persist(colors) {
    const saved = element === "fire" ? store.setFireColors(colors) : store.setElementColors(element, colors);
    if (saved) onSave(element);
    else status.textContent = "Color locked or save unavailable.";
  }
  select.value = elements.includes(initialElement) ? initialElement : elements[0];
  select.onchange = choose;
  root.querySelector("[data-material-turn]").onclick = () => { facing = (facing+1)%3; paint(performance.now()); };
  root.querySelector("[data-material-motion]").onclick = e => {
    running = !running;
    e.currentTarget.setAttribute("aria-pressed", String(running));
    e.currentTarget.textContent = running ? "Stand" : "Run";
    paint(0);
  };
  save.onclick = () => persist(Object.fromEntries(regions.map(r => [r.slot, draft[r.slot]])));
  reset.onclick = () => persist({});
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; });
  observer.observe(canvas);
  function tick(t) {
    if (!root.isConnected) { observer.disconnect(); return; }
    if (ready && visible && !document.hidden && !reduced.matches && t-last >= 1000/24) {
      last = t;
      paint(t);
    }
    requestAnimationFrame(tick);
  }
  choose();
  requestAnimationFrame(tick);
}
