// Render-only history. The unpacker replaces child objects at each snapshot,
// even when it reuses the Combat root. Normally four generations, up to eight for higher-rate servers.
import {
  PREDICTION_LIMITS,
  PRESENTATION_FIELDS,
} from "./movement-prediction.js";
import { inWorld } from "./portals.js";

const depth = 4,
  jitterLimit = 35,
  discontinuity = 350;
const mix = (a, b, t) => a + (b - a) * t;
const fields = ["projectiles", "waves", "effects"];
const timers = ["swing", "castTime", "hitReact", "clash", "flash"];
export function continuous(map, a, b) {
  return (
    a &&
    a.alive === b.alive &&
    !!a.ghost === !!b.ghost &&
    a.portal === b.portal &&
    (a.element === undefined || a.element === b.element) &&
    inWorld(a) &&
    inWorld(b) &&
    !b.teleportArrival &&
    !b.spawnFlash &&
    a.respawnAt === b.respawnAt &&
    Math.hypot(a.x - b.x, a.y - b.y) < PREDICTION_LIMITS.snapDistance &&
    ((a.x === b.x && a.y === b.y) || !map?.lineClear || map.lineClear(a, b, 13))
  );
}
// Continuity is checked once per adjacent snapshot, never once per paint.
// A break starts a new segment immediately, even with a queued older frame.
function track(previous, list, key, follows) {
  const map = new Map();
  for (const item of list) {
    const id = key(item),
      before = previous?.get(id);
    map.set(id, {
      item,
      segment: before && follows(before.item, item) ? before.segment : {},
    });
  }
  return map;
}
function followsEffect(a, b) {
  return (
    a.kind === b.kind &&
    a.owner?.id === b.owner?.id &&
    inWorld(a) &&
    inWorld(b) &&
    a.life >= b.life &&
    a.x === b.x &&
    a.y === b.y &&
    a.max === b.max
  );
}
function followsShot(map, a, b) {
  if (
    !inWorld(a) ||
    !inWorld(b) ||
    a.kind !== b.kind ||
    a.owner?.id !== b.owner?.id ||
    a.dx !== b.dx ||
    a.dy !== b.dy ||
    a.life <= b.life
  )
    return false;
  const dt = a.life - b.life;
  return (
    Math.abs(a.x + dt * a.dx - b.x) < 0.1 &&
    Math.abs(a.y + dt * a.dy - b.y) < 0.1 &&
    (!map?.lineClear || map.lineClear(a, b, 0))
  );
}
const followsWave = (a, b) =>
  inWorld(a) &&
  inWorld(b) &&
  a.owner?.id === b.owner?.id &&
  a.originX === b.originX &&
  a.originY === b.originY &&
  a.radius <= b.radius;
