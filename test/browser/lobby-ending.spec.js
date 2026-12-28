import { test, expect } from "@playwright/test";
import { createLobbyServer } from "../../server/index.js";
import { delayedLink } from "../../scripts/prediction-benchmark/link.js";
import { signedTestAccount } from "./local-lobby-service.js";
import { mkdir } from "node:fs/promises";
const shots =
  process.env.SCREENSHOT_DIR || "test-results/lobby-ending-screenshots";
let service, link;
test.beforeAll(async () => {
  service = createLobbyServer({
    verifyUser: async (id) => ({ id, user_metadata: { username: id } }),
  });
  await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
  link = await delayedLink(`ws://127.0.0.1:${service.server.address().port}`, {
    rtt: 80,
    jitter: 10,
    stallEvery: 13,
    dropEvery: 17,
  });
  await mkdir(shots, { recursive: true });
});
test.afterAll(async () => {
  await link.close();
  await service.close();
});
async function ready(page, width = 390, height = 844, orientation = "auto") {
  await page.setViewportSize({ width, height });
  await page.route("**/app-config.json", (r) =>
    r.fulfill({ json: { multiplayerUrl: link.url } }),
  );
  await page.addInitScript((orientation) => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation, music: 0, sfx: 0 }),
    );
  }, orientation);
  await page.goto("/");
  await page.waitForFunction(() => window.__app?.screen === "home");
}
for (const [width, height, orientation] of [
  [390, 844, "auto"],
  [844, 390, "auto"],
  [390, 844, "landscape"],
]) {
  test(`lobby showcase selects without leaving room ${width} ${orientation}`, async ({
    page,
  }) => {
    await ready(page, width, height, orientation);
    await page.evaluate(() =>
      __app.openLobby("tdm", false, { action: "create" }),
    );
    await page.waitForFunction(() => __app.lobby?.state);
    const room = await page.evaluate(() => __app.lobby.state.roomId);
    await page.locator("[data-lobby-tab=elemental]").click();
    const dialog = page.locator(".lobby-element-dialog");
    await expect(dialog).toBeVisible();
    await page.evaluate(() => {
      window.pickerClicks = 0;
      __app.sound.menuClick = () => pickerClicks++;
    });
    await dialog.locator("[data-choice=dark]").click();
    expect(await page.evaluate(() => pickerClicks)).toBe(1);
    await expect(dialog.locator(".setup-ability")).toHaveCount(3);
    await expect(dialog.locator(".setup-passive")).not.toHaveAttribute(
      "open",
      "",
    );
    await dialog.locator(".setup-passive summary").click();
    await expect(dialog.locator(".setup-passive")).toHaveAttribute("open", "");
    await expect(dialog.locator("[data-confirm]")).toBeInViewport();
    expect(
      await dialog.evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: `${shots}/lobby-element-${width}-${orientation}.png`,
    });
    await dialog.locator(".comparison-row").last().scrollIntoViewIfNeeded();
    await expect(dialog.locator(".comparison-row").last()).toBeInViewport();
    await expect(dialog.locator("[data-confirm]")).toBeInViewport();
    await page.screenshot({
      path: `${shots}/lobby-element-${width}-${orientation}-lower.png`,
    });
    await dialog.locator("[data-confirm]").click();
    await expect
      .poll(() => page.evaluate(() => __arena.game.player.element))
      .toBe("dark");
    expect(await page.evaluate(() => __app.lobby.state.roomId)).toBe(room);
    await page.locator("[data-lobby-tab=elemental]").click();
    await dialog.locator("[data-choice=water]").click();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => __arena.game.player.element)).toBe("dark");
  });
}
test("cosmetics open as categories and retain locked preview rules", async ({
  page,
}) => {
  await ready(page);
  await signedTestAccount(page);
  await page.evaluate(() => __app.openProgress("cosmetics"));
  await expect(page.locator(".account-identity .progress-profile canvas")).toBeVisible();
  await expect(page.locator(".account-identity .progress-profile small")).toHaveCount(0);
  await expect(page.locator("[data-favorite]")).toBeVisible();
  await expect(page.locator(".cosmetic-card")).toHaveCount(0);
  expect(await page.locator("[data-cosmetic-group]").evaluateAll(nodes => nodes.map(n=>n.dataset.cosmeticGroup))).toEqual(["aura","attack","materials","all"]);
  await page
    .locator(".cosmetic-groups")
    .screenshot({ path: `${shots}/cosmetic-groups.png` });
  await page.locator("[data-cosmetic-group=materials]").click();
  const picker = page.locator("[data-material-element]");
  await expect(picker).toHaveCount(1);
  await picker.selectOption("fire");
  await expect(page.locator("[data-material-region]")).toHaveText(["Outer Flame","Inner Flame"]);
  await picker.selectOption("light");
  await expect(page.locator("[data-material-region]")).toHaveText(["Hair","Skin","Trim"]);
  await page.locator("[data-cosmetic-categories]").click();
  for (const slot of ["aura", "attack"]) {
    await page.locator(`[data-cosmetic-group=${slot}]`).click();
    expect(
      await page
        .locator(".cosmetic-card")
        .evaluateAll((ns) =>
          ns.every((n) => n.dataset.slot === ns[0].dataset.slot),
        ),
    ).toBe(true);
    await page.locator(".cosmetic-card [data-preview]").first().click();
    await expect(page.locator(".cosmetic-detail [data-equip]")).toBeDisabled();
    await page.locator("[data-cosmetic-categories]").click();
  }
});
test("offline ending slows rendered time, freezes combat and precedes the original victory pose", async ({
  page,
}) => {
  await ready(page, 844, 390);
  await page.evaluate(() => __app.chooseMode("gauntlet"));
  await page.locator("#begin-btn").click();
  await page.evaluate(() => {
    const g = __arena.game;
    g.ai = () => {};
    g.player.vx = 100;
    const renderer = __arena.renderer,
      draw = renderer.draw.bind(renderer);
    window.endingSamples = [];
    renderer.draw = (scene, ...args) => {
      if (scene.endingVisual) {
        endingSamples.push({
          at: performance.now(),
          time: scene.time,
          x: scene.player.x,
        });
        if (endingSamples.length > 200) endingSamples.shift();
      }
      return draw(scene, ...args);
    };
    g.finish(g.player.team, "Test final victory");
  });
  const before = await page.evaluate(() => ({
    time: __arena.game.time,
    scores: __arena.game.scores,
    stats: __arena.game.matchStats,
    id: __arena.game.matchEnding.id,
  }));
  await expect
    .poll(() => page.evaluate(() => endingSamples.length))
    .toBeGreaterThan(3);
  await page.waitForTimeout(700);
  const samples = await page.evaluate(() => endingSamples);
  const a = samples[0],
    b = samples.at(-1);
  expect((b.time - a.time) / ((b.at - a.at) / 1000)).toBeCloseTo(0.18, 1);
  await expect(page.locator("#game-overlay")).toBeHidden();
  expect(await page.evaluate(() => __arena.game.celebrationRemaining)).toBe(4);
  await page.screenshot({ path: `${shots}/ending-slow-motion.png` });
  expect(
    await page.evaluate(() => ({
      time: __arena.game.time,
      scores: __arena.game.scores,
      stats: __arena.game.matchStats,
      id: __arena.game.matchEnding.id,
    })),
  ).toEqual(before);
  await expect
    .poll(() => page.evaluate(() => __arena.game.celebrationElapsed))
    .toBeGreaterThan(0);
  await expect(page.locator("#game-overlay")).toBeHidden();
  await expect(page.locator("#game-overlay")).toBeVisible({ timeout: 6000 });
});
test("two players and spectator share ending deadline across jitter, resync and a delayed update", async ({
  browser,
}) => {
  test.setTimeout(60000);
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  const [a, b, c] = await Promise.all(contexts.map((x) => x.newPage()));
  try {
    for (const p of [a, b, c]) await ready(p, 844, 390);
    await a.evaluate(() => __app.openLobby("tdm", false, { action: "create" }));
    await a.waitForFunction(() => __app.lobby?.state);
    const id = await a.evaluate(() => __app.lobby.state.roomId);
    await b.evaluate(
      (id) => __app.openLobby("tdm", false, { action: "join", roomId: id }),
      id,
    );
    await b.waitForFunction(() => __app.lobby?.state);
    const room = service.rooms.get(id);
    room.startBattle();
    room.game.ai = () => {};
    await a.waitForFunction(() => __app.lobby.state.phase === "battle");
    await c.evaluate(
      (id) => __app.openLobby("tdm", false, { action: "join", roomId: id }),
      id,
    );
    await c.waitForFunction(() => __arena.game.spectating);
    room.game.finish(0, "Final synchronized result");
    const deadline = room.game.matchEnding.end;
    for (const p of [a, b, c])
      await p.waitForFunction(() => __arena.game.matchEnding);
    for (const p of [a, b, c])
      expect(await p.evaluate(() => __arena.game.matchEnding.end)).toBe(
        deadline,
      );
    await b.evaluate(() => {
      window.savedState = structuredClone(__app.lobby.state);
    });
    const scores = [...room.game.scores],
      hp = room.game.fighters.map((f) => f.hp);
    for (const p of [a, b, c])
      await p.evaluate(() => __app.lobby.send({ kind: "strike" }));
    await a.waitForTimeout(Math.max(0, deadline - Date.now() + 100));
    await b.evaluate(() => __app.lobby.receive(savedState));
    expect(
      await b.evaluate(
        async () =>
          !(await import("/src/match-ending.js")).endingActive(__arena.game),
      ),
    ).toBe(true);
    expect(room.game.scores).toEqual(scores);
    expect(room.game.fighters.map((f) => f.hp)).toEqual(hp);
    await expect.poll(() => room.phase, { timeout: 6000 }).toBe("results");
    await expect(a.locator("#match-report")).toBeVisible();
    await expect(b.locator("#match-report")).toBeVisible();
    await expect(c.locator("#match-report")).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
