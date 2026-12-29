import { integrateMovement } from "./movement-physics.js";
import { inWorld } from "./portals.js";
export { MOVEMENT_CAPABILITY as MOVEMENT_PREDICTION } from "./movement-ack.js";
export const PREDICTION_LIMITS = Object.freeze({
  remoteInterpolationMs: 100,
  maxHistory: 96,
  maxReplaySeconds: 0.5,
  staleMs: 500,
  maxHeldSeconds: 0.1,
  maxStep: 1 / 30,
  softCorrection: 24,
  snapDistance: 70,
  correctionSeconds: 0.07,
  transitionMargin: 45,
  forceCorrectionSeconds: 0.3,
  maxForceCorrection: 220,
});
export function predictionRequested() {
  return (
    globalThis.__FUSION_PREDICTION__ !== false &&
    new URLSearchParams(globalThis.location?.search || "").get("prediction") !==
      "0"
  );
}
export const PRESENTATION_FIELDS = [
  "x",
  "y",
  "vx",
  "vy",
  "fx",
  "fy",
  "movingTime",
  "gaitDistance",
];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function predictionSafe(g, a) {
  return !predictionBlocker(g, a);
}
export function predictionBlocker(g, a) {
  if (
    !a ||
    g.finished ||
    g.countingDown ||
    g.gridCelebration ||
    g.intermission ||
    g.waveTravel ||
    g.dungeon?.reward
  )
    return "phase";
  if (!a.alive && !a.ghost) return "felled";
  if (!inWorld(a)) return "transit";
  if (a.blink || a.teleportArrival > 0) return "teleport";
  if (a.prisonHp > 0) return "prison";
  if (g.isShocked(a)) return "shock";
  const margin = PREDICTION_LIMITS.transitionMargin;
  if (g.portals?.portals?.some((p) => distance(a, p) < (p.r || 21) + margin))
    return "portal";
  if (!g.flying(a)) {
    for (const h of g.hazards || [])
      if (
        (h.kind === "chasm" || h.kind === "quicksand") &&
        distance(a, h) < (h.r || 40) + margin
      )
        return "hazard";
    for (const h of g.map?.chasms || [])
      if (distance(a, h) < (h.r || 40) + margin) return "hazard";
  }
  return null;
}
const identity = (g, a, context) =>
  JSON.stringify([
    context,
    a.id,
    a.element,
    a.parts,
    a.alive,
    !!a.ghost,
    a.respawnAt,
    a.dimension,
    a.transit,
    a.portal,
  ]);