const fighterKey = (a) => a.id;
const objectKey = (a) => a.wireIndex ?? a;
const tracks = ["fighters", ...fields];
export class PresentationBuffer {
  constructor() {
    this.frames = [];
  }
  push(game, stamp, now, diagnostics) {
    const frames = this.frames;
    let prev = frames.at(-1);
    const gap = stamp - prev?.stamp;
    if (
      !prev ||
      gap <= 0 ||
      gap > discontinuity ||
      now - prev.arrival > discontinuity ||
      game.finished ||
      game.time < prev.time ||
      this.game !== game
    ) {
      frames.length = 0;
      prev = null;
      this.cursor = stamp;
      this.at = now;
      this.period = 0;
      this.jitter = 0;
    } else {
      if (frames.length === 1) this.at = now;
      const variance = Math.abs(now - prev.arrival - gap);
      this.jitter = mix(this.jitter, Math.min(variance, 100), 0.18);
      this.period = this.period
        ? mix(this.period, Math.min(gap, this.period * 1.5), 0.15)
        : gap;
      diagnostics?.observe("arrivalJitterMs", variance);
    }
    this.game = game;
    this.diagnostics = diagnostics;
    const frame = {
      stamp,
      arrival: now,
      time: game.time,
      fighters: track(prev?.fighters, game.fighters, fighterKey, (a, b) =>
        continuous(game.map, a, b),
      ),
      projectiles: track(
        prev?.projectiles,
        game.projectiles,
        objectKey,
        (a, b) => followsShot(game.map, a, b),
      ),
      waves: track(prev?.waves, game.waves, objectKey, followsWave),
      effects: track(prev?.effects, game.effects, objectKey, followsEffect),
      ball: game.ball && { ...game.ball },
    };
    frames.push(frame);
    const capacity =
      this.period > 0
        ? Math.min(8, Math.max(depth, Math.ceil(240 / this.period) + 1))
        : depth;
    while (frames.length > capacity) frames.shift();
    // Keep combat objects and the current membership authoritative. Only numeric
    // presentation fields are updated between packets.
    const scene = (this.scene = Object.create(game));
    for (const k of tracks) {
      // Plain records keep shapes shared across snapshots. A unique prototype
      // per fighter makes even x/y reads megamorphic in dense crowds.
      scene[k] = game[k].map((a) => ({ ...a }));
    }
    // Debris and the orbiting rocks use the same interpolated positions.
    for (const fighter of scene.fighters) {
      if (fighter.mantleSource)
        fighter.mantleSource =
          scene.fighters[game.fighters.indexOf(fighter.mantleSource)] ??
          fighter.mantleSource;
    }
    scene.player =
      scene.fighters[game.fighters.indexOf(game.player)] || game.player;
    if (game.ball) scene.ball = Object.create(game.ball);
  }
  sample(now = performance.now()) {
    const frames = this.frames,
      latest = frames.at(-1),
      scene = this.scene;
    const elapsed = Math.max(0, now - this.at);
    this.at = now;
    // Follow authoritative timestamps without assuming synchronized clocks.
    // Slew toward a single snapshot of history plus bounded measured jitter.
    const age = Math.max(0, now - latest.arrival);
    const wanted = this.period + Math.min(jitterLimit, this.jitter);
    const lead = latest.stamp - this.cursor;
    const speed = Math.max(
      0.78,
      Math.min(1.22, 1 + (lead + age - elapsed - wanted) / 180),
    );
    this.cursor = Math.min(
      latest.stamp,
      Math.max(frames[0].stamp, this.cursor + elapsed * speed),
    );
    this.diagnostics?.observe("bufferMs", latest.stamp - this.cursor);
    if (frames.length > 1 && this.cursor === latest.stamp)
      this.diagnostics?.count("bufferEmptyFrames");
    let i = 1;
    while (i < frames.length - 1 && frames[i].stamp < this.cursor) i++;
    const left = frames[i - 1],
      right = frames[i] || left;
    const t =
      left === right
        ? 1
        : (this.cursor - left.stamp) / (right.stamp - left.stamp);
    scene.visualTime = mix(left.time, right.time, t);
    // Portal membership is immediate. Animate that short transition from the
    // latest sample, without the interpolation delay or advancing game time.
    scene.portalTime = latest.time + Math.min(age, this.period || 100) / 1000;
    const predicted = this.game.localPrediction?.presentation();
    for (const k of tracks) {
      const views = scene[k];
      let index = 0;
      for (const [id, record] of latest[k]) {
        const dest = views[index++],
          current = record.item;
        const from = left[k].get(id),
          to = right[k].get(id);
        const valid =
          from?.segment === record.segment && to?.segment === record.segment;
        const a = valid ? from.item : current,
          b = valid ? to.item : current;
        if (k === "fighters") {
          const local = current === this.game.player && predicted;
          dest.x = local ? local.x : mix(a.x, b.x, t);
          dest.y = local ? local.y : mix(a.y, b.y, t);
          // Ground travel wraps every 75 units. Never play the run cycle
          // backwards at a wrap or blend through a stationary reset.
          const start = a.gaitDistance || 0,
            end = b.gaitDistance || 0;
          dest.gaitDistance = local
            ? local.gaitDistance
            : b.movingTime === 0
              ? end
              : mix(start, end < start ? end + 75 : end, t) % 75;
          if (current === this.game.player) {
            for (const key of PRESENTATION_FIELDS)
              if (key !== "x" && key !== "y" && key !== "gaitDistance")
                dest[key] = local?.[key] ?? current[key];
            if (current.swing > 0 || current.castTime > 0) {
              dest.fx = current.fx;
              dest.fy = current.fy;
            }
          }
          if (!local)
            dest.movingTime =
              a.movingTime <= b.movingTime
                ? mix(a.movingTime, b.movingTime, t)
                : current.movingTime;
          if (
            a.shield &&
            b.shield &&
            current.shield &&
            b.shieldTime >= a.shieldTime
          )
            dest.shieldTime = mix(a.shieldTime, b.shieldTime, t);
          for (const key of timers) {
            // Never postpone a new hit/attack or keep an expired pose active.
            dest[key] =
              current[key] > 0 && a[key] >= b[key] && b[key] >= current[key]
                ? mix(a[key], b[key], t)
                : current[key];
          }
        } else if (k === "projectiles") {
          dest.x = mix(a.x, b.x, t);
          dest.y = mix(a.y, b.y, t);
          dest.trail = mix(a.trail || 0, b.trail || 0, t);
        } else if (k === "waves") dest.radius = mix(a.radius, b.radius, t);
        else if (a.life !== undefined) dest.life = mix(a.life, b.life, t);
      }
    }
    if (scene.ball?.pass) {
      scene.ball.x = latest.ball.x;
      scene.ball.y = latest.ball.y;
    }
    if (
      scene.ball?.pass &&
      left.ball?.pass?.start === scene.ball.pass.start &&
      right.ball?.pass?.start === scene.ball.pass.start
    ) {
      scene.ball.x = mix(left.ball.x, right.ball.x, t);
      scene.ball.y = mix(left.ball.y, right.ball.y, t);
    }
    return scene;
  }
}
