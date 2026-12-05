import { join } from "node:path";
import { tmpdir } from "node:os";
const reviewDir =
  process.env.FUSION_REVIEW_DIR || join(tmpdir(), "fusion-usability-review");
import { test, expect } from "@playwright/test";
import { createLobbyServer } from "../../server/index.js";
import { signedTestAccount } from "./local-lobby-service.js";
let service;
test.beforeAll(async () => {
  service = createLobbyServer({
    verifyUser: async (id) => ({ id, user_metadata: { username: id } }),
  });
  await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
});
test.afterAll(async () => service.close());
async function ready(
  p,
  { width = 390, height = 844, layout = "standard" } = {},
) {
  await p.setViewportSize({ width, height });
  await p.route("**/app-config.json", (r) =>
    r.fulfill({
      json: {
        multiplayerUrl: `ws://127.0.0.1:${service.server.address().port}`,
      },
    }),
  );
  await p.addInitScript((layout) => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({
        orientation: "auto",
        abilityLayout: layout,
        music: 0,
        sfx: 0,
      }),
    );
  }, layout);
  await p.goto("/");
  await p.waitForFunction(() => window.__app?.screen === "home");
}
async function touch(p, ms = 600) {
  const r = await p.locator("#joystick").boundingBox();
  const c = await p.context().newCDPSession(p);
  const point = { x: r.x + r.width * 0.8, y: r.y + r.height * 0.5 };
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await p.waitForTimeout(ms);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
}
const rect = async (p, selector) =>
  p.locator(selector).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return {
      x: r.x,
      y: r.y,
      w: r.width,
      h: r.height,
      right: r.right,
      bottom: r.bottom,
    };
  });
