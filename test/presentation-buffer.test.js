import test from "node:test";
import assert from "node:assert/strict";
import { PresentationBuffer } from "../src/presentation-buffer.js";
import {
  packGame,
  unpackGame,
  SnapshotGraph,
} from "../src/multiplayer-protocol.js";
import { SnapshotEncoder, SnapshotDecoder } from "../src/snapshot-delta.js";
import { Combat } from "../src/combat.js";
import { ClientNetworkDiagnostics } from "../src/network-diagnostics.js";
import { control } from "../src/multiplayer-controls.js";

function fixture() {
  const buffer = new PresentationBuffer();
  const game = { effects: [], projectiles: [], waves: [] };
  function push(i, fields = {}, at = i * 100) {
    game.time = i / 10;
    game.player = { id: "p", x: 0, y: 10, alive: true };
    game.fighters = [
      game.player,
      {
        id: "r",
        x: i * 10,
        y: 20,
        alive: true,
        element: "fire",
        movingTime: i / 10,
        gaitDistance: (70 + i * 10) % 75,
        ...fields,
      },
    ];
    buffer.push(game, 900000 + i * 100, at);
  }
  return { game, push, buffer };
}
test("server-time history smooths jitter and wraps gait while predicted movement bypasses the queue", () => {
  const { buffer, push, game } = fixture();
  push(0);
  push(1);
  game.localPrediction = { presentation: () => ({ x: 88, y: 99 }) };
  const view = buffer.sample(150);
  assert.equal(view.player.x, 88);
  assert.equal(view.fighters[1].x, 5);
  assert.equal(view.fighters[1].gaitDistance, 0);
  assert.equal(game.fighters[1].x, 10);
  assert.equal(game.player.x, 0);
  let last = 5;
  for (let i = 2; i < 300; i++) {
    const at = i * 100 + (i % 2 ? 20 : -20);
    push(i, {}, at);
    const x = buffer.sample(at).fighters[1].x;
    assert.ok(x >= last && x <= 10 * i);
    last = x;
  }
  assert.equal(buffer.frames.length, 4);
  assert.equal(buffer.sample(31000).fighters[1].x, 2990);
});
test("late bursts cannot blend across walls, teleport, respawn, transit, dimensions, death or transformation", () => {
  for (const change of [
    { teleportArrival: 0.1 },
    { spawnFlash: 1 },
    { portal: 4 },
    { ghost: true },
    { transit: {} },
    { dimension: {} },
    { alive: false },
    { element: "earth" },
    { x: 300 },
    { respawnAt: 12 },
  ]) {
    const { buffer, push } = fixture();
    push(0);
    push(1);
    push(2, change, 101);
    assert.equal(buffer.sample(110).fighters[1].x, change.x ?? 20);
  }
  const { game, push, buffer } = fixture();
  game.map = { lineClear: () => false };
  push(0);
  push(1);
  assert.equal(buffer.sample(135).fighters[1].x, 10);
  push(2, {}, 800);
  assert.equal(buffer.frames.length, 1);
  assert.equal(buffer.sample(820).fighters[1].x, 20);
});
test("wire graph interpolation handles a removed projectile before a survivor, waves and effects without phantom hits", () => {
  const game = new Combat({ element: "water" });
  const graph = new SnapshotGraph(),
    encoder = new SnapshotEncoder(),
    decoder = new SnapshotDecoder(),
    buffer = new PresentationBuffer();
  let client;
  function snapshot(at) {
    const packet = encoder.encode({ game: packGame(game, graph) });
    client = unpackGame(decoder.receive(JSON.parse(packet.delta)).game, client);
    buffer.push(client, at, at);
  }
  game.projectile(game.player, 1);
  game.projectile(game.player, 1);
  const survivor = game.projectiles[1];
  game.waves = [{ kind: "sonic", radius: 5, originX: 1, originY: 2 }];
  game.effects = [{ kind: "ring", x: 10, y: 10, max: 1, life: 1 }];
  snapshot(0);
  game.projectiles.shift();
  survivor.dx = 350;
  survivor.x += 35;
  survivor.life -= 0.1;
  game.waves[0].radius += 38;
  game.effects[0].life -= 0.1;
  snapshot(100);
  const scene = buffer.sample(150);
  assert.equal(scene.projectiles.length, 1);
  assert.equal(scene.projectiles[0].x, survivor.x - 17.5);
  assert.equal(scene.waves[0].radius, 24);
  assert.equal(scene.effects[0].life, 0.95);
  assert.equal(client.projectiles[0].x, survivor.x);
  assert.equal(client.projectiles[0].hit.size, 0);
  survivor.x += 160;
  snapshot(200);
  assert.equal(buffer.sample(210).projectiles[0].x, survivor.x);
  game.projectiles.length = 0;
  snapshot(300);
  assert.equal(buffer.sample(301).projectiles.length, 0);
});
test("network diagnostics record fallback seconds, bounded frame tails and jitter without raw position history", () => {
  const d = new ClientNetworkDiagnostics();
  for (let i = 0; i < 300; i++) d.frame(0.016, 1, "shock");
  d.frame(1.5, 8);
  d.count("predictionCorrections");
  const r = d.report();
  assert.equal(r.timings.frameMs.p99, 16);
  assert.equal(r.timings.frameMs.max, 1500);
  assert.ok(Math.abs(r.fallbackSeconds.shock - 4.8) < 1e-6);
  assert.equal(d.values.frameMs.values.length, 256);
  assert.ok(r.correctionsPerSecond > 0);
  assert.equal(r.inputAt, undefined);
});
test("authoritative Sabotage consumes one valid utility command and never arms a second failure", () => {
  const g = new Combat({ element: "air" }),
    a = g.player;
  a.sabotaged = true;
  control(g, a, { kind: "key", args: ["l", true] });
  assert.equal(a.boost, 0);
  assert.equal(a.utilityCd, 7);
  assert.equal(a.sabotaged, false);
  control(g, a, { kind: "key", args: ["k", true] });
  assert.equal(a.charging, true);
});
test("air and lightning use their full original boost window and only Tailwind affects allies", () => {
  for (const element of ["air", "lightning"]) {
    const g = new Combat({ mode: "tdm", size: 2, element }),
      a = g.player;
    assert.ok(g.utility(a));
    for (const x of g.fighters)
      assert.equal(
        x.boost,
        x === a || (element === "lightning" && x.team === a.team) ? 2 : 0,
      );
  }
});
