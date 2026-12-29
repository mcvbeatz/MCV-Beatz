import test from "node:test";
import assert from "node:assert/strict";
import { advanceSimulation } from "../src/simulation-clock.js";
import { createTurnpikeMap } from "../src/event-maps.js";
import { createBattleMap } from "../src/battle-maps.js";
import { Combat } from "../src/combat.js";
import { SnapshotEncoder, SnapshotDecoder } from "../src/snapshot-delta.js";
import {
  packGame,
  unpackGame,
  SnapshotGraph,
} from "../src/multiplayer-protocol.js";
import { beginZombiesFrame } from "../src/zombies.js";

test("10 FPS advances twelve seconds in small steps, with bounded suspension recovery and immediate stop on finish", () => {
  for (const limit of [0.04, 0.05]) {
    let clock = 0,
      count = 0;
    const advance = (dt) => {
      assert.ok(dt <= limit);
      clock += dt;
      count++;
    };
    for (let frame = 0; frame < 120; frame++)
      advanceSimulation(0.1, limit, advance);
    assert.ok(Math.abs(clock - 12) < 1e-9);
    count = 0;
    advanceSimulation(40, limit, advance);
    assert.equal(count, 4);
    advanceSimulation(0.12, limit, () => {
      count++;
      return false;
    });
    assert.equal(count, 5);
  }
});

test("Turnpike index matches exhaustive projection including walls, joints and distant points", () => {
  const map = createTurnpikeMap();
  const points = map.track.flatMap((s, i) => [
    s,
    { x: s.x + Math.cos(i) * 75, y: s.y + Math.sin(i) * 75 },
    { x: ((i * 1331) % 3000) - 200, y: ((i * 591) % 2300) - 200 },
  ]);
  for (const p of points) {
    let best = null;
    for (const s of map.track) {
      const dx = s.next.x - s.x,
        dy = s.next.y - s.y;
      const t = Math.max(
        0,
        Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / (s.size * s.size)),
      );
      const x = s.x + dx * t,
        y = s.y + dy * t,
        gap = Math.hypot(p.x - x, p.y - y);
      if (!best || gap < best.gap)
        best = { x, y, gap, progress: s.at + t * s.size };
    }
    assert.deepEqual(map.projectTrack(p), best);
  }
});

test("room and stage changes invalidate floor access and do not leak line-test scratch", () => {
  const map = createBattleMap("waves");
  const a = { x: 700, y: 500 },
    b = { x: 1400, y: 500 };
  map.activeRoom = 0;
  assert.equal(map.lineClear(a, b), false);
  map.activeRoom = null;
  map.travelRooms = [0, 1];
  assert.ok(map.lineClear(a, b));
  map.travelRooms[0] = 1;
  map.travelRooms[1] = 2;
  assert.equal(map.lineClear(a, b), false);
  const d = createBattleMap("dungeon");
  const point = { x: 2300, y: 800 };
  for (const stage of [0, 1, 2, 0]) {
    d.dungeonStage = stage;
    assert.equal(d.lineClear(point, point), stage >= 1);
  }
});

test("100-enemy batches keep spawn pressure, clear defeated actors and do not transmit AI scheduling", () => {
  const g = new Combat({ mode: "zombies", players: 8 });
  g.zombies.rate = 100;
  beginZombiesFrame(g, 5);
  const enemies = g.fighters.filter((a) => a.zombieEnemy);
  assert.equal(enemies.length, 100);
  enemies[0].alive = false;
  beginZombiesFrame(g, 5);
  assert.equal(g.zombieTeams[1].length, 199);
  assert.ok(!g.fighters.includes(enemies[0]));
  const packet = packGame(g, new SnapshotGraph());
  assert.doesNotMatch(
    JSON.stringify(packet),
    /zombieCrowd|crowdIndex|zombieNextStep/,
  );
  const decoded = unpackGame(JSON.parse(JSON.stringify(packet)));
  assert.deepEqual(
    decoded.fighters.map((a) => [a.id, a.x, a.y, a.hp]),
    g.fighters.map((a) => [a.id, a.x, a.y, a.hp]),
  );
});

test("lazy resync is a frozen wire snapshot even when live room metadata changes", () => {
  const g = new Combat({ mode: "zombies", players: 8 }),
    graph = new SnapshotGraph();
  const encoder = new SnapshotEncoder(),
    decoder = new SnapshotDecoder();
  const meta = { settings: { value: 0 } };
  g.optional = { v: undefined, invalid: Infinity, arr: [undefined, NaN, null] };
  const encode = () => encoder.encode({ game: packGame(g, graph), meta });
  decoder.receive(JSON.parse(encode().delta));
  g.player.x += 1;
  meta.settings.value++;
  const expected = JSON.parse(
    JSON.stringify({ game: packGame(g, graph), meta }),
  );
  const next = encode();
  assert.equal(next.materialized, false);
  meta.settings.value++;
  g.player.x += 500;
  assert.deepEqual(decoder.receive(JSON.parse(next.delta)), expected);
  assert.deepEqual(JSON.parse(next.full).state, expected);
  assert.ok(next.materialized);
});
