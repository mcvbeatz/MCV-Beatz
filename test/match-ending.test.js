import test from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat.js";
import { updateGridiron } from "../src/event-modes.js";
import { LobbyRoom } from "../src/lobby-room.js";
import {
  endingActive,
  endingScene,
  celebrationDelta,
} from "../src/match-ending.js";
import {
  packGame,
  unpackGame,
  SnapshotGraph,
} from "../src/multiplayer-protocol.js";
import { musicScene } from "../src/music-catalog.js";
import { MatchEndingAudio } from "../src/match-ending-audio.js";

test("winner locks once; ending is three wall-clock seconds without combat or animation-state mutations", () => {
  let now = 100;
  const r = new LobbyRoom("tdm", { now: () => now });
  r.join("a", "a");
  r.join("b", "b");
  r.startBattle();
  const g = r.game;
  g.player.vx = 120;
  g.player.swing = 0.22;
  g.finish(0, "final");
  const id = g.matchEnding.id;
  const before = JSON.stringify({
    time: g.time,
    scores: g.scores,
    stats: g.matchStats,
    actors: g.fighters,
  });
  assert.equal(endingActive(g), true);
  assert.equal(musicScene("battle", g), "battle");
  for (let i = 0; i < 30; i++) {
    now += 99;
    r.command("a", { kind: "strike" });
    r.command("a", { kind: "utility", args: [true] });
    r.tick(0.099);
    const scene = endingScene(g);
    assert.ok(scene);
    assert.notEqual(scene, g);
    assert.equal(scene.player.victory, false);
    assert.equal(g.celebrationRemaining, 4);
  }
  assert.equal(
    JSON.stringify({
      time: g.time,
      scores: g.scores,
      stats: g.matchStats,
      actors: g.fighters,
    }),
    before,
  );
  g.finish(1, "attempted replacement");
  assert.equal(g.winnerTeam, 0);
  assert.equal(g.matchEnding.id, id);
  now = 3100;
  assert.equal(endingActive(g), false);
  assert.equal(endingScene(g), null);
  assert.equal(musicScene("battle", g), "victory");
  r.tick(0.1);
  assert.equal(g.celebrationRemaining, 4);
  now += 4000;
  r.tick(4);
  assert.equal(r.phase, "results");
  assert.equal(r.deadline, now + 30000);
});
test("late reconstructed snapshots preserve the deadline and cannot restart the ending", () => {
  const g = new Combat();
  g.matchClock = () => 1000;
  g.finish(0, "final");
  const graph = new SnapshotGraph();
  const late = unpackGame(packGame(g, graph));
  late.matchClock = () => 3500;
  assert.equal(endingActive(late), true);
  assert.equal(celebrationDelta(late, 1), 0);
  assert.ok(endingScene(late).time > g.time);
  late.matchClock = () => 5000;
  assert.equal(endingActive(late), false);
  assert.equal(celebrationDelta(late, 2), 1);
  const again = unpackGame(packGame(g, graph), late);
  again.matchClock = () => 6000;
  assert.equal(endingActive(again), false);
  assert.equal(again.matchEnding.end, 4000);
});
test("draws, touchdowns and wave intermissions do not create a final-victory sequence", () => {
  const draw = new Combat();
  draw.finish(null, "draw");
  assert.equal(draw.matchEnding, undefined);
  for (const mode of ["gridiron", "gauntlet", "gauntlet-team"]) {
    const g = new Combat({ mode });
    if (mode === "gridiron") {
      Object.assign(g.player, { x: g.player.team === 0 ? 1500 : 250, y: 500 });
      g.ball.carrier = g.player.id;
      updateGridiron(g);
      assert.ok(g.gridCelebration);
    } else {
      for (const a of [...g.fighters])
        if (a.team === 1) g.fell(a, { killer: g.player });
      g.checkMatchEnd();
      assert.ok(g.intermission);
    }
    assert.equal(endingActive(g), false);
    assert.equal(g.matchEnding, undefined);
  }
});
test("racing and dungeon music continue through ending and results", () => {
  for (const mode of ["turnpike", "dungeon"]) {
    const g = new Combat({ mode });
    let now = 0;
    g.matchClock = () => now;
    g.finish(0, "final");
    assert.equal(musicScene("battle", g), mode);
    now = 8000;
    assert.equal(musicScene("battle", g), mode);
  }
});
test("spectators and reconnects share the immutable end timestamp", () => {
  let now = 1000;
  const r = new LobbyRoom("tdm", { now: () => now });
  r.join("a", "a");
  r.join("b", "b");
  r.startBattle();
  r.game.finish(0, "final");
  const end = r.game.matchEnding.end;
  now += 1500;
  r.spectate("watch", "Watcher");
  assert.equal(unpackGame(r.snapshot().game).matchEnding.end, end);
  r.leave("b", { reserve: true });
  r.spectate("b", "b");
  assert.equal(r.game.matchEnding.end, end);
  assert.equal(r.phase, "battle");
});
test("audio plays once at normal speed, seeks delayed arrivals, and skips expired/replayed cues", async () => {
  const memory = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => memory.get(k),
    setItem: (k, v) => memory.set(k, v),
  };
  globalThis.document = { hidden: false };
  const sources = [];
  const ctx = {
    state: "running",
    destination: {},
    createGain: () => ({ gain: { value: 0 }, connect() {} }),
    createBufferSource() {
      const s = {
        playbackRate: { value: 0 },
        connect() {},
        start(...a) {
          this.args = a;
        },
        stop() {},
      };
      sources.push(s);
      return s;
    },
  };
  const cue = new MatchEndingAudio(ctx, { sfx: 1 });
  cue.ready = Promise.resolve({ duration: 3 });
  let now = 1500;
  const g = {
    finished: true,
    matchClock: () => now,
    matchEnding: { id: "test", start: 1000, end: 4000 },
  };
  cue.tick(g, true);
  cue.tick(g, true);
  await Promise.resolve();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].playbackRate.value, 1);
  assert.deepEqual(sources[0].args, [0, 0.5, 2.5]);
  const rejoin = new MatchEndingAudio(ctx, { sfx: 1 });
  rejoin.ready = cue.ready;
  rejoin.tick(g, true);
  await Promise.resolve();
  assert.equal(sources.length, 1);
  now = 5000;
  g.matchEnding.id = "expired";
  cue.tick(g, true);
  await Promise.resolve();
  assert.equal(sources.length, 1);
  delete globalThis.document;
  delete globalThis.sessionStorage;
});
