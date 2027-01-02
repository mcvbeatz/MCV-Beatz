import test from "node:test";
import assert from "node:assert/strict";
import { Combat, makeFighter, ELEMENTS, FUSED } from "../src/combat.js";
import {
  graphicsSettings,
  AdaptiveDetail,
} from "../src/environment/quality.js";
import {
  accents,
  lightColor,
  paletteChanged,
} from "../src/environment/interactions.js";
import { visibleToViewer, Environment } from "../src/environment/scene.js";
import { skies } from "../src/environment/lighting.js";
import { seeded } from "../src/environment/materials.js";
import { MODES } from "../src/mode-catalog.js";

test("graphics defaults validate stale preferences and adapt only on sustained samples", () => {
  const settings = graphicsSettings({
    preset: "max",
    shake: "true",
    particles: false,
  });
  assert.equal(settings.preset, "auto");
  assert.equal(settings.shake, false);
  assert.equal(settings.particles, false);
  assert.equal(settings.motionTrails, true);
  const q = new AdaptiveDetail();
  let now = 0;
  const frames = (n, dt, p = "auto") => {
    for (let i = 0; i < n; i++) q.sample((now += dt), p);
    return q.level;
  };
  assert.equal(frames(1, 16), 1);
  assert.equal(frames(75, 40), 1);
  assert.equal(frames(1, 2000), 1);
  assert.equal(frames(100, 40), 0);
  assert.equal(frames(600, 16), 0);
  assert.equal(frames(25, 16), 1);
  assert.equal(frames(625, 16), 2);
  assert.equal(frames(1000, 45, "ultra"), 2);
  assert.equal(frames(1000, 16, "performance"), 0);
  assert.equal(frames(1, 16), 1);
});
test("all fighters, all game modes and equipped palettes have environment mappings", () => {
  assert.deepEqual(
    Object.keys(accents).sort(),
    Object.keys({ ...ELEMENTS, ...FUSED }).sort(),
  );
  for (const mode of Object.keys(MODES)) {
    const game = new Combat({ mode, random: () => 0.4 });
    assert.ok(skies[game.map?.kind || "classic"], mode);
  }
  const a = seeded(328),
    b = seeded(328);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
  assert.equal(
    lightColor({
      element: "water",
      cosmetics: { "c:water:skin": "c:water:skin:azure" },
    }),
    "#268be0",
  );
  assert.notEqual(
    lightColor({ element: "fire", cosmetics: { outfit: "fire:outfit:jade" } }),
    accents.fire[0],
  );
});
test("cloaking, transit, Vog and dungeon stages gate all ground effects even mid-fade", () => {
  const g = new Combat({ mode: "duel", element: "light", mapId: "garden" });
  const a = makeFighter("away", "fire", 1, 740, 600);
  assert.equal(visibleToViewer(g, a, 1), true);
  assert.equal(visibleToViewer(g, a, 0.8), false);
  for (const state of [
    { alive: false },
    { ghost: true },
    { dimension: true },
    { transit: {} },
    { zombieSkills: ["invisibility"] },
  ]) {
    assert.equal(visibleToViewer(g, { ...a, ...state }, 1), false);
  }
  g.hazards = [{ x: a.x, y: a.y, kind: "vog", r: 40, life: 1 }];
  assert.equal(visibleToViewer(g, a, 1), false);
  g.hazards = [];
  g.mode = "dungeon";
  g.map.dungeonStage = 1;
  a.dungeonSection = 2;
  assert.equal(visibleToViewer(g, a, 1), false);
});
test("crowded scenes share bounded work and do not change authoritative fighter data", () => {
  const g = new Combat({ mode: "zombies" }),
    a = g.player;
  g.fighters = Array(160).fill(a);
  const settings = graphicsSettings({
    preset: "ultra",
    particles: false,
    dynamicLighting: false,
  });
  const env = Object.create(Environment.prototype);
  env.auto = new AdaptiveDetail();
  env.begin(g, settings, 0);
  const snapshot = JSON.stringify(a, (k, v) => (k === "owner" ? undefined : v));
  let reflected = 0;
  env.reflection = () => reflected++;
  const c = { save() {}, translate() {}, restore() {} };
  for (const f of g.fighters) env.ground(c, g, f, 2, 0);
  assert.equal(reflected, 1);
  assert.equal(env.actors, 2);
  assert.equal(
    JSON.stringify(a, (k, v) => (k === "owner" ? undefined : v)),
    snapshot,
  );
  env.begin(g, settings, 16);
  assert.equal(env.actors, 0);
  assert.equal(env.reflections, 0);
});

test("reflection caches follow individual material changes across network rebuilds", () => {
  const slot = { dyes: [] };
  const actor = { element: "fire", cosmetics: { outfit: "fire:outfit:azure" } };
  assert.ok(paletteChanged(slot, actor));
  assert.equal(
    paletteChanged(slot, { ...actor, cosmetics: { ...actor.cosmetics } }),
    false,
  );
  actor.cosmetics.skin = "fire:skin:jade";
  assert.ok(paletteChanged(slot, actor));
  delete actor.cosmetics.outfit;
  assert.ok(paletteChanged(slot, actor));
});
