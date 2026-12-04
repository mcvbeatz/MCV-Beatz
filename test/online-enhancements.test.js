import test from "node:test";
import assert from "node:assert/strict";
import { LobbyRoom } from "../src/lobby-room.js";
import { Combat, makeFighter } from "../src/combat.js";
import { createTurnpikeMap } from "../src/event-maps.js";
import { difficultyFromStats, assignDifficulty } from "../src/ai-difficulty.js";
import { MovementPrediction } from "../src/movement-prediction.js";
import { integrateMovement } from "../src/movement-physics.js";
import { samplePresentation } from "../src/network-presentation.js";
import { roomStatus } from "../src/lobby-status.js";
import { packGame, unpackGame } from "../src/multiplayer-protocol.js";
const stats = (kills, deaths, wins = 10) => ({
  kills,
  deaths,
  wins,
  losses: 0,
});
test("difficulty handles missing/new/negative K/D and balances mixed AI across teams without exposing stats", () => {
  for (const s of [null, {}, stats(100, 0, 0), stats(2, 10), stats(-5, 1)])
    assert.equal(difficultyFromStats(s), "easy");
  assert.equal(difficultyFromStats(stats(15, 10)), "normal");
  assert.equal(difficultyFromStats(stats(40, 10)), "hard");
  assert.equal(difficultyFromStats(stats(40, 0)), "hard");
  const r = new LobbyRoom("tdm");
  r.join("a", "a", "fire", {}, { stats: stats(1, 10) });
  r.join("b", "b", "water", {}, { stats: stats(40, 10) });
  r.startBattle();
  const bots = r.game.fighters.filter(
    (a) => ![...r.members.values()].some((m) => m.actorId === a.id),
  );
  assert.deepEqual(
    bots.filter((a) => a.team === 0).map((a) => a.aiDifficulty),
    bots.filter((a) => a.team === 1).map((a) => a.aiDifficulty),
  );
  assert.ok(bots.some((a) => a.aiDifficulty === "easy"));
  assert.ok(bots.some((a) => a.aiDifficulty === "hard"));
  const before = bots.map((a) => [a.hp, a.maxHp, a.attackCd, a.abilityCd]);
  assignDifficulty(r.game, r.members.values());
  assert.deepEqual(
    bots.map((a) => [a.hp, a.maxHp, a.attackCd, a.abilityCd]),
    before,
  );
  r.spectate("watch", "watch", "fire", {}, { stats: stats(999, 0) });
  assert.deepEqual(r.game.aiDifficultyCache.levels, ["easy", "hard"]);
  const snapshot = r.snapshot();
  assert.ok(
    snapshot.members.every((m) => !("difficulty" in m) && !("stats" in m)),
  );
  assert.equal(unpackGame(snapshot.game).aiDifficultyCache, undefined);
});
test("AI decision delay reuses steering without changing speed and leaves offline AI untouched", () => {
  const g = new Combat({ mode: "ffa", players: 2, mapId: "classic" });
  const a = g.fighters[1];
  Object.assign(a, makeFighter(a.id, "fire", 1, 350, 300));
  g.aiDifficultyCache = { levels: ["easy"] };
  a.aiDifficulty = "easy";
  a.aiSteeringCache = { x: 1, y: 0, next: 1 };
  a.x = 350;
  a.y = 300;
  const before = a.x;
  g.ai(a, 0.03);
  assert.equal(a.x - before, 4.5);
  const offline = new Combat({ mode: "ffa", players: 2 });
  offline.ai(offline.fighters[1], 0.03);
  assert.equal(offline.fighters[1].aiSteeringCache, undefined);
});
test("spectators cannot move, attack, change settings or claim match rewards; queue promotes FIFO", () => {
  const r = new LobbyRoom("ffa");
  r.capacity = 2;
  r.createLobby();
  r.join("a", "a");
  r.join("b", "b");
  r.startBattle();
  r.spectate("first", "first");
  r.spectate("second", "second");
  const before = JSON.stringify(packGame(r.game));
  for (const kind of [
    "move",
    "strike",
    "start",
    "team",
    "size",
    "profile",
    "reward",
    "resultsDone",
  ])
    r.command("first", { kind, x: 1, y: 1, size: 8, args: ["anything"] });
  assert.equal(JSON.stringify(packGame(r.game)), before);
  assert.equal(r.captain, "a");
  r.phase = "results";
  r.deadline = Infinity;
  r.command("a", { kind: "resultsDone" });
  r.leave("b");
  r.tick(0.03);
  assert.equal(r.phase, "lobby");
  assert.ok(r.members.has("first"));
  assert.ok(r.spectators.has("second"));
  assert.equal(r.capacity, 2);
  assert.equal(r.captain, "a");
  r.leave("a");
  assert.equal(r.captain, "first");
  assert.ok(r.members.has("second"));
});
test("early results dismissal creates a movable waiting scene, preserves other results and only captain restarts", () => {
  let now = 1000;
  const r = new LobbyRoom("tdm", { now: () => now });
  r.join("a", "a");
  r.join("b", "b");
  r.startBattle();
  r.game.finish(0, "test");
  r.game.celebrationRemaining = 0;
  now += 3000; // Finish the real-time ending before entering shared results.
  r.tick(0.03);
  assert.equal(r.phase, "results");
  const finished = r.game;
  const deadline = r.deadline;
  const id = r.members.get("a").matchId;
  r.command("a", { kind: "resultsDone" });
  const pos = r.waitingGame.fighters[0].x;
  r.command("a", { kind: "move", x: 1, y: 0 });
  r.tick(0.03);
  assert.ok(r.waitingGame.fighters[0].x > pos);
  assert.equal(r.game, finished);
  assert.equal(r.deadline, deadline);
  assert.equal(r.members.get("a").matchId, id);
  r.command("a", { kind: "start" });
  assert.equal(r.phase, "results");
  assert.ok(r.snapshot().waitingGame);
  r.command("b", { kind: "resultsDone" });
  r.tick(0.03);
  assert.equal(r.phase, "lobby");
  assert.equal(r.deadline, null);
  assert.equal(r.waitingGame, null);
  r.command("b", { kind: "start" });
  assert.equal(r.phase, "lobby");
  r.command("a", { kind: "start" });
  assert.equal(r.phase, "countdown");
});
test("rejoining a live round retains actor, match ID and statistics without granting spectators a player", () => {
  const r = new LobbyRoom("tdm");
  r.join("a", "a");
  r.join("b", "b");
  r.startBattle();
  const member = r.members.get("a");
  const id = member.actorId,
    match = member.matchId;
  r.game.fighters.find((a) => a.id === id).kills = 3;
  r.leave("a", { reconnect: true });
  r.spectate("a", "a");
  assert.equal(r.members.get("a").actorId, id);
  assert.equal(r.members.get("a").matchId, match);
  assert.equal(r.game.fighters.find((a) => a.id === id).kills, 3);
  r.spectate("stranger", "stranger");
  assert.ok(r.spectators.has("stranger"));
});
test("directory timer uses regulation clock, sudden death and unbounded modes accurately", () => {
  const r = new LobbyRoom("tdm");
  r.join("a", "a");
  r.startBattle();
  r.game.time = 73;
  assert.equal(roomStatus(r).remaining, 107);
  r.game.time = 180;
  assert.equal(roomStatus(r).status, "Sudden death");
  const z = new LobbyRoom("zombies");
  z.join("z", "z");
  z.startBattle();
  assert.equal(roomStatus(z).remaining, null);
  assert.equal(roomStatus(z).status, "In progress");
});
test("racing rail is continuous, blocks swept shortcuts, and allows sliding around the entire actual track", () => {
  const map = createTurnpikeMap();
  for (let s = 0; s < map.trackLength; s += 35) {
    const p = map.trackAt(s),
      a = { ...p };
    map.move(a, p.x - p.dy * 300, p.y + p.dx * 300);
    assert.ok(map.walkable(a));
    map.move(a, a.x + p.dx * 12, a.y + p.dy * 12);
    assert.ok(map.walkable(a));
  }
  assert.equal(map.walkable({ x: 1200, y: 1000 }), false);
  const a = { ...map.trackAt(100) };
  map.move(a, 1200, 500);
  assert.ok(map.walkable(a));
  assert.ok(Math.hypot(a.x - 1200, a.y - 500) > 50);
  assert.equal(
    map.lineClear(map.trackAt(0), map.trackAt(map.trackLength / 2)),
    false,
  );
});
test("flight, boosts, burst and knockback share bounded racing collisions with prediction", () => {
  for (const patch of [
    { boost: 2 },
    { burst: 1, burstX: 0, burstY: -1 },
    { knockY: -1200 },
    {},
  ]) {
    const g = new Combat({ mode: "turnpike" });
    g.countdown = 0;
    const a = g.player;
    Object.assign(a, patch);
    const p = new MovementPrediction();
    p.enabled = true;
    p.reconcile(g, [0, 0, 1, 0], "race", 0);
    p.setInput(0, -1);
    const copy = { ...a };
    for (let n = 0; n < 10; n++) {
      copy.boost = Math.max(0, copy.boost - 1 / 60);
      integrateMovement(g, copy, 0, -1, 1 / 60);
      copy.burst = Math.max(0, copy.burst - 1 / 60);
      p.advance(1 / 60, ((n + 1) * 1000) / 60);
      assert.ok(g.map.walkable(p.state));
    }
    assert.ok(Math.abs(copy.x - p.state.x) < 0.0001);
    assert.ok(Math.abs(copy.y - p.state.y) < 0.0001);
    assert.equal(a.x, g.player.x);
  }
});
test("confirmed forces advance a separate copy; fallback interpolation never reduces to raw snapshot steps", () => {
  const g = new Combat({ mode: "ffa", mapId: "classic", players: 2 });
  const a = g.player;
  a.x = 350;
  a.y = 300;
  a.knockX = 500;
  const p = new MovementPrediction();
  p.enabled = true;
  p.reconcile(g, [0, 0, 1, 0], "round", 0);
  p.setInput(0, 0);
  p.advance(0.016, 16);
  assert.ok(p.presentation().x > 350);
  assert.equal(a.x, 350);
  assert.equal(a.knockX, 500);
  a.prisonHp = 30;
  g.localPrediction = p;
  p.reconcile(g, [0, 0, 2, 0], "round", 100);
  g.presentationAt = 100;
  g.presentationFrom = new Map([[a.id, { ...a, x: 330, gaitDistance: 0 }]]);
  assert.equal(samplePresentation(g, 150).get(a.id).x, 340);
  a.teleportArrival = 0.2;
  assert.equal(samplePresentation(g, 150).get(a.id).x, 350);
});

test('mixed free-for-all lobbies distribute difficulty across independent rival teams',()=>{
 const r=new LobbyRoom('ffa');r.join('easy','easy','fire',{}, {stats:stats(0,10)});r.join('hard','hard','fire',{}, {stats:stats(50,10)});r.startBattle();
 const bots=r.game.fighters.filter(a=>![...r.members.values()].some(m=>m.actorId===a.id));
 assert.ok(bots.some(a=>a.aiDifficulty==='hard'));assert.ok(bots.some(a=>a.aiDifficulty==='easy'));
});