export class MovementPrediction {
  constructor(diagnostics) {
    this.diagnostics = diagnostics;
    this.nextSeq = 0;
    this.enabled = false;
    this.clear();
  }
  clear() {
    this.history = [];
    this.current = null;
    this.state = null;
    this.offset = { x: 0, y: 0 };
    this.lastStep = -1;
    this.key = null;
    this.epoch = null;
    this.game = null;
    this.suspended = false;
    this.reason = null;
    this.heldPresentation = null;
    this.previousVector = null;
  }
  setInput(x, y) {
    if (!this.current || this.current.x !== x || this.current.y !== y)
      this.current = this.newInput(x, y);
  }
  newInput(x, y) {
    const entry = { seq: ++this.nextSeq, x, y, dt: 0, sent: false };
    this.history.push(entry);
    if (this.history.length > PREDICTION_LIMITS.maxHistory) {
      this.history.shift();
      this.reason = "history";
      this.heldPresentation = this.presentation();
      this.suspended = true;
    }
    return entry;
  }
  command() {
    if (this.current.sent)
      this.current = this.newInput(this.current.x, this.current.y);
    this.current.sent = true;
    return { seq: this.current.seq, x: this.current.x, y: this.current.y };
  }
  simulate(actor, seconds, input) {
    let remaining = seconds;
    while (remaining > 1e-8) {
      const dt = Math.min(PREDICTION_LIMITS.maxStep, remaining);
      // Server ages these before voluntary movement. Never predict ability casts.
      if (!this.game.lobby)
        for (const key of ["boost", "slow"])
          actor[key] = Math.max(0, (actor[key] || 0) - dt);
      if (!predictionSafe(this.game, actor)) return false;
      integrateMovement(this.game, actor, input.x, input.y, dt);
      // Confirmed dash duration ages after movement, just like updateBurst.
      actor.burst = Math.max(0, (actor.burst || 0) - dt);
      remaining -= dt;
    }
    return true;
  }
  advance(dt, now = performance.now()) {
    if (!this.enabled || !this.state || !this.current) return;
    if (
      now - this.receivedAt > PREDICTION_LIMITS.staleMs ||
      this.history.reduce((n, e) => n + e.dt, 0) >
        PREDICTION_LIMITS.maxReplaySeconds
    ) {
      this.heldPresentation ||= this.presentation();
      this.reason = "stale";
      this.suspended = true;
      this.offset = { x: 0, y: 0 };
      return;
    }
    // Low-FPS clients used to discard any time over 40 ms. Catch up on a
    // continuous hold only, in server-sized substeps. Do not backdate new
    // directions or replay a hitch across an authoritative reset.
    const held =
      this.previousVector?.x === this.current.x &&
      this.previousVector?.y === this.current.y;
    this.previousVector = this.current;
    const limit = held
      ? Math.min(
          PREDICTION_LIMITS.maxHeldSeconds,
          Math.max(0.04, (now - this.receivedAt) / 1000),
        )
      : 0.04;
    dt = Math.max(0, Math.min(limit, dt));
    this.current.dt += dt;
    if (this.suspended || !predictionSafe(this.game, this.game.player)) return;
    if (!this.simulate(this.state, dt, this.current)) {
      this.heldPresentation = null;
      this.reason = "unsafe-path";
      this.suspended = true;
      this.offset = { x: 0, y: 0 };
      return;
    }
    const decay = Math.exp(-dt / PREDICTION_LIMITS.correctionSeconds);
    this.offset.x *= decay;
    this.offset.y *= decay;
  }
  reconcile(game, ack, context, now = performance.now()) {
    this.game = game;
    if (!this.enabled || !Array.isArray(ack)) return;
    const [seq, applied, step, epoch] = ack;
    const key = identity(game, game.player, context);
    if (key === this.key && epoch === this.epoch && step <= this.lastStep)
      return;
    const started = performance.now(),
      old = this.presentation(),
      previous = this.state,
      authorityGap = Math.min(0.35, Math.max(0, (step - this.lastStep) / 30)),
      changed = key !== this.key || epoch !== this.epoch;
    this.receivedAt = now;
    this.lastStep = step;
    this.epoch = epoch;
    this.key = key;
    this.reason = predictionBlocker(game, game.player);
    const safe = !this.reason;
    this.history = this.history.filter((e) => e.seq >= seq);
    let remaining = 0;
    const actor = { ...game.player };
    for (const e of this.history)
      remaining += e.seq === seq ? Math.max(0, e.dt - applied) : e.dt;
    if (changed || !safe || remaining > PREDICTION_LIMITS.maxReplaySeconds) {
      this.previousVector = null;
      this.history = [];
      this.current = null;
    } else
      for (const e of this.history) {
        if (
          !this.simulate(
            actor,
            e.seq === seq ? Math.max(0, e.dt - applied) : e.dt,
            e,
          )
        ) {
          Object.assign(actor, game.player);
          this.history = [];
          this.current = null;
          break;
        }
      }
    this.state = actor;
    this.heldPresentation = null;
    this.suspended = !safe;
    this.offset = { x: 0, y: 0 };
    const error = old ? distance(old, actor) : 0;
    if (old && !changed && safe) {
      this.diagnostics?.observe("predictionError", error);
      if (error > 0.25) this.diagnostics?.count("predictionCorrections");
      // Confirmed impulses can travel farther than one ordinary snapshot step.
      // Bound correction by their speed, never smooth a blocked/discontinuous path.
      const forceSpeed = Math.max(
        Math.hypot(game.player.knockX || 0, game.player.knockY || 0) *
          Math.exp(7 * authorityGap),
        ...[game.player, actor, previous]
          .filter(Boolean)
          .map(
            (a) =>
              (a.burst > 0 ? 650 : 0) +
              Math.hypot(a.knockX || 0, a.knockY || 0) +
              (a.boost > 0 ? Math.hypot(a.vx || 0, a.vy || 0) : 0),
          ),
      );
      const correctionLimit =
        forceSpeed > 1
          ? Math.min(
              PREDICTION_LIMITS.maxForceCorrection,
              Math.max(
                PREDICTION_LIMITS.snapDistance,
                forceSpeed * PREDICTION_LIMITS.forceCorrectionSeconds,
              ),
            )
          : PREDICTION_LIMITS.softCorrection;
      if (
        error <= correctionLimit &&
        (!game.map?.lineClear || game.map.lineClear(actor, old, 13))
      )
        this.offset = { x: old.x - actor.x, y: old.y - actor.y };
      else if (error > PREDICTION_LIMITS.softCorrection)
        this.diagnostics?.count("predictionSnaps");
    }
    this.diagnostics?.observe("unacknowledgedInputs", this.history.length);
    this.diagnostics?.observe("reconcileMs", performance.now() - started);
  }
  presentation() {
    if (!this.enabled || !this.state) return null;
    if (this.suspended) return this.heldPresentation;
    const p = {};
    for (const key of PRESENTATION_FIELDS) p[key] = this.state[key];
    p.x += this.offset.x;
    p.y += this.offset.y;
    if (
      this.game?.map?.lineClear &&
      !this.game.map.lineClear(this.state, p, 13)
    ) {
      p.x = this.state.x;
      p.y = this.state.y;
    }
    return p;
  }
}