// Landscape mockups intentionally draw arena art behind controls. Protect the
// camera focus area; portrait still reserves a separate physical canvas region.
async function protectedField(p) {
  return p.locator("#game").evaluate((e) => {
    const r = e.getBoundingClientRect(),
      g = e.battleLayout;
    const f =
      g && !g.portrait
        ? g.focus
        : { x: 0, y: 0, width: r.width, height: r.height };
    return {
      x: r.x + f.x,
      y: r.y + f.y,
      right: r.x + f.x + f.width,
      bottom: r.y + f.y + f.height,
    };
  });
}
function overlap(a, b) {
  return (
    a.x < b.right - 1 &&
    a.right > b.x + 1 &&
    a.y < b.bottom - 1 &&
    a.bottom > b.y + 1
  );
}
test("account identity, favorite, typed sync visibility, accurate contextual cosmetics and ownership", async ({
  page: p,
}) => {
  await ready(p);
  await signedTestAccount(p);
  await p.evaluate(async () => {
    __app.account.client.auth.updateUser = async () => ({});
    const c = (await import("/src/rewards.js")).cosmeticCatalog();
    const store = __app.progressionStore();
    for (const slot of ["aura", "frame", "badge", "title", "decoration"]) {
      const item = c.find((x) => x.slot === slot);
      store.save.earned.unlocks[item.id] = new Date().toISOString();
    }
    store.rebuild();
    store.persist();
    store.syncState = "synced";
    store.deviceState = "ok";
    await __app.show("account");
  });
  const identity = await rect(p, ".account-identity"),
    nav = await rect(p, ".progress-tabs");
  expect(identity.bottom).toBeLessThanOrEqual(nav.y);
  await expect(p.locator("[data-sync]")).toHaveCount(0);
  await expect(p.locator(".progress-storage")).toHaveCount(0);
  await p.locator("[data-favorite]").click();
  await p.locator('[data-default="water"]').click();
  await expect(p.locator(".default-picker [role=status]")).toHaveText(
    "Favorite Elemental saved.",
  );
  await p.locator(".default-picker [data-close]").click();
  await expect(p.locator(".account-profile-actions")).toContainText("Water");
  await p.screenshot({ path: join(reviewDir, "account.png") });
  for (const tab of ["records", "mastery", "achievements", "cosmetics"]) {
    await p.locator(`[data-tab="${tab}"]`).click();
    await expect(p.locator(".account-identity")).toContainText("Water");
  }
  await expect(p.locator(".cosmetic-card")).toHaveCount(0);
  for (const slot of ["aura", "frame", "badge", "title", "decoration"]) {
    await p.locator(`[data-cosmetic-group="${slot}"]`).click();
    const card = p.locator(`.cosmetic-card[data-slot="${slot}"]`).first();
    await expect(card.locator(".progress-profile canvas")).toHaveCount(1);
    const selector = {
      aura: ".has-aura",
      frame: ".has-frame",
      badge: ".profile-badge",
      title: ".profile-title",
      decoration: ".profile-orbit",
    }[slot];
    await expect(card.locator(selector)).toHaveCount(1);
    await card.locator("[data-preview]").click();
    await expect(p.locator(".cosmetic-detail")).toContainText(
      "Currently equipped",
    );
    if (slot === "aura" || slot === "decoration") {
      await p.locator(".cosmetic-detail").scrollIntoViewIfNeeded();
      await p.screenshot({
        path: join(reviewDir, `cosmetic-${slot}.png`),
      });
    }
    await p.locator(".cosmetic-detail [data-equip]").click();
    await expect(p.locator(".cosmetic-detail .cosmetic-state")).toHaveText(
      "Equipped",
    );
    await p.locator(".cosmetic-detail [data-equip]").click();
    await expect(p.locator(".cosmetic-detail .cosmetic-state")).toHaveText(
      "Unlocked",
    );
    await p.locator("[data-cosmetic-categories]").click();
  }
  await p.locator('[data-cosmetic-group="all"]').click();
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    const sizes = await p
      .locator(".cosmetic-card-preview .progress-profile")
      .evaluateAll((es) => es.map((e) => e.scrollWidth - e.clientWidth));
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1);
  }
  const locked = p.locator(".cosmetic-card.locked").first();
  await locked.locator("[data-preview]").click();
  await expect(p.locator(".cosmetic-detail [data-equip]")).toBeDisabled();
  await p.setViewportSize({ width: 1100, height: 750 });
  await p.locator("[data-close-preview]").click();
  await p.locator(".cosmetics-grid").scrollIntoViewIfNeeded();
  await p.screenshot({ path: join(reviewDir, "cosmetics.png") });
  await p.evaluate(() => {
    const s = __app.progressionStore();
    s.syncState = "error";
    __app.openProgress("cosmetics");
  });
  await expect(p.locator("[data-sync]")).toBeVisible();
  await expect(p.locator(".progress-storage")).toContainText(
    "not yet synchronized",
  );
});
test("repeated rotation, portrait thumb stability, cluster field clearance and touch coordinates", async ({
  page: p,
}) => {
  await ready(p);
  await p.evaluate(() => __app.chooseMode("gauntlet"));
  await p.locator('[data-element="light"]').click();
  await p.locator("#begin-btn").click();
  await p.waitForTimeout(500);
  const originalStick = await rect(p, "#joystick");
  await p.screenshot({
    path: join(reviewDir, "portrait-standard.png"),
  });
  const canvas = await rect(p, "#game");
  const abilities = await p
    .locator(".skill-controls > .ability:visible")
    .evaluateAll((es) =>
      es.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
      }),
    );
  for (const a of abilities) {
    expect(a.x).toBeGreaterThanOrEqual(originalStick.right);
    expect(overlap(canvas, a)).toBe(false);
  }
  await p.locator("#pause-btn").click();
  await p.locator("#battle-ability-layout-setting").selectOption("cluster");
  await p.locator("[data-resume]").click();
  expect(await rect(p, "#joystick")).toEqual(originalStick);
  await p.screenshot({
    path: join(reviewDir, "portrait-cluster.png"),
  });
  const gameBefore = await p.evaluate(
    () => __arena.game.seed || __arena.game.mode,
  );
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [932, 430],
    [430, 932],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    const root = await rect(p, "#orientation-root");
    expect(root.w).toBeCloseTo(width, 0);
    expect(root.h).toBeCloseTo(height, 0);
    const field = await rect(p, "#game");
    expect(field.w).toBeGreaterThan(width > height ? 400 : 300);
    expect(field.h).toBeGreaterThan(150);
    const buttons = await p
      .locator(".skill-controls > .ability:visible,#joystick,#attack-btn")
      .evaluateAll((es) =>
        es.map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        }),
      );
    const clear = await protectedField(p);
    for (const r of buttons) expect(overlap(clear, r)).toBe(false);
    await p.evaluate(() => {
      __arena.game.countdown = 0;
      __arena.game.ai = () => {};
    });
    const before = await p.evaluate(() => __arena.game.player.x);
    await touch(p);
    expect(await p.evaluate(() => __arena.game.player.x)).not.toBe(before);
    const point = await p.evaluate(async () => {
      const el = document.getElementById("game"),
        r = el.getBoundingClientRect(),
        v = __arena.renderer.view;
      const local = { x: r.width / 2, y: r.height / 2 };
      const world = __arena.renderer.worldPoint(local.x, local.y);
      return [
        world.x * v.scale + v.tx,
        local.x,
        world.y * v.scale + v.ty,
        local.y,
      ];
    });
    expect(point[0]).toBeCloseTo(point[1], 6);
    expect(point[2]).toBeCloseTo(point[3], 6);
  }
  expect(
    await p.evaluate(() => __arena.game.seed || __arena.game.mode),
  ).toEqual(gameBefore);
  await p.screenshot({
    path: join(reviewDir, "landscape-cluster.png"),
  });
  // Late visual-viewport update without window.resize reproduces Safari's separate event path.
  await p.evaluate(() => {
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: window.visualViewport,
    });
    const v = window.visualViewport;
    Object.defineProperty(v, "width", { configurable: true, value: 800 });
    Object.defineProperty(v, "height", { configurable: true, value: 350 });
    v.dispatchEvent(new Event("resize"));
  });
  await expect
    .poll(async () => (await rect(p, "#orientation-root")).w)
    .toBe(800);
});
test("held spectator joystick survives snapshots, dead movement is camera-only, and results return is independent", async ({
  browser,
}) => {
  const contexts = await Promise.all(
    [1, 2, 3].map(() => browser.newContext({ hasTouch: true })),
  );
  const [a, b, c] = await Promise.all(contexts.map((x) => x.newPage()));
  try {
    for (const p of [a, b, c]) await ready(p);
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
    await c.evaluate(
      (id) => __app.openLobby("tdm", false, { action: "join", roomId: id }),
      id,
    );
    await c.waitForFunction(() => __arena.game.spectating);
    await c.waitForTimeout(500);
    await expect(c.locator("#skill-switcher")).toHaveText("SPECTATING");
    const actors = room.game.fighters.map((x) => [x.x, x.y]);
    const start = await c.evaluate(() => __arena.game.spectatorFocus.x);
    await touch(c, 650);
    expect(
      await c.evaluate(() => __arena.game.spectatorFocus.x),
    ).toBeGreaterThan(start + 100);
    expect(room.game.fighters.map((x) => [x.x, x.y])).toEqual(actors);
    await c.screenshot({
      path: join(reviewDir, "spectating.png"),
    });
    await c.setViewportSize({ width: 844, height: 390 });
    await c.waitForTimeout(350);
    const old = await c.evaluate(() => __arena.game.spectatorFocus.x);
    await c.keyboard.down("a");
    await c.waitForTimeout(300);
    await c.keyboard.up("a");
    expect(await c.evaluate(() => __arena.game.spectatorFocus.x)).toBeLessThan(
      old,
    );
    const localId = await a.evaluate(() => __arena.game.player.id),
      actor = room.game.fighters.find((x) => x.id === localId);
    actor.alive = false;
    actor.hp = 0;
    actor.respawnAt = room.game.time + 30;
    await expect(a.locator("#skill-switcher")).toHaveText("SPECTATING");
    const corpse = [actor.x, actor.y, actor.respawnAt];
    await touch(a, 500);
    expect([actor.x, actor.y, actor.respawnAt]).toEqual(corpse);
    actor.alive = true;
    actor.hp = actor.maxHp;
    delete actor.respawnAt;
    await expect(a.locator(".spectating-indicator")).toHaveCount(0);
    await expect
      .poll(() => a.evaluate(() => __arena.game.spectatorFocus))
      .toBeNull();
    room.game.finish(0, "Results UI verification");
    room.game.celebrationRemaining = 0;
    await expect(a.locator("#match-report")).toBeVisible();
    await expect(a.locator("#results-done-btn")).toHaveCount(0);
    for (let i = 0; i < 2; i++) await a.locator("[data-next]").click();
    await expect(a.locator("#overlay-play")).toBeEnabled();
    await expect(a.locator("#overlay-play")).toContainText("Return to Lobby");
    await a.locator("#overlay-play").scrollIntoViewIfNeeded();
    await a.screenshot({ path: join(reviewDir, "results.png") });
    const deadline = room.deadline;
    const before = await a.evaluate(
      () => __app.progressionStore().save.matches.length,
    );
    await a.evaluate(() => {
      window.originalSend = __app.lobby.send;
      __app.lobby.send = function (m) {
        return m.kind === "resultsDone" ? false : originalSend.call(this, m);
      };
    });
    await a.locator("#overlay-play").click();
    await expect(a.locator("#results-sync")).toContainText(
      "Connection unavailable",
    );
    await a.evaluate(() => (__app.lobby.send = originalSend));
    await a.locator("#overlay-play").click();
    await a.waitForFunction(() => __arena.game.lobby);
    expect(room.deadline).toBe(deadline);
    await expect(b.locator("#match-report")).toBeVisible();
    expect(
      await a.evaluate(() => __app.progressionStore().save.matches.length),
    ).toBe(before);
    await expect(a.locator(".spectating-indicator")).toHaveCount(0);
    await a.locator("#last-results-btn").click();
    await expect(a.locator("[data-close-results]")).toBeVisible();
    await a.locator("[data-close-results]").click();
  } finally {
    await Promise.all(contexts.map((x) => x.close()));
  }
});

