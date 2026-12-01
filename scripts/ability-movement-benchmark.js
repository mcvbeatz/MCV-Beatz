// Deterministic presentation replay, 30 Hz authority / 10 Hz snapshots / 60 Hz draw.
// Measures visible frame continuity, not real Internet or input-to-photon latency.
import { writeFileSync } from "node:fs";
import { Combat } from "../src/combat.js";
import { integrateMovement } from "../src/movement-physics.js";
const { MovementPrediction } = await import(
  process.env.BASELINE_MODULE || "../src/movement-prediction.js"
);
const { samplePresentation } = await import(
  process.env.BASELINE_PRESENTATION || "../src/network-presentation.js"
);
const results = [];
for (const enabled of [false, true])
  for (const effect of ["knockback", "burst", "tailwind"])
    for (const rtt of [0, 40, 80, 150, 250]) {
      const g = new Combat({
        mode: "ffa",
        players: 2,
        mapId: "classic",
        element: "fire",
      });
      g.map = null;
      g.player.x = 250;
      g.player.y = 350;
      g.player.knockX = 0;
      const p = new MovementPrediction();
      p.enabled = enabled;
      let client = null,
        queue = [],
        commands = [],
        seq = 0,
        seconds = 0,
        step = 0,
        last = null,
        jumps = [],
        frozen = 0,
        movingFrames = 0,
        error = [];
      for (let frame = 0; frame < 240; frame++) {
        const now = frame / 60,
          ms = now * 1000;
        if (frame % 3 === 0) {
          if (enabled) {
            p.setInput(effect === "tailwind" ? 1 : 0, 0);
            commands.push({ at: now + rtt / 2000, ...p.command() });
          }
        }
        if (frame % 2 === 0) {
          for (const c of commands.filter((c) => c.at <= now)) {
            seq = c.seq;
            seconds = 0;
          }
          commands = commands.filter((c) => c.at > now);
          if (frame === 60) {
            if (effect === "knockback") g.player.knockX = 700;
            if (effect === "burst")
              Object.assign(g.player, { burst: 0.45, burstX: 1, burstY: 0 });
            if (effect === "tailwind") g.player.boost = 1;
          }
          g.player.boost = Math.max(0, g.player.boost - 1 / 30);
          integrateMovement(
            g,
            g.player,
            effect === "tailwind" ? 1 : 0,
            0,
            1 / 30,
          );
          g.player.burst = Math.max(0, g.player.burst - 1 / 30);
          seconds += 1 / 30;
          step++;
          if (frame % 6 === 0)
            queue.push({
              at: ms + rtt / 2,
              actor: { ...g.player },
              ack: [seq, seconds, step, 0],
            });
        }
        for (const packet of queue.filter((q) => q.at <= ms)) {
          const from = client ? samplePresentation(client, ms) : null;
          client = Object.create(g);
          client.player = { ...packet.actor };
          client.fighters = [client.player];
          client.presentationFrom = from;
          client.presentationAt = ms;
          client.localPrediction = p;
          p.reconcile(client, packet.ack, "same", ms);
        }
        queue = queue.filter((q) => q.at > ms);
        if (enabled) {
          p.setInput(effect === "tailwind" ? 1 : 0, 0);
          p.advance(1 / 60, ms);
        }
        if (client) {
          const v = samplePresentation(client, ms).get(client.player.id);
          if (last && now >= 1 && now < 1.5) {
            const d = Math.hypot(v.x - last.x, v.y - last.y);
            jumps.push(d);
            if (d < 0.01) frozen++;
            movingFrames++;
            error.push(Math.abs(v.x - g.player.x));
          }
          last = v;
        }
      }
      results.push({
        enabled,
        effect,
        rtt,
        maxFrameStep: Math.max(...jumps),
        frozenFrames: frozen,
        frames: movingFrames,
        meanPositionLag: error.reduce((a, b) => a + b, 0) / error.length,
      });
    }
writeFileSync(
  process.env.BENCH_OUTPUT || "/tmp/ability-movement.json",
  JSON.stringify(
    {
      description:
        "Synthetic deterministic presentation replay; world units at 60 Hz",
      results,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify(results));
