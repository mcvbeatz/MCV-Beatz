import test from "node:test";
import assert from "node:assert/strict";
import { Combat, makeFighter, inWorld } from "./combat-fixture.js";
import { mantleImpact } from "../src/ice-effects.js";
import {
  packGame,
  unpackGame,
  SnapshotGraph,
} from "../src/multiplayer-protocol.js";
import { PresentationBuffer } from "../src/presentation-buffer.js";

function arena(element = "water", enemy = "light") {
  const g = new Combat({ element, mode: "tdm", random: () => 0 });
  Object.assign(g.player, { x: 300, y: 350, fx: 1, fy: 0 });
  g.fighters = [g.player, makeFighter("opponent", enemy, 1, 500, 350)];
  g.tokens = [];
  return g;
}
const snapshot = (g) =>
  unpackGame(JSON.parse(JSON.stringify(packGame(g, new SnapshotGraph()))));
function tick(g, n = 1) {
  for (let i = 0; i < n; i++) g.update(0.01, { x: 0, y: 0 }, false);
}

test("Reflect sends one beam from Mirror to the caster only on a reflected hit", () => {
  const g = arena("air", "mirror"),
    [a, b] = g.fighters;
  g.damage(a, b, 10, true, false, "air", false);
  assert.equal(
    g.effects.some((e) => e.kind === "reflect-beam"),
    false,
  );
  g.damage(a, b, 10, true, false, "air");
  const beams = g.effects.filter((e) => e.kind === "reflect-beam");
  assert.equal(beams.length, 1);
  const e = beams[0];
  assert.deepEqual([e.x, e.y, e.toX, e.toY], [500, 350, 300, 350]);
  assert.equal(a.hp, 116);
  a.x = 350;
  assert.equal(snapshot(g).effects.find((x) => x.kind === e.kind).toX, 300);
  tick(g, 34);
  assert.ok(!g.effects.includes(e));
});

test("Cooling Touch removes magma before its damage tick and leaves only a temporary visual", () => {
  const g = arena("water", "fire"),
    [a, b] = g.fighters;
  g.area(b, 1, "magma", 66, 15);
  const h = g.hazards[0];
  h.x = 300;
  h.y = 350;
  const exposed = makeFighter("nearby", "light", 0, 340, 350);
  g.fighters.push(exposed);
  tick(g);
  assert.equal(g.hazards.length, 0);
  const cooling = snapshot(g).effects.filter((e) => e.kind === "cooling");
  assert.equal(cooling.length, 1);
  assert.equal(cooling[0].r, h.r);
  assert.equal(cooling[0].x, h.x);
  tick(g, 160);
  assert.equal(exposed.hp, 120);
  assert.equal(a.hp, 120);
  assert.ok(!g.effects.some((e) => e.kind === "cooling"));
});

test("Vog remains an active hazard until expiry then disperses once", () => {
  const g = arena("smoke");
  g.area(g.player, 1, "vog", 140, 0.05);
  tick(g, 4);
  assert.equal(g.hazards.length, 1);
  assert.ok(!g.effects.some((e) => e.kind === "vog-dispersal"));
  tick(g, 2);
  assert.equal(g.hazards.length, 0);
  assert.equal(g.effects.filter((e) => e.kind === "vog-dispersal").length, 1);
  tick(g, 61);
  assert.ok(!g.effects.some((e) => e.kind === "vog-dispersal"));
});

test("Life Spring spreads visually while its full healing radius works immediately", () => {
  const g = arena("sanctuary");
  g.time = 10;
  g.cast(g.player, 1);
  const h = g.hazards.find((h) => h.kind === "spring");
  assert.equal(h.createdAt, 10);
  g.player.x += 80;
  g.player.hp = 90;
  g.updateHazards(0.25);
  assert.equal(g.player.hp, 92);
  assert.equal(snapshot(g).hazards[0].createdAt, 10);
  assert.equal(h.life, Infinity);
});