test("extra Zombie abilities reserve canvas space, lobby layout ignores Ability Layout, and favorite survives reload", async ({
  page: p,
}) => {
  await ready(p);
  await signedTestAccount(p);
  await p.evaluate(() => {
    __app.account.client.auth.updateUser = async () => ({});
    __app.show("account");
  });
  await p.locator("[data-favorite]").click();
  await p.locator('[data-default="earth"]').click();
  await expect(p.locator(".default-picker [role=status]")).toHaveText(
    "Favorite Elemental saved.",
  );
  await p.reload();
  await p.waitForFunction(() => window.__app?.screen === "home");
  await signedTestAccount(p);
  await p.evaluate(() => __app.show("account"));
  await expect(p.locator(".account-profile-actions")).toContainText("Earth");
  await p.evaluate(() => __app.openLobby("tdm", false, { action: "create" }));
  await p.waitForFunction(() => __arena.game.lobby);
  await p.waitForTimeout(400);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    const before = await rect(p, "#joystick"),
      buttons = await rect(p, "#lobby-controls");
    await p.locator("#pause-btn").click();
    await p.locator("#battle-ability-layout-setting").selectOption("cluster");
    await p.locator("[data-resume]").click();
    expect(await rect(p, "#joystick")).toEqual(before);
    expect(await rect(p, "#lobby-controls")).toEqual(buttons);
    await expect(p.locator(".spectating-indicator")).toHaveCount(0);
    const x = await p.evaluate(() => __arena.game.player.x);
    await touch(p);
    await expect
      .poll(() => p.evaluate(() => __arena.game.player.x))
      .not.toBe(x);
    await p.locator("#pause-btn").click();
    await p.locator("#battle-ability-layout-setting").selectOption("standard");
    await p.locator("[data-resume]").click();
  }
  await p.goto("/?mode=zombies");
  await p.waitForFunction(() => __app.screen === "setup");
  await p.locator("#begin-btn").click();
  await p.evaluate(() => {
    __arena.game.countdown = 0;
    __arena.game.update = () => {};
    __arena.game.player.zombieSkills = [
      "lightning",
      "telekinesis",
      "invisibility",
    ];
  });
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [667, 375],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    await p.locator("#pause-btn").click();
    await p.locator("#battle-ability-layout-setting").selectOption("cluster");
    await p.locator("[data-resume]").click();
    const field = await rect(p, "#game"),
      strike = await rect(p, "#attack-btn"),
      stick = await rect(p, "#joystick");
    const buttons = p.locator(".skill-controls > .ability:visible");
    await expect(buttons).toHaveCount(4);
    for (const b of await buttons.all()) {
      const r = await b.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          right: r.right,
          bottom: r.bottom,
          w: r.width,
          h: r.height,
        };
      });
      expect(r.w).toBeGreaterThanOrEqual(44);
      expect(r.h).toBeGreaterThanOrEqual(44);
      expect(r.right).toBeLessThanOrEqual(width);
      expect(r.bottom).toBeLessThanOrEqual(height);
      for (const other of [await protectedField(p), strike, stick])
        expect(overlap(r, other)).toBe(false);
    }
  }
});

