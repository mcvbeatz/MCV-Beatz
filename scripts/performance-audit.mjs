// Run with node --expose-gc scripts/performance-audit.mjs [seconds per mode] [optional mode].
import { Combat } from "../src/combat.js";
import { MODES } from "../src/mode-catalog.js";
import {
  lobbySizes,
  SnapshotGraph,
  packGame,
  unpackGame,
} from "../src/multiplayer-protocol.js";
import { SnapshotEncoder, SnapshotDecoder } from "../src/snapshot-delta.js";
import { spawnZombie } from "../src/zombies.js";

const seconds = Number(process.argv[2] || 15);
const only = process.argv[3];
const dt = 1 / 30;
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const round = (n) => +n.toFixed(3);
function stats(xs) {
  const sorted = xs.slice().sort((a, b) => a - b);
  return [mean(xs), sorted[Math.ceil(xs.length * 0.95) - 1], sorted.at(-1)].map(
    round,
  );
}
const memory = () => {
  global.gc?.();
  return round(process.memoryUsage().heapUsed / 1048576);
};
for (const mode of Object.keys(MODES)) {
  if (only && only !== mode) continue;
  let seed = 83912;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  Math.random = random;
  const players = lobbySizes(mode).at(-1);
  const create = () => {
    const g = new Combat({
      mode,
      players,
      size: mode === "gauntlet-team" ? players : players / 2,
      random,
    });
    // AI driver for the local seat. No damage, timers or outcomes are mocked.
    g.humanInputs = new Map();
    return g;
  };
  let g = create(),
    resets = 0,
    peak = 0,
    elapsed = 0;
  const ticks = [],
    heap = [memory()];
  const duration = seconds >= 600 && mode === "zombies" ? 900 : seconds;
  for (
    let i = 0;
    i < (seconds >= 600 ? duration * 45 : duration * 30) &&
    (seconds < 600 || elapsed < duration);
    i++
  ) {
    if (g.finished) {
      g = create();
      resets++;
    }
    if (g.dungeon?.reward || g.intermission) {
      const choice = g.rewardChoices()?.[0];
      if (choice) g.chooseReward(choice.id);
    }
    const before = g.time,
      t = performance.now();
    // A human must steer through the corridor between waves.
    const travel = g.waveTravel && seconds >= 600;
    const input = travel
      ? { x: g.waveRally.x - g.player.x, y: 500 - g.player.y }
      : undefined;
    g.update(dt, input);
    ticks.push(performance.now() - t);
    elapsed += g.time - before;
    peak = Math.max(peak, g.fighters.length);
    if ((i + 1) % 4500 === 0) heap.push(memory());
  }
  heap.push(memory());
  g = null;
  const released = memory();
  console.log(
    JSON.stringify({
      mode,
      first: stats(ticks.slice(0, 1800)),
      last: stats(ticks.slice(-1800)),
      released,
      seconds: duration,
      clock: round(elapsed),
      resets,
      peak,
      tickMs: stats(ticks),
      heapMiB: heap,
    }),
  );
}
if ((!only && seconds < 600) || only === "crowd") {
  for (const count of [114, 160, 320]) {
    let seed = 4381;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    Math.random = random;
    const times = Array.from({ length: 6 }, () => []);
    for (let j = 0; j < seconds / 3; j++) {
      const g = new Combat({ mode: "zombies", players: 8, random });
      g.zombies.rate = 100;
      for (let i = 0; i < count; i++) spawnZombie(g);
      const graph = new SnapshotGraph(),
        encoder = new SnapshotEncoder(),
        decoder = new SnapshotDecoder();
      let view;
      for (let i = 0; i < 90; i++) {
        const t = performance.now();
        g.update(dt);
        const pack = performance.now();
        times[0].push(pack - t);
        if (i % 3) continue;
        const state = { game: packGame(g, graph) };
        const encode = performance.now();
        const delta = encoder.encode(state).delta;
        const receive = performance.now();
        const decoded = decoder.receive(JSON.parse(delta));
        const unpack = performance.now();
        view = unpackGame(decoded.game, view);
        const end = performance.now();
        if (i === 0) continue;
        [
          encode - pack,
          receive - encode,
          unpack - receive,
          end - unpack,
          Buffer.byteLength(delta),
        ].forEach((v, k) => times[k + 1].push(v));
      }
    }
    console.log(
      JSON.stringify({
        count,
        ticks: times[0].length,
        stats: times.map(stats),
      }),
    );
  }
}
