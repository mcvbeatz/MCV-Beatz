// Replay the same 30 Hz server trace through two render paths. No real sleeps,
// Canvas, or player accounts. Count held frames only during known motion.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { PresentationBuffer } from "../../src/presentation-buffer.js";
import { MODES, MULTIPLAYER_MODES } from "../../src/mode-catalog.js";
import { lobbySizes } from "../../src/multiplayer-protocol.js";
import { Combat } from "../../src/combat.js";
import { spawnZombie } from "../../src/zombies.js";
import {
  packGame,
  SnapshotGraph,
  unpackGame,
} from "../../src/multiplayer-protocol.js";
import { SnapshotEncoder, SnapshotDecoder } from "../../src/snapshot-delta.js";

if (!process.argv[2]) throw Error("Supply the trusted baseline checkout path");
const baseline = (module) =>
  import(pathToFileURL(resolve(process.argv[2], "src", module + ".js")));
const old = await baseline("network-presentation");
const oldTransport = await baseline("multiplayer-protocol");
const oldDelta = await baseline("snapshot-delta");
// The trace comes from one checkout. Recognize its PortalSystem in the other
// checkout so both serializers tag the same objects as portals.
const oldPortal = (await baseline("portals")).PortalSystem;
const { PortalSystem } = await import("../../src/portals.js");
Object.defineProperty(oldPortal, Symbol.hasInstance, {
  value: (value) =>
    value instanceof PortalSystem || oldPortal.prototype.isPrototypeOf(value),
});
const cpu = () => {
  const { user, system } = process.threadCpuUsage?.() ?? process.cpuUsage();
  return user + system;
};
for (const hz of [10, 15, 20, 30]) {
  for (const jitter of [false, true]) {
    const paths = [false, true].map((current) => ({
      current,
      game: { fighters: [], projectiles: [], effects: [], waves: [] },
      buffer: new PresentationBuffer(),
      prev: null,
      held: 0,
      max: 0,
      shotHeld: 0,
    }));
    let n = 0,
      arrive = 0,
      stamp = 0,
      count = 0;
    function schedule() {
      stamp = (Math.ceil((n * 30) / hz) * 1000) / 30;
      arrive = Math.max(
        arrive,
        stamp +
          40 +
          (jitter ? 26 * Math.sin(n * 1.62) + (n % 27 === 6 ? 125 : 0) : 0),
      );
    }
    schedule();
    for (let i = 0; i < 1800; i++) {
      const t = (i * 1000) / 60;
      while (arrive <= t) {
        for (const p of paths) {
          const g = p.game;
          if (!p.current)
            g.presentationFrom = old.samplePresentation(g, arrive);
          g.presentationAt = arrive;
          g.time = stamp / 1000;
          g.fighters = [
            {
              id: "remote",
              alive: true,
              x: stamp * 0.15,
              y: 0,
              gaitDistance: stamp * 0.15,
            },
          ];
          g.projectiles = [
            {
              owner: { id: 1 },
              kind: "bolt",
              wireIndex: 2,
              x: stamp * 0.3,
              y: 0,
              dx: 300,
              dy: 0,
              life: 50 - g.time,
              trail: 10,
            },
          ];
          if (p.current) p.buffer.push(g, stamp, arrive);
        }
        n++;
        schedule();
      }
      if (i >= 60) count++;
      for (const p of paths) {
        if (!p.game.fighters.length) continue;
        const scene = p.current ? p.buffer.sample(t) : p.game;
        const x = p.current
          ? scene.fighters[0].x
          : old.samplePresentation(p.game, t).get("remote").x;
        const shot = scene.projectiles[0].x;
        if (i >= 60) {
          if (x === p.prev) p.held++;
          if (shot === p.shot) p.shotHeld++;
          p.max = Math.max(p.max, x - p.prev);
        }
        p.prev = x;
        p.shot = shot;
      }
    }
    console.log(
      JSON.stringify({
        hz,
        jitter,
        count,
        result: paths.map(({ current, held, shotHeld, max }) => ({
          current,
          held,
          shotHeld,
          max,
        })),
      }),
    );
  }
}
const scenes = Object.keys(MODES).map((mode) => [
  mode,
  mode === "ffa" ? 2 : lobbySizes(mode).at(-1),
  0,
]);
scenes.push(["zombies", 8, 160]);
for (const [mode, capacity, count] of scenes) {
  let seed = 7391;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const game = new Combat({
    mode,
    players: capacity,
    size: mode === "gauntlet-team" ? capacity : capacity / 2,
  });
  for (let i = 0; i < count; i++) spawnZombie(game);
  game.humanInputs = new Map();
  const work = { simulation: 0, ai: 0, move: 0, updateProjectiles: 0 };
  for (const field of ["ai", "move", "updateProjectiles"]) {
    const method = game[field];
    game[field] = function (...args) {
      const start = cpu();
      const result = method.apply(this, args);
      work[field] += cpu() - start;
      return result;
    };
  }
  const paths = [false, true].map((current) => ({
    current,
    graph: current ? new SnapshotGraph() : new oldTransport.SnapshotGraph(),
    encoder: current ? new SnapshotEncoder() : new oldDelta.SnapshotEncoder(),
    decoder: current ? new SnapshotDecoder() : new oldDelta.SnapshotDecoder(),
    buffer: new PresentationBuffer(),
    encode: 0,
    receive: 0,
    present: 0,
    bytes: 0,
  }));
  for (let i = 0; i < 60; i++) {
    const t = cpu();
    for (let k = 0; k < 3; k++) game.update(1 / 30);
    work.simulation += cpu() - t;
    if (!MULTIPLAYER_MODES.includes(mode)) continue;
    let reference;
    for (const p of paths) {
      const transport = p.current ? { packGame, unpackGame } : oldTransport;
      const start = cpu();
      const packet = p.encoder.encode({
        game: transport.packGame(game, p.graph),
      }).delta;
      const encoded = cpu();
      const decoded = p.decoder.receive(JSON.parse(packet));
      const previous =
        !p.current && p.view ? old.samplePresentation(p.view, i * 100) : null;
      const g = (p.view = transport.unpackGame(decoded.game, p.view));
      if (p.current) p.buffer.push(g, i * 100, i * 100);
      else {
        g.presentationFrom = previous;
        g.presentationAt = i * 100;
      }
      const received = cpu();
      for (let k = 0; k < 6; k++) {
        if (p.current) p.buffer.sample(i * 100 + (k * 1000) / 60);
        else {
          g.presentationAt = performance.now() - (k * 1000) / 60;
          old.drawNetwork({ draw() {} }, g);
        }
      }
      const painted = cpu();
      if (reference && reference !== packet)
        throw Error("Snapshot drift: " + mode + " at " + i);
      reference = packet;
      if (i >= 10) {
        p.encode += (encoded - start) / 50000;
        p.receive += (received - encoded) / 50000;
        p.present += (painted - received) / 300000;
        p.bytes += packet.length / 50;
      }
    }
    paths.reverse();
  }
  for (const k of Object.keys(work)) work[k] /= 180000;
  console.log(
    JSON.stringify({
      mode,
      count,
      work,
      result: paths.map(({ current, encode, receive, present, bytes }) => ({
        current,
        encode,
        receive,
        present,
        bytes,
      })),
    }),
  );
}