test("passive status notes retain space, spectating respects reduced motion, and ghosts keep normal controls", async ({
  page: p,
}) => {
  await ready(p, { width: 667, height: 375, layout: "cluster" });
  await p.evaluate(() => __app.chooseMode("corruption"));
  await p.locator("#begin-btn").click();
  await p.evaluate(() => {
    __arena.game.countdown = 0;
    __arena.game.update = () => {};
  });
  await expect(p.locator("#passive-note")).toBeVisible();
  for (const [width, height] of [
    [667, 375],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    const note = await rect(p, "#passive-note"),
      field = await rect(p, "#game");
    expect(overlap(note, await protectedField(p))).toBe(false);
    const clip = await p
      .locator("#passive-note")
      .evaluate((e) => [
        e.scrollHeight - e.clientHeight,
        e.scrollWidth - e.clientWidth,
      ]);
    expect(clip[0]).toBeLessThanOrEqual(1);
    expect(clip[1]).toBeLessThanOrEqual(1);
    for (const b of await p
      .locator(".skill-controls > .ability:visible")
      .all()) {
      const r = await b.boundingBox();
      expect(
        overlap(note, {
          x: r.x,
          y: r.y,
          right: r.x + r.width,
          bottom: r.y + r.height,
        }),
      ).toBe(false);
    }
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => {
    const g = __arena.game;
    g.player.alive = false;
    g.player.respawnAt = 30;
  });
  await expect(p.locator(".spectating-indicator")).toBeVisible();
  expect(
    await p
      .locator(".spectating-indicator")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
  await p.evaluate(() => (__arena.game.player.ghost = true));
  await expect(p.locator(".spectating-indicator")).toHaveCount(0);
  await p.evaluate(() => {
    __arena.game.player.ghost = false;
    __arena.game.player.alive = true;
  });
  await expect(p.locator(".spectating-indicator")).toHaveCount(0);
});