test("Void Mantle fragments start on the incoming side and require actual damage", () => {
  for (const [dx, dy, x, y] of [
    [1, 0, 0, 1],
    [0, -1, 1, 0],
    [-1, 0, 0, -1],
    [0, 1, -1, 0],
  ]) {
    const hit = mantleImpact(dx, dy);
    assert.ok(Math.abs(hit.x - x) < 1e-6 && Math.abs(hit.y - y) < 1e-6);
  }
  const g = arena("abyssal", "earth"),
    [a, b] = g.fighters;
  b.x = 350;
  g.utility(a);
  b.shield = 1;
  b.shieldHp = 65;
  tick(g);
  assert.equal(b.hp, 120);
  assert.ok(!b.mantleSource);
  b.shield = 0;
  tick(g);
  assert.ok(b.hp < 120);
  assert.equal(b.mantleSource, a);
  const remote = snapshot(g);
  assert.equal(remote.fighters[1].mantleSource, remote.player);
  const buffer = new PresentationBuffer();
  buffer.push(remote, 1000, 2000);
  const scene = buffer.sample(2050);
  assert.equal(scene.fighters[1].mantleSource, scene.player);
  b.x = 500;
  tick(g);
  assert.ok(!b.mantleSource);
});

test("Portals keep fighters hidden until they exit at the destination", () => {
  const g = arena("spirit"),
    [a, b] = g.fighters;
  g.portals.portals = [
    { id: 1, x: 320, y: 350, r: 25, owner: a.id, opensAt: 0 },
    { id: 2, x: 620, y: 350, r: 25, owner: a.id, opensAt: 0 },
  ];
  assert.ok(g.portals.enter(a, { x: 293, y: 350 }));
  assert.equal(g.damage(b, a, 20), 0);
  tick(g, 17);
  assert.equal(inWorld(snapshot(g).player), false);
  tick(g, 2);
  assert.equal(inWorld(a), true);
  assert.equal(a.x, 669);
});

test("A single portal hides the fighter until backing out", () => {
  const g = arena("spirit"),
    a = g.player;
  g.portals.portals = [
    { id: 1, x: 320, y: 350, r: 25, owner: a.id, opensAt: 0 },
  ];
  g.portals.enter(a, { x: 295, y: 350 });
  tick(g, 22);
  assert.ok(a.dimension);
  assert.equal(inWorld(a), false);
  g.portals.tick(a, 0.25, { x: -1, y: 0 });
  assert.ok(a.x < 320 && inWorld(a));
});

test("A Fireball hit shows a synchronized brief flame with no extra damage", () => {
  const g = arena("fire");
  const [a, b] = g.fighters;
  b.x = 400;
  assert.ok(g.cast(a, 1));
  assert.equal(g.projectiles[0].kind, "flame");
  g.updateProjectiles(0.2);
  assert.equal(b.hp, 98);
  assert.equal(b.burn, 0);
  assert.equal(snapshot(g).fighters[1].fireHitUntil, 0.75);
  tick(g, 60);
  assert.ok(b.fireHitUntil > g.time);
  tick(g, 20);
  assert.equal(b.fireHitUntil, undefined);
  assert.equal(b.hp, 98);
});
test("Rock Shield and Shadow Step prevent Fireball's visual on fully blocked hits", () => {
  for (const element of ["earth", "dark"]) {
    const g = arena("fire", element);
    const [a, b] = g.fighters;
    b.x = 400;
    if (element === "earth") {
      b.shield = 1;
      b.shieldHp = 65;
    } else b.dodge = 1;
    g.cast(a, 1);
    g.updateProjectiles(0.2);
    assert.equal(b.hp, 120);
    assert.equal(b.fireHitUntil, undefined);
  }
});
test("Water Burst retains water projectile damage and knockback", () => {
  const g = arena("water");
  const [a, b] = g.fighters;
  b.x = 400;
  assert.ok(g.cast(a, 1));
  assert.equal(g.projectiles[0].kind, "water");
  g.updateProjectiles(0.2);
  assert.equal(b.hp, 97);
  assert.equal(b.knockX, 273);
  assert.equal(b.fireHitUntil, undefined);
});
