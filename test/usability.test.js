import test from "node:test";
import assert from "node:assert/strict";
import { viewportGeometry } from "../src/viewport.js";
import { cameraSpectating, updateRespawnCamera } from "../src/camera.js";
import { ProgressionStore } from "../src/progression-storage.js";
import { progressionNotice } from "../src/progression-status.js";
const cloud = () => ({
  auth: {
    getSession: async () => ({
      data: { session: { user: { id: "account" } } },
    }),
  },
  from() {
    return {
      select() {
        return this;
      },
      eq() {
        return this;
      },
      order() {
        return this;
      },
      range: async () => ({ data: [] }),
      maybeSingle: async () => ({ data: null }),
    };
  },
  rpc: async () => ({}),
});
test("viewport follows late visual rotation and toolbar changes without double rotation", () => {
  const v = viewportGeometry({
    width: 390,
    height: 844,
    visual: { width: 844, height: 390, scale: 1 },
    preference: "auto",
  });
  assert.deepEqual([v.width, v.height, v.angle], [844, 390, 0]);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [390, 760],
    [844, 340],
  ]) {
    const r = viewportGeometry({ width, height, preference: "auto" });
    assert.equal(r.width, width);
    assert.equal(r.height, height);
    assert.equal(r.angle, 0);
  }
  const forced = viewportGeometry({
    width: 390,
    height: 844,
    preference: "landscape",
  });
  assert.equal(forced.angle, 90);
  assert.equal(forced.width, 844);
  const zoom = viewportGeometry({
    width: 390,
    height: 844,
    visual: { width: 195, height: 422, scale: 2 },
    preference: "auto",
  });
  assert.equal(zoom.width, 390);
});
test("camera-only eligibility excludes ghosts, living actors and lobbies; camera movement is bounded and leaves corpses untouched", () => {
  const g = {
    player: { x: 500, y: 350, alive: false, ghost: false, respawnAt: 20 },
    time: 1,
    mode: "tdm",
  };
  const original = { ...g.player };
  assert.ok(cameraSpectating(g));
  for (let i = 0; i < 500; i++) updateRespawnCamera(g, 0.03, { x: 1, y: 1 });
  assert.deepEqual(g.player, original);
  assert.deepEqual(g.spectatorFocus, { x: 929, y: 630 });
  g.player.ghost = true;
  updateRespawnCamera(g, 0.03, { x: 1, y: 0 });
  assert.equal(g.spectatorFocus, null);
  g.player.ghost = false;
  g.spectating = true;
  g.finished = true;
  assert.ok(cameraSpectating(g));
  g.lobby = true;
  assert.equal(cameraSpectating(g), false);
  g.lobby = false;
  g.player.alive = true;
  updateRespawnCamera(g, 0.03, { x: 1, y: 0 });
  assert.equal(g.spectatorFocus, null);
});
test("successful cloud/device sync hides UI; unavailable cloud and failed device backup remain actionable", async () => {
  const storage = { getItem: () => null, setItem: () => {} };
  const s = new ProgressionStore("account", storage);
  assert.ok(progressionNotice(s).retrySync);
  await s.sync(cloud());
  assert.equal(s.syncState, "synced");
  assert.deepEqual(progressionNotice(s), {
    message: "",
    retrySync: false,
    retryDevice: false,
  });
  storage.setItem = () => {
    throw Error("full");
  };
  await s.sync(cloud());
  assert.equal(s.syncState, "synced");
  assert.equal(progressionNotice(s).retrySync, false);
  assert.ok(progressionNotice(s).retryDevice);
  assert.match(progressionNotice(s).message, /Cloud progress is saved/);
  await s.sync(null);
  assert.equal(s.syncState, "unavailable");
  assert.ok(progressionNotice(s).retrySync);
  assert.match(progressionNotice(s).message, /not safely backed up/);
  storage.setItem = () => {};
  s.persist();
  await s.sync(cloud());
  assert.equal(progressionNotice(s).message, "");
  const bad = cloud();
  bad.from = () => {
    throw Error("offline");
  };
  await s.sync(bad);
  assert.equal(s.syncState, "error");
  assert.match(
    progressionNotice(s).message,
    /saved on this device but not yet synchronized/,
  );
});

test("auto orientation never rotates the app when an on-screen keyboard shortens the viewport", () => {
  const v = viewportGeometry({
    width: 390,
    height: 844,
    visual: { width: 390, height: 300, scale: 1 },
    preference: "auto",
    editing: true,
  });
  assert.equal(v.angle, 0);
  assert.equal(v.landscape, false);
  assert.equal(v.width, 390);
  assert.equal(v.height, 300);
});
