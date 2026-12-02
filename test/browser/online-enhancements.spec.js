import { test, expect } from "@playwright/test";
import { createLobbyServer } from "../../server/index.js";
import { delayedLink } from "../../scripts/prediction-benchmark/link.js";
let service, link;
test.beforeAll(async () => {
  service = createLobbyServer({
    verifyUser: async (id) => ({ id, user_metadata: { username: id } }),
    loadPlayerStats: async () => ({
      kills: 30,
      deaths: 10,
      wins: 10,
      losses: 0,
    }),
  });
  await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
  link = await delayedLink(`ws://127.0.0.1:${service.server.address().port}`, {
    rtt: 80,
    jitter: 10,
    dropEvery: 17,
  });
});
test.afterAll(async () => {
  await link.close();
  await service.close();
});
async function open(page, mode, action = "create") {
  await page.route("**/app-config.json", (r) =>
    r.fulfill({ json: { multiplayerUrl: link.url } }),
  );
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
  });
  await page.goto("/");
  await page.waitForFunction(() => window.__app?.screen === "home");
  await page.evaluate(
    ({ mode, action }) =>
      __app.openLobby(mode, false, { action, view: "join" }),
    { mode, action },
  );
  if (action !== "browse") await page.waitForFunction(() => __app.lobby?.state);
}
for (const viewport of [
  { width: 390, height: 844 },
  { width: 1000, height: 700 },
])
  test(`active match spectator, queued promotion and independent results ${viewport.width}`, async ({
    browser,
  }) => {
    const contexts = await Promise.all(
      [1, 2, 3].map(() => browser.newContext({ viewport, hasTouch: true })),
    );
    const [a, b, c] = await Promise.all(contexts.map((x) => x.newPage()));
    const errors = [];
    for (const p of [a, b, c]) p.on("pageerror", (e) => errors.push(e.message));
    try {
      await open(a, "tdm");
      await open(b, "tdm", "auto");
      const id = await a.evaluate(() => __app.lobby.state.roomId);
      expect(await b.evaluate(() => __app.lobby.state.roomId)).toBe(id);
      const room = service.rooms.get(id);
      room.startBattle();
      room.game.ai = () => {};
      await a.waitForFunction(() => __app.lobby.state.phase === "battle");
      await open(c, "tdm", "browse");
      await expect(c.locator(`[data-join="${id}"]`)).toHaveText("Spectate");
      await expect(
        c
          .locator(".open-lobby")
          .filter({ has: c.locator(`[data-join="${id}"]`) }),
      ).toContainText("remaining");
      await c.locator(`[data-join="${id}"]`).click();
      await c.waitForFunction(() => __arena.game.spectating);
      const spectator = await c.evaluate(() => __app.lobby.userId);
      expect(room.spectators.has(spectator)).toBe(true);
      const before = room.game.player.hp;
      await c.evaluate(() => {
        __app.lobby.send({ kind: "strike" });
        __app.lobby.send({ kind: "size", size: 4 });
        __app.lobby.send({ kind: "move", x: 999, y: 999 });
      });
      await c.waitForTimeout(200);
      expect(room.game.player.hp).toBe(before);
      expect(room.capacity).toBe(8);
      await c.keyboard.down("d");
      await c.waitForTimeout(120);
      await c.keyboard.up("d");
      expect(await c.evaluate(() => __arena.game.spectatorFocus !== null)).toBe(
        true,
      );
      room.game.finish(0, "Browser verification");
      room.game.celebrationRemaining = 0;
      await expect(a.locator("#results-done-btn")).toHaveCount(0);
      await a.locator("[data-next]").click();
      await a.locator("[data-next]").click();
      await expect(a.locator("#overlay-play")).toBeEnabled();
      await expect(b.locator("#match-report")).toBeVisible();
      await expect(c.locator("#match-report")).toHaveCount(0);
      await a.locator("#overlay-play").click();
      await a.waitForFunction(() => __arena.game.lobby);
      await expect(b.locator("#match-report")).toBeVisible();
      expect(room.phase).toBe("results");
      await expect(a.locator("#last-results-btn")).toBeVisible();
      await a.locator("#last-results-btn").click();
      await expect(a.locator("#last-results-panel")).toBeVisible();
      await a.locator("[data-close-results]").click();
      await b.locator("[data-next]").click();
      await b.locator("[data-next]").click();
      await b.locator("#overlay-play").click();
      await c.waitForFunction(
        () => __app.lobby.state.phase === "lobby" && !__arena.game.spectating,
      );
      expect(room.members.size).toBe(3);
      expect(room.phase).toBe("lobby");
      await expect(a.locator("#lobby-controls [data-start]")).toBeEnabled();
      await c.waitForTimeout(300);
      expect(room.phase).toBe("lobby");
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map((x) => x.close()));
    }
  });
test("confirmed dash and knockback draw continuously for two clients with delayed/dropped snapshots", async ({
  browser,
}) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext();
  const a = await ca.newPage(),
    b = await cb.newPage();
  try {
    await open(a, "ffa");
    await open(b, "ffa", "auto");
    const room = service.rooms.get(
      await a.evaluate(() => __app.lobby.state.roomId),
    );
    room.startBattle();
    room.game.ai = () => {};
    room.game.map = null;
    room.game.mapId = "classic";
    room.game.player.x = 300;
    room.game.player.y = 350;
    await a.waitForFunction(() => __app.lobby.state.phase === "battle");
    await a.waitForTimeout(400);
    await a.evaluate(() => {
      window.samples = [];
      const draw = __arena.renderer.draw;
      __arena.renderer.draw = function (g, ...args) {
        samples.push({ x: g.player.x, y: g.player.y });
        return draw.call(this, g, ...args);
      };
    });
    Object.assign(room.game.player, { knockX: 600, knockY: 0 });
    await a.waitForTimeout(400);
    const samples = await a.evaluate(() => samples);
    expect(samples.length).toBeGreaterThan(8);
    expect(new Set(samples.map((p) => p.x.toFixed(3))).size).toBeGreaterThan(8);
    const health = room.game.player.hp;
    await a.evaluate(() =>
      __app.lobby.send({
        kind: "move",
        x: 0,
        y: 0,
        seq: 999999,
        position: { x: 9999, y: 9999 },
        hp: 9999,
      }),
    );
    await a.waitForTimeout(150);
    expect(room.game.player.hp).toBe(health);
    expect(room.game.player.x).toBeLessThan(889);
    const bx = await b.evaluate(
      () => __arena.game.fighters.find((f) => f.id === "player").x,
    );
    expect(Math.abs(bx - room.game.player.x)).toBeLessThan(20);
  } finally {
    await ca.close();
    await cb.close();
  }
});
