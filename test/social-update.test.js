import { reviewedColors } from "../src/elemental-colors.js";
import test from "node:test";
import assert from "node:assert/strict";
import { SocialHub } from "../server/social.js";
import {
  authoritativeResults,
  ResultOutbox,
} from "../server/verified-results.js";
import { LobbyRoom } from "../src/lobby-room.js";
import { emptyProgress, applyMatch, canEquip } from "../src/progression.js";
import { cosmeticCatalog } from "../src/rewards.js";
import {
  formDiscovered,
  canPracticeForm,
  lockedFormMarkup,
} from "../src/fusion-discovery.js";
import { drawCosmeticAura } from "../src/cosmetic-effects.js";
import { AccountService } from "../src/account.js";
import { ProgressionStore } from "../src/progression-storage.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const match = (forms = {}) => ({
  id: "discovery",
  date: "2026-12-07T00:00:00Z",
  mode: "ffa",
  completed: true,
  practice: false,
  result: "victory",
  duration: 180,
  startingForm: "fire",
  finalForm: "fire",
  stats: {
    kills: 5,
    deaths: 0,
    damageDealt: 20,
    damageReceived: 0,
    healing: 0,
  },
  objectives: {},
  forms,
});
test("discovery distinguishes personal fusion events from participation, practice and opponents", () => {
  const state = emptyProgress();
  applyMatch(
    state,
    match({
      blaze: { seconds: 50, fusions: 0 },
      sun: { seconds: 10, fusions: 1 },
    }),
  );
  assert.equal(formDiscovered(state, "blaze"), false);
  assert.equal(formDiscovered(state, "sun"), true);
  assert.equal(formDiscovered(state, "fire"), true);
  assert.equal(canPracticeForm(state, "fused", "blaze"), false);
  assert.equal(canPracticeForm(state, "ffa", "blaze"), true);
  applyMatch(state, { ...match({ blaze: { fusions: 1 } }), practice: true });
  assert.equal(formDiscovered(state, "blaze"), false);
  assert.doesNotMatch(lockedFormMarkup(10), /blaze|sun|data-element|\.webp/);
});
test("historical event discoveries persist separately per account without clearing XP or retired unlock history", () => {
  const values = new Map(),
    storage = {
      getItem: (k) => values.get(k),
      setItem: (k, v) => values.set(k, v),
    };
  const a = new ProgressionStore("alice", storage);
  a.complete(match({ sun: { seconds: 10, fusions: 1 } }));
  a.save.earned.unlocks["mastery:fire:5"] = "2026-01-01";
  a.save.equipped = { badge: "mastery:fire:5" };
  a.persist();
  const rebuilt = new ProgressionStore("alice", storage);
  assert.ok(rebuilt.state.discoveries.includes("sun"));
  assert.ok(rebuilt.state.mastery.sun > 0);
  assert.ok(rebuilt.state.unlocks["mastery:fire:5"]);
  assert.deepEqual(rebuilt.state.equipped, {});
  assert.equal(
    new ProgressionStore("bob", storage).state.discoveries.length,
    0,
  );
});
test("visible rewards preserve halo IDs and reject obsolete slots while earning new trail rewards", () => {
  const s = emptyProgress();
  applyMatch(s, match({ fire: { seconds: 180 } }));
  assert.ok(s.unlocks["achievement:five"]);
  assert.equal(canEquip(s, "achievement:five"), false);
  assert.ok(canEquip(s, "visible:five"));
  assert.ok(cosmeticCatalog().some((c) => c.id === "achievement:night"));
  assert.ok(
    cosmeticCatalog().every((c) => ["aura", "attack"].includes(c.slot) || reviewedColors().some(m=>m.id===c.id&&m.slot===c.slot) || (c.element === "fire" && ["outfit", "skin", "hair", "weapon"].includes(c.slot))),
  );
});
test("halo previews and battle share unchanged world-space dimensions and transparency", () => {
  const calls = [],
    c = new Proxy(
      { globalAlpha: 0.8 },
      {
        get: (o, k) => (k in o ? o[k] : (...args) => calls.push([k, ...args])),
        set: (o, k, v) => ((o[k] = v), true),
      },
    );
  drawCosmeticAura(c, "ice", 10, 20, 0.5);
  assert.equal(c.globalAlpha, 0.8 * 0.5 * 0.55);
  assert.equal(c.strokeStyle, "#87eaff");
  assert.deepEqual(
    calls.find((x) => x[0] === "ellipse"),
    ["ellipse", 10, 26, 29, 12, 0, 0, Math.PI * 2],
  );
});
test("presence counts multiple tabs, excludes outsiders, allows non-captain invites and rechecks full lobbies", async () => {
  let now = 1000;
  const relationships = [
    { id: "request", userId: "b", username: "Bob", status: "accepted" },
  ];
  const room = {
    id: "room",
    mode: "tdm",
    phase: "lobby",
    capacity: 4,
    members: new Map([
      ["a", {}],
      ["captain", {}],
    ]),
    game: {},
  };
  const clients = new Map([["game", { user: { id: "a" }, room }]]),
    rooms = new Map([["room", room]]);
  const hub = new SocialHub({
    clients,
    rooms,
    now: () => now,
    rpc: async (token) =>
      token === "a" ? relationships : [{ ...relationships[0], userId: "a" }],
  });
  const a = {},
    b = {},
    b2 = {};
  hub.attach(a, { id: "a", user_metadata: { username: "Alice" } }, "a");
  hub.attach(b, { id: "b" }, "b");
  hub.attach(b2, { id: "b" }, "b");
  assert.equal(hub.availability("b").online, true);
  hub.detach(b);
  assert.equal(hub.availability("b").online, true);
  hub.detach(b2);
  assert.equal(hub.availability("b").online, false);
  await assert.rejects(
    () => hub.act(a, { action: "invite", target: "outsider" }),
    /accepted friends/,
  );
  await hub.act(a, { action: "invite", target: "b" });
  hub.attach(b, { id: "b" }, "b");
  const invite = (await hub.act(b, { action: "list" })).invitations[0];
  room.members.set("x", {});
  room.members.set("y", {});
  await assert.rejects(
    () => hub.act(b, { action: "acceptInvite", invite: invite.id }),
    /full/,
  );
  room.members.delete("y");
  assert.deepEqual(
    (await hub.act(b, { action: "acceptInvite", invite: invite.id })).join,
    { roomId: "room", mode: "tdm" },
  );
  await hub.act(a, { action: "invite", target: "b" });
  now += 120001;
  assert.equal((await hub.act(b, { action: "list" })).invitations.length, 0);
  await assert.rejects(() => hub.act({}, { action: "list" }), /Sign in/);
});
test("authoritative receipts credit per-player events, exclude guests, spectators and disconnected AI takeovers", () => {
  const r = new LobbyRoom("gridiron");
  r.join("a", "Alice", "earth", {}, {});
  r.join("b", "Bob", "earth", {}, {});
  r.join("g", "Guest", "earth", {}, { guest: true });
  r.startBattle();
  const actor = r.members.get("a").actorId;
  r.game.sessionActors.get(actor).stats.objectives.touchdowns = 2;
  r.game.scores = [10, 5];
  r.game.time = 180;
  r.game.finish(0, "test");
  const receipts = authoritativeResults(r);
  assert.equal(receipts.length, 2);
  assert.equal(
    receipts.find((x) => x.userId === "a").match.objectives.touchdowns,
    2,
  );
  assert.equal(
    receipts.find((x) => x.userId === "b").match.objectives.touchdowns,
    undefined,
  );
  r.verifiedRoster[0].interrupted = true;
  assert.equal(authoritativeResults(r).length, 1);
});
test("result outbox retries after offline errors and survives a process restart without losing receipts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fusion-outbox-")),
    path = join(dir, "outbox.json");
  try {
    const first = new ResultOutbox(async () => {
      throw Error("offline");
    }, path);
    first.add([{ userId: "a", match: match() }]);
    await first.flush();
    assert.equal(first.pending.size, 1);
    const sent = [],
      second = new ResultOutbox(async (r) => sent.push(r), path);
    await second.flush();
    assert.equal(sent.length, 1);
    assert.equal(second.pending.size, 0);
    assert.equal(new ResultOutbox(() => {}, path).pending.size, 0);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test("leaderboards order fastest laps ascending, use stable ties, and exclude absent new records", async () => {
  const a = new AccountService(),
    calls = [];
  const query = new Proxy(
    {},
    {
      get: (o, k) =>
        k === "then"
          ? undefined
          : (...args) => {
              calls.push([k, ...args]);
              return k === "range"
                ? Promise.resolve({ data: [], error: null })
                : query;
            },
    },
  );
  a.client = { from: () => query };
  await a.leaderboard("fastest_lap", 2);
  assert.ok(
    calls.some((x) => x[0] === "gt" && x[1] === "fastest_lap" && x[2] === 0),
  );
  assert.deepEqual(
    calls.find((x) => x[0] === "order"),
    ["order", "fastest_lap", { ascending: true, nullsFirst: false }],
  );
  assert.ok(calls.some((x) => x[0] === "order" && x[1] === "user_id"));
  assert.deepEqual(calls.at(-1), ["range", 10, 14]);
});

test("Friends client discards stale asynchronous authentication and keeps one socket", async () => {
  const { FriendsClient } = await import("../src/friends.js");
  const original = globalThis.WebSocket,
    sockets = [],
    sessions = [];
  globalThis.WebSocket = class {
    constructor() {
      sockets.push(this);
    }
    close() {
      this.closed = true;
    }
  };
  const account = {
    user: { id: "alice" },
    require: () => ({
      auth: {
        getSession: () => new Promise((resolve) => sessions.push(resolve)),
      },
    }),
  };
  const client = new FriendsClient(
    account,
    () => "ws://test",
    () => {},
  );
  try {
    const old = client.connect(),
      latest = client.connect();
    sessions[1]({ data: { session: { access_token: "new" } } });
    await latest;
    sessions[0]({ data: { session: { access_token: "old" } } });
    await old;
    assert.equal(sockets.length, 1);
    const next = client.connect();
    account.user = null;
    client.close();
    sessions[2]({ data: { session: { access_token: "signed-out" } } });
    await next;
    assert.equal(sockets.length, 1);
    assert.equal(sockets[0].closed, true);
  } finally {
    clearInterval(client.timer);
    client.close();
    globalThis.WebSocket = original;
  }
});

test("social identity sockets reconnect independently of gameplay; server enqueues results exactly once", async () => {
  const { createLobbyServer } = await import("../server/index.js");
  const { WebSocket } = await import("ws");
  const { once } = await import("node:events");
  const received = [],
    service = createLobbyServer({
      verifyUser: async (token) => {
        if (token !== "alice") throw Error("invalid session");
        return { id: "alice", user_metadata: { username: "Alice" } };
      },
      socialRpc: async () => [],
      saveVerifiedResult: async (r) => received.push(r),
    });
  await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
  const sockets = [];
  const wait = async (f) => {
    const deadline = Date.now() + 4000;
    while (!f()) {
      if (Date.now() > deadline) throw Error("Timed out");
      await new Promise((r) => setTimeout(r, 15));
    }
  };
  async function connect(packet) {
    const ws = new WebSocket(`ws://127.0.0.1:${service.server.address().port}`);
    sockets.push(ws);
    ws.messages = [];
    ws.on("message", (m) => ws.messages.push(JSON.parse(m)));
    await once(ws, "open");
    ws.send(JSON.stringify(packet));
    return ws;
  }
  try {
    const game = await connect({
      kind: "join",
      token: "alice",
      mode: "gridiron",
    });
    await wait(() => game.messages.some((m) => m.kind === "state"));
    const room = [...service.rooms.values()][0];
    const a = await connect({ kind: "social-auth", token: "alice" }),
      b = await connect({ kind: "social-auth", token: "alice" });
    await wait(() => service.social.peers.size === 2);
    assert.equal(room.members.size, 1);
    assert.equal(game.readyState, WebSocket.OPEN);
    a.close();
    await wait(() => service.social.peers.size === 1);
    assert.equal(service.social.availability("alice").online, true);
    const bad = await connect({ kind: "social-auth", token: "forged" });
    await wait(() => bad.messages.some((m) => m.kind === "error"));
    assert.equal(service.social.peers.size, 1);
    room.startBattle();
    const actor = room.members.get("alice").actorId;
    room.game.sessionActors.get(actor).stats.objectives.touchdowns = 3;
    room.game.time = 180;
    room.game.finish(0, "Done");
    await wait(() => service.outbox.pending.size === 1);
    await service.outbox.flush();
    assert.equal(received.length, 1);
    assert.equal(received[0].match.objectives.touchdowns, 3);
    await new Promise((r) => setTimeout(r, 150));
    await service.outbox.flush();
    assert.equal(received.length, 1);
    b.close();
    await wait(() => !service.social.peers.size);
    const restored = await connect({ kind: "social-auth", token: "alice" });
    await wait(() => restored.messages.some((m) => m.kind === "social-ready"));
    assert.equal(room.members.size, 1);
  } finally {
    for (const ws of sockets) ws.terminate();
    await service.close();
  }
});

test('a rejected receipt does not permanently block other players ranking writes', async () => {
  const delivered=[];
  const outbox=new ResultOutbox(async r=>{
    if(r.userId==='deleted-account')throw Error('Account no longer exists');
    delivered.push(r.userId);
  });
  outbox.add([{userId:'deleted-account',match:{id:'old'}},{userId:'current-player',match:{id:'new'}}]);
  await outbox.flush();
  assert.deepEqual([...outbox.pending.keys()],['new','old']);
  await outbox.flush();
  assert.deepEqual(delivered,['current-player']);
  assert.equal(outbox.pending.size,1);
});
