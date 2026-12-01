import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { createLobbyServer } from "../server/index.js";
import { SnapshotDecoder, SNAPSHOT_CODEC } from "../src/snapshot-delta.js";
const wait = async (fn) => {
  for (let i = 0; i < 300; i++) {
    const v = fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw Error("Timed out waiting for network state");
};
async function connect(service, message) {
  const ws = new WebSocket(`ws://127.0.0.1:${service.server.address().port}`),
    c = { ws, messages: [] },
    decoder = new SnapshotDecoder();
  ws.on("message", (data) => {
    const m = JSON.parse(data);
    c.messages.push(m);
    if (m.kind === "identity") {
      c.identity = m;
      decoder.reset();
    }
    if (m.kind === "snapshot") c.state = decoder.receive(m) || c.state;
    if (m.kind === "state") c.state = m;
  });
  await new Promise((r) => ws.on("open", r));
  c.send = (m) => ws.send(JSON.stringify(m));
  c.send({
    ...message,
    snapshotCodec: SNAPSHOT_CODEC,
    lobbyFeatures: "spectate-v1",
  });
  return c;
}
test("network directory, authenticated difficulty, spectator authorization and guest reconnect", async () => {
  let reads = 0;
  const service = createLobbyServer({
    verifyUser: async (id) => ({ id, user_metadata: { username: id } }),
    loadPlayerStats: async () => {
      reads++;
      return { kills: 50, deaths: 10, wins: 12, losses: 0 };
    },
  });
  await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
  try {
    const a = await connect(service, {
      kind: "join",
      action: "create",
      mode: "tdm",
      token: "signed",
    });
    await wait(() => a.state);
    const room = service.rooms.get(a.state.roomId);
    assert.equal(room.members.get("signed").difficulty, "hard");
    const guest = await connect(service, {
      kind: "join",
      action: "join",
      mode: "tdm",
      roomId: room.id,
      guest: true,
      stats: { kills: 999, deaths: 0, wins: 999 },
    });
    await wait(() => guest.state);
    assert.equal(reads, 1);
    const guestId = guest.identity.userId;
    assert.equal(room.members.get(guestId).difficulty, "easy");
    room.startBattle();
    await wait(() => a.state.phase === "battle");
    await wait(() => guest.state.phase === "battle");
    const actor = room.members.get(guestId).actorId,
      match = room.members.get(guestId).matchId;
    const observer = await connect(service, {
      kind: "browse",
      mode: "tdm",
      guest: true,
    });
    const dir = await wait(() =>
      observer.messages.find((m) => m.kind === "directory"),
    );
    assert.equal(dir.rooms[0].phase, "battle");
    assert.ok(dir.rooms[0].remaining <= 180);
    assert.equal(dir.rooms[0].captainName, "signed");
    observer.send({
      kind: "join",
      action: "join",
      mode: "tdm",
      roomId: room.id,
    });
    await wait(() => observer.state);
    const viewer = observer.identity.userId;
    assert.ok(room.spectators.has(viewer));
    observer.send({ kind: "start" });
    observer.send({ kind: "size", size: 4 });
    observer.send({ kind: "move", x: 1e9, y: 1e9 });
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(room.capacity, 8);
    assert.equal(room.members.size, 2);
    assert.ok(!JSON.stringify(observer.state).includes("resumeToken"));
    assert.ok(
      observer.state.members.every(
        (m) => !("difficulty" in m) && !("stats" in m),
      ),
    );
    // A full spectator queue must not prevent a playing human from reclaiming
    // their reserved actor. Disconnected watchers also retain queue capacity.
    for (let i = 1; i < 16; i++) room.spectate(`watch-${i}`, "Watcher");
    room.leave("watch-1", { reconnect: true });
    assert.equal(room.spectatorOccupancy, 16);
    assert.throws(() => room.spectate("overflow", "Overflow"), /queue is full/);
    room.spectate("watch-1", "Watcher");
    const token = guest.identity.resumeToken;
    guest.ws.terminate();
    await wait(() => !room.members.has(guestId));
    const resumed = await connect(service, {
      kind: "join",
      action: "join",
      mode: "tdm",
      roomId: room.id,
      guest: true,
      guestResume: token,
    });
    await wait(() => resumed.state);
    assert.equal(resumed.identity.userId, guestId);
    assert.equal(room.members.get(guestId).actorId, actor);
    assert.equal(room.members.get(guestId).matchId, match);
    assert.match(
      room.game.fighters.find((a) => a.id === actor).displayName,
      /Guest/,
    );
  } finally {
    await service.close();
  }
});
