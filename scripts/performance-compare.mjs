import assert from "node:assert/strict";
import { createBattleMap as newMap } from "../src/battle-maps.js";
import { Combat as New } from "../src/combat.js";
import { spawnZombie as spawnNew } from "../src/zombies.js";
import { MODES } from "../src/mode-catalog.js";
import { lobbySizes } from "../src/multiplayer-protocol.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Pass the root of a trusted baseline checkout, not the current working tree.
if (!process.argv[2]) throw Error("Supply a baseline checkout path");
const reference = (name) =>
  import(pathToFileURL(resolve(process.argv[2], "src", name + ".js")));
const { createBattleMap: oldMap } = await reference("battle-maps");
const { Combat: Old } = await reference("combat");
const { spawnZombie: spawnOld } = await reference("zombies");
assert.notEqual(Old, New, "Baseline must be a separate checkout");
function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const r = rng(16);
for (const id of [
  "dungeon",
  "garden",
  "waves",
  "tower",
  "skykeep",
  "temple",
  "volcano",
]) {
  const a = oldMap(id),
    b = newMap(id);
  for (let i = 0; i < 10000; i++) {
    if (id === "dungeon")
      a.dungeonStage = b.dungeonStage = Math.floor(i / 1000) % 3;
    if (id === "waves") a.activeRoom = b.activeRoom = i % 3;
    const p = () => ({ x: r() * a.width, y: r() * a.height });
    const rad = i % 36,
      from = a.nearest(p(), rad),
      to = a.nearest(p(), rad);
    assert.equal(b.lineClear(from, to, rad), a.lineClear(from, to, rad), id);
  }
}
console.log("70000 geometry cases matched");
function record(game, spawn, mode) {
  const random = rng(83912);
  Math.random = random;
  let players = lobbySizes(mode).at(-1);
  const g = new game({
    mode,
    players,
    size: mode === "gauntlet-team" ? players : players / 2,
    random,
  });
  if (mode === "zombies") {
    g.zombies.rate = 100;
    for (let i = 0; i < 160; i++) spawn(g);
  }
  g.humanInputs = new Map();
  const results = [];
  for (let i = 0; i < 300 && !g.finished; i++) {
    g.update(1 / 30);
    results.push(
      JSON.stringify([
        g.time,
        g.winner,
        g.scores,
        g.fighters.map((a) => [
          a.id,
          a.x,
          a.y,
          a.hp,
          a.alive,
          a.element,
          a.kills,
          a.lock,
        ]),
        g.projectiles.map((p) => [p.x, p.y]),
      ]),
    );
  }
  return results;
}
for (const mode of Object.keys(MODES)) {
  const old = record(Old, spawnOld, mode),
    now = record(New, spawnNew, mode);
  assert.equal(now.length, old.length, mode);
  for (let i = 0; i < old.length; i++)
    assert.ok(old[i] === now[i], mode + " tick " + i);
  console.log(mode, old.length, "ticks matched");
}
// Alternate on identical simulation objects to distinguish snapshot CPU from
// WebSocket compression, socket scheduling, background processes and input timing.
const baseline = {
  ...(await reference("multiplayer-protocol")),
  ...(await reference("snapshot-delta")),
};
const current = {
  ...(await import("../src/multiplayer-protocol.js")),
  ...(await import("../src/snapshot-delta.js")),
};
for (const [mode, players] of [
  ["ffa", 2],
  ["tdm", 8],
  ["war", 10],
  ["zombies", 8],
]) {
  const random = rng(7391);
  Math.random = random;
  function round() {
    const game = new New({ mode, players, size: players / 2, random });
    game.humanInputs = new Map();
    if (mode === "zombies") for (let i = 0; i < 160; i++) spawnNew(game);
    return game;
  }
  let g = round(), restarts = 0;
  const paths = [baseline, current].map(
    ({ SnapshotGraph, SnapshotEncoder, packGame }) => {
      const graph = new SnapshotGraph(),
        encoder = new SnapshotEncoder();
      return {
        run: () => encoder.encode({ game: packGame(g, graph) }).delta,
        cpu: 0,
        bytes: 0,
      };
    },
  );
  const count = 120;
  for (let frame = 0; frame < count + 30; frame++) {
    if (g.finished) {
      g = round();
      restarts++;
    }
    for (let k = 0; k < 3; k++) g.update(1 / 30);
    for (const path of paths) {
      const start = process.cpuUsage();
      const wire = path.run();
      const cpu = process.cpuUsage(start);
      if (frame >= 30) {
        path.cpu += (cpu.user + cpu.system) / 1000;
        path.bytes += Buffer.byteLength(wire);
      }
    }
    paths.reverse();
  }
  console.log(
    JSON.stringify({
      mode,
      players,
      restarts,
      mean: paths.map((p) => ({
        snapshotCpuMs: p.cpu / count,
        bytes: p.bytes / count,
      })),
    }),
  );
}
