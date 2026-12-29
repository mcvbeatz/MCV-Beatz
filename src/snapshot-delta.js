// Optional transport extension to protocol 4. Gameplay snapshots remain lossless.
export const SNAPSHOT_CODEC = "json-delta-v1";
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const blocked = new Set(["__proto__", "constructor", "prototype"]);

// A one-item array replaces a value, 0 deletes a key, an object patches children.
// Array length uses '$'; real object keys are never interpreted as array length.
export function difference(before, after) {
  if (before === after) return undefined;
  if (
    !before ||
    !after ||
    typeof before !== "object" ||
    typeof after !== "object" ||
    Array.isArray(before) !== Array.isArray(after)
  )
    return [after];
  let patch;
  if (Array.isArray(after) && before.length !== after.length) {
    patch = Object.create(null);
    patch.$ = after.length;
  }
  const keys = Object.keys(after);
  let added = false;
  for (const key of keys) {
    if (after[key] === before[key] && after[key] !== undefined) continue;
    const present = own(before, key);
    if (!present) added = true;
    const delta = present ? difference(before[key], after[key]) : [after[key]];
    if (delta !== undefined) {
      (patch ??= Object.create(null))[key] = delta;
    }
  }
  // On the hot path only numeric values changed. Equal key counts with
  // no additions prove there are no removals to search for.
  if (!Array.isArray(after)) {
    const oldKeys = Object.keys(before);
    if (!added && oldKeys.length === keys.length) return patch;
    for (const key of oldKeys) {
      if (!own(after, key)) {
        (patch ??= Object.create(null))[key] = 0;
      }
    }
  }
  return patch;
}
export function applyDifference(before, patch) {
  if (Array.isArray(patch)) return patch[0];
  if (
    !patch ||
    typeof patch !== "object" ||
    !before ||
    typeof before !== "object"
  )
    throw Error("Invalid snapshot delta");
  const result = Array.isArray(before) ? before.slice() : { ...before };
  for (const key of Object.keys(patch)) {
    if (blocked.has(key)) throw Error("Invalid snapshot key");
    if (Array.isArray(result) && key === "$") result.length = patch[key];
    else if (patch[key] === 0) delete result[key];
    else result[key] = applyDifference(before[key], patch[key]);
  }
  return result;
}
// packGame creates a fresh, detached, JSON-safe graph for each delta frame.
// Only the envelope (room members, map state etc.) still has live references.
const packed = new WeakSet();
export function markPackedNodes(nodes) {
  packed.add(nodes);
  return nodes;
}
function detach(state) {
  const nodes = state.game?.nodes;
  if (!packed.has(nodes)) return JSON.parse(JSON.stringify(state));
  const next = JSON.parse(
    JSON.stringify({ ...state, game: { ...state.game, nodes: undefined } }),
  );
  next.game.nodes = nodes;
  return next;
}
export class SnapshotEncoder {
  constructor() {
    this.id = 0;
    this.state = null;
    this.fullLength = 0;
  }
  encode(state) {
    const next = detach(state);
    const id = ++this.id;
    let full;
    const keyframe = () =>
      (full ??= JSON.stringify({
        kind: "snapshot",
        codec: SNAPSHOT_CODEC,
        id,
        state: next,
      }));
    const patch =
      this.state &&
      JSON.stringify({
        kind: "snapshot",
        codec: SNAPSHOT_CODEC,
        id,
        base: id - 1,
        patch: difference(this.state, next) || {},
      });
    this.state = next;
    // Normal deltas never serialize the whole world. Materialize once for
    // joins/resync, large changes and occasional full-size telemetry samples.
    if (!patch || patch.length >= this.fullLength * 0.8 || id % 30 === 0)
      this.fullLength = keyframe().length;
    const useFull =
      !patch || (full !== undefined && patch.length >= full.length);
    return {
      id,
      get full() {
        return keyframe();
      },
      get materialized() {
        return full !== undefined;
      },
      keyframe: useFull,
      delta: useFull ? full : patch,
    };
  }
}
export class SnapshotDecoder {
  constructor() {
    this.reset();
  }
  reset() {
    this.id = 0;
    this.state = null;
  }
  receive(frame) {
    if (
      frame.codec !== SNAPSHOT_CODEC ||
      !Number.isSafeInteger(frame.id) ||
      frame.id < 1
    )
      throw Error("Invalid snapshot transport");
    if (frame.id <= this.id) return null; // duplicated or delayed old packets
    if (frame.base !== undefined && (frame.base !== this.id || !this.state))
      return null;
    const state =
      frame.base === undefined
        ? frame.state
        : applyDifference(this.state, frame.patch);
    if (!state?.game?.nodes?.length) throw Error("Invalid snapshot state");
    this.state = state;
    this.id = frame.id;
    return state;
  }
}
