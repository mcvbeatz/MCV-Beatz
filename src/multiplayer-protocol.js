import { markPackedNodes } from "./snapshot-delta.js";
import { Combat } from "./combat.js";
import { PortalSystem } from "./portals.js";
export const LOBBY_PROTOCOL = 4;
export const RESULTS_SECONDS = 30;
export const START_SECONDS = 5;
// Stable IDs are opt-in for the negotiated delta transport. Recycle unreachable
// nodes after a snapshot; references/cycles remain intact and memory stays bounded.
export class SnapshotGraph {
  constructor() {
    this.root = null;
  }
  begin(root) {
    if (this.root !== root) {
      this.root = root;
      this.ids = new Map();
      this.refs = [];
      this.free = [];
      this.next = 0;
    }
    this.live = new Map();
  }
  id(value) {
    if (!this.ids.has(value))
      this.ids.set(value, this.free.length ? this.free.pop() : this.next++);
    const id = this.ids.get(value);
    this.live.set(value, id);
    return id;
  }
  // References encode only an index. The same immutable index can be reused
  // across packets, even when its previous owner has left the graph.
  ref(id) {
    return (this.refs[id] ??= Object.freeze({ ref: id }));
  }
  end() {
    for (const [value, id] of this.ids)
      if (!this.live.has(value)) {
        this.ids.delete(value);
        this.free.push(id);
      }
    this.live = null;
  }
}
// Navigation scratch is only consumed by authoritative AI. Do not send
// new path objects and scheduling timestamps to every observer at 10 Hz.
const aiOnly = new Set([
  "crowdIndex",
  "zombieElapsed",
  "zombieNextStep",
  "zombieRouteAt",
  "zombieWaypoint",
  "zombieMemory",
]);
export function packGame(game, graph = null) {
  graph?.begin(game);
  const seen = graph?.live ?? new Map(),
    nodes = [];
  const encode = (value) => {
    if (value === game.map && value) return { map: true };
    if (
      graph &&
      (value === undefined ||
        typeof value === "symbol" ||
        (typeof value === "number" && !Number.isFinite(value)))
    )
      return null;
    if (!value || typeof value !== "object")
      return typeof value === "function" ? null : value;
    const known = seen.get(value);
    if (known !== undefined) return graph ? graph.ref(known) : { ref: known };
    const id = graph ? graph.id(value) : nodes.length;
    if (!graph) seen.set(value, id);
    nodes[id] = null;
    if (value instanceof Set)
      nodes[id] = { type: "set", data: [...value].map(encode) };
    else if (value instanceof Map)
      nodes[id] = {
        type: "map",
        data: [...value].map(([k, v]) => [encode(k), encode(v)]),
      };
    else if (Array.isArray(value))
      nodes[id] = { type: "array", data: value.map(encode) };
    else
      nodes[id] = {
        type:
          value === game
            ? "game"
            : value instanceof PortalSystem
              ? "portals"
              : "object",
        data: graph
          ? encodeFields(value)
          : Object.fromEntries(
              Object.entries(value)
                .filter(
                  ([k, v]) =>
                    typeof v !== "function" &&
                    !aiOnly.has(k) &&
                    ![
                      "humanInputs",
                      "progressReport",
                      "progressState",
                    ].includes(k) &&
                    !/Cache|Crowd/.test(k),
                )
                .map(([k, v]) => [k, encode(v)]),
            ),
      };
    return graph ? graph.ref(id) : { ref: id };
  };
  const encodeFields = (value) => {
    const data = {};
    for (const key of Object.keys(value)) {
      const v = value[key];
      if (
        v === undefined ||
        typeof v === "symbol" ||
        aiOnly.has(key) ||
        typeof v === "function" ||
        key === "humanInputs" ||
        key === "progressReport" ||
        key === "progressState" ||
        /Cache|Crowd/.test(key)
      )
        continue;
      data[key] =
        v && typeof v === "object"
          ? encode(v)
          : typeof v === "number" && !Number.isFinite(v)
            ? null
            : v;
    }
    return data;
  };
  encode(game);
  graph?.end();
  for (let i = 0; i < nodes.length; i++) nodes[i] ??= null;
  return {
    mapState: game.map
      ? {
          activeRoom: game.map.activeRoom,
          travelRooms: game.map.travelRooms,
          courseWalls: game.map.courseWalls,
        }
      : null,
    options: {
      mode: game.mode,
      mapId: game.mapId,
      enemyElement: game.warElements?.[1],
      element: game.warElements?.[0],
      players: game.fighters.length,
      size: game.fighters.length / 2,
    },
    nodes: graph ? markPackedNodes(nodes) : nodes,
  };
}
export function unpackGame(packet, previous = null) {
  if (!packet?.nodes?.length || packet.nodes.length > 150000)
    throw new Error("Invalid game snapshot");
  const game =
    previous?.mode === packet.options.mode &&
    previous.mapId === packet.options.mapId
      ? previous
      : new Combat(packet.options);
  const rootData = packet.nodes[0].data;
  for (const key of game._wireKeys || [])
    if (!(key in rootData)) delete game[key];
  game._wireKeys = Object.keys(rootData);
  const values = packet.nodes.map((n) =>
    !n
      ? null
      : n.type === "game"
        ? game
        : n.type === "portals"
          ? new PortalSystem(game)
          : n.type === "array"
            ? []
            : n.type === "map"
              ? new Map()
              : n.type === "set"
                ? new Set()
                : {},
  );
  const decode = (v) =>
    v && typeof v === "object" ? (v.map ? game.map : values[v.ref]) : v;
  packet.nodes.forEach((n, i) => {
    if (!n) return;
    const value = values[i];
    if (n.type === "array") {
      for (const v of n.data) value.push(decode(v));
    } else if (n.type === "set") n.data.forEach((v) => value.add(decode(v)));
    else if (n.type === "map")
      n.data.forEach(([k, v]) => value.set(decode(k), decode(v)));
    else
      for (const key of Object.keys(n.data))
        if (!["__proto__", "constructor", "prototype"].includes(key))
          value[key] = decode(n.data[key]);
  });
  // Delta graphs keep object indices stable for the lifetime of an entity.
  // Legacy indices can change, so presentation also checks trajectory and age.
  for (const key of ["projectiles", "waves", "effects"]) {
    const refs = packet.nodes[rootData[key]?.ref]?.data;
    if (refs)
      game[key].forEach((object, i) => {
        Object.defineProperty(object, "wireIndex", {
          value: refs[i].ref,
          configurable: true,
        });
      });
  }
  if (game.map && packet.mapState) Object.assign(game.map, packet.mapState);
  game.map?.setWalls?.(packet.mapState?.courseWalls === true);
  return game;
}
export function resultFor(game, actor) {
  if (!game.finished) return null;
  if (game.mode === "corruption")
    return [
      ...(game.winners?.light || []),
      ...(game.winners?.dark || []),
    ].includes(actor.id)
      ? "victory"
      : "defeat";
  return game.winnerTeam === null
    ? "draw"
    : game.winnerTeam === actor.team
      ? "victory"
      : "defeat";
}
export function lobbySizes(mode) {
  if (["gridiron", "ctf", "corruption", "turnpike"].includes(mode)) return [8];
  if (mode === "war") return [6, 8, 10];
  if (mode === "rush") return [6, 8];
  if (mode === "gauntlet-team") return [2, 3, 4];
  if (["tdm"].includes(mode)) return [4, 6, 8];
  if (mode === "boss") return [4, 5, 6, 7, 8];
  return [2, 3, 4, 5, 6, 7, 8];
}

export const forcedLobbyElement = (mode) =>
  ({
    gridiron: "earth",
    turnpike: "air",
    corruption: "light",
    zombies: "ice",
  })[mode] || null;
