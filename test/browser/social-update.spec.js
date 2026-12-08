import { test, expect } from "@playwright/test";
import { createLobbyServer } from "../../server/index.js";
import { signedTestAccount } from "./local-lobby-service.js";
import { FORMS } from "../../src/progression.js";
import { mkdir } from "node:fs/promises";
const shots = process.env.SOCIAL_SCREENSHOTS || "test-results/social-update";
let server;
const pairs = new Map();
// Browser fixture; the real SQL authorization and persistence is tested separately
// by scripts/test-social-database.mjs against a PostgreSQL engine.
async function rpc(token, action, username, request) {
  const target = username?.toLowerCase();
  const key = [token, target].sort().join(":");
  if (action === "request" && !pairs.has(key))
    pairs.set(key, { id: key, a: token, b: target, status: "pending" });
  const row = pairs.get(request);
  if (action === "accept") row.status = "accepted";
  if (action === "remove") row.status = "removed";
  return [...pairs.values()]
    .filter((r) => [r.a, r.b].includes(token))
    .map((r) => ({
      id: r.id,
      userId: r.a === token ? r.b : r.a,
      username: r.a === token ? r.b : r.a,
      incoming: r.b === token,
      status: r.status,
    }));
}
test.beforeAll(async () => {
  server = createLobbyServer({
    verifyUser: async (id) => ({ id, user_metadata: { username: id } }),
    socialRpc: rpc,
  });
  await new Promise((r) => server.server.listen(0, "127.0.0.1", r));
  await mkdir(shots, { recursive: true });
});
test.afterAll(async () => server.close());
async function open(p, id, width = 390, height = 844) {
  await p.setViewportSize({ width, height });
  await p.route("**/app-config.json", (r) =>
    r.fulfill({
      json: {
        multiplayerUrl: `ws://127.0.0.1:${server.server.address().port}`,
      },
    }),
  );
  await p.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
  });
  await p.goto("/");
  await p.waitForFunction(() => window.__app?.screen === "home");
  if (id) {
    await signedTestAccount(p, id);
    await p.evaluate(() => {
      for (const f of __app.account.listeners) f();
    });
  }
}
for (const [width, height] of [
  [390, 844],
  [844, 390],
])
  test(`account, authentic halo previews and discovery gates ${width}`, async ({
    page,
  }) => {
    await open(page, "alice", width, height);
    await page.evaluate(
      () => (__app.account.user.user_metadata.default_element = "light"),
    );
    await page.evaluate(() => __app.openProgress("records"));
    await expect(
      page.locator(".progress-tabs [data-tab=overview]"),
    ).toHaveCount(0);
    await expect(
      page.locator(".progress-tabs [data-tab=friends]"),
    ).toBeVisible();
    await page.screenshot({ path: `${shots}/account-${width}.png` });
    await page.locator("[data-tab=mastery]").click();
    await expect(page.locator(".mastery-grid .mystery-form")).toHaveCount(
      FORMS.length - 6,
    );
    await expect(page.locator(".mastery-grid [data-element=sun]")).toHaveCount(
      0,
    );
    expect(await page.locator(".mastery-grid .mystery-form").evaluateAll(cards => cards.every(card => {
      const picture=card.querySelector("canvas").getBoundingClientRect();
      return Math.abs(picture.width-picture.height)<1 && card.querySelector("small").getBoundingClientRect().bottom<=card.getBoundingClientRect().bottom;
    }))).toBe(true);
    await page.locator(".mastery-grid .mystery-form").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/mastery-${width}.png` });
    await page.locator("[data-tab=cosmetics]").click();
    await expect(page.locator("[data-cosmetic-group=badge]")).toHaveCount(0);
    await page.locator("[data-cosmetic-group=aura]").click();
    const card = page.locator('[data-cosmetic="achievement:night"]');
    await card.locator("[data-preview]").click();
    await expect(
      page.locator(".cosmetic-detail canvas[data-aura=gold]"),
    ).toHaveCount(1);
    await expect(page.locator(".cosmetic-detail [data-equip]")).toBeDisabled();
    await page.screenshot({ path: `${shots}/halo-${width}.png` });
    await page.evaluate(() => __app.chooseMode("fused"));
    await expect(page.locator("#begin-btn")).toBeDisabled();
    await expect(page.locator("#setup-element-guide")).toBeDisabled();
    await expect(page.locator("#element-grid [data-element]")).toHaveCount(0);
    await page.evaluate(() => {
      document.getElementById("begin-btn").disabled = false;
      document.getElementById("begin-btn").click();
    });
    expect(await page.evaluate(() => __arena.started)).toBe(false);
    await page.evaluate(() => {
      __app.progressionStore().complete({
        id: "created-sun",
        date: new Date().toISOString(),
        mode: "ffa",
        completed: true,
        practice: false,
        result: "victory",
        duration: 100,
        startingForm: "fire",
        finalForm: "sun",
        forms: { sun: { seconds: 80, fusions: 1 } },
        objectives: { fusions: 1 },
        stats: {
          kills: 0,
          deaths: 0,
          damageDealt: 0,
          damageReceived: 0,
          healing: 0,
        },
      });
      __app.chooseMode("fused");
    });
    await expect(page.locator("[data-element=sun]")).toBeVisible();
    await expect(page.locator("#begin-btn")).toBeEnabled();
    await page.locator("[data-element=sun]").click();
    await page.locator("#begin-btn").click();
    await page.waitForFunction(() => __arena.started);
    expect(await page.evaluate(() => __arena.game.player.element)).toBe("sun");
  });
test("friend requests, live presence and non-captain invitations use real sockets and preserve lobby authority", async ({
  browser,
}) => {
  test.setTimeout(60000);
  pairs.clear();
  const cs = await Promise.all([1, 2, 3].map(() => browser.newContext()));
  const [a, b, c] = await Promise.all(cs.map((x) => x.newPage()));
  try {
    await open(a, "alice", 844, 390);
    await open(b, "bob", 844, 390);
    await open(c, null, 844, 390);
    for (const p of [a, b])
      await p.evaluate(() => __app.openProgress("friends"));
    await a.waitForTimeout(600);
    await a.locator("[data-find] input").fill("bob");
    await a.locator("[data-find] button").click();
    await expect(a.locator(".progress-content [role=status]")).toContainText(
      "pending",
    );
    await b.locator("[data-view=incoming]").click();
    await b.locator("[data-refresh]").click();
    await b.locator("[data-action=accept]").click();
    await b.locator("[data-view=friends]").click();
    await expect(b.locator(".friend-list")).toContainText("alice");
    await c.evaluate(() => __app.openLobby("tdm", false, { action: "create" }));
    await c.waitForFunction(() => __app.lobby?.state);
    const roomId = await c.evaluate(() => __app.lobby.state.roomId),
      captain = server.rooms.get(roomId).captain;
    await a.evaluate(
      (roomId) => __app.openLobby("tdm", false, { action: "join", roomId }),
      roomId,
    );
    await a.waitForFunction(() => __app.lobby?.state);
    await a.locator("[data-lobby-tab=players]").click();
    await a.locator("[data-friends]").click();
    const dialog = a.locator(".friends-dialog");
    await dialog.locator("[data-refresh]").click();
    await expect(dialog.locator("[data-invite=bob]")).toBeEnabled();
    await dialog.locator("[data-invite=bob]").click();
    await b.locator("[data-refresh]").click();
    await expect(b.locator(".friend-invitations")).toContainText(
      "alice invited",
    );
    await b.screenshot({ path: `${shots}/friends-invitation.png` });
    await b.locator(".friend-invitations [data-accept]").click();
    await b.waitForFunction(() => __app.lobby?.state);
    expect(await b.evaluate(() => __app.lobby.state.roomId)).toBe(roomId);
    expect(server.rooms.get(roomId).captain).toBe(captain);
    await b.locator("[data-lobby-tab=players]").click();
    await expect(b.locator("[data-player=alice]")).toBeVisible();
    await b.locator("[data-player=alice]").click();
    await expect(b.locator(".friends-dialog")).toContainText("Already friends");
  } finally {
    await Promise.all(cs.map((x) => x.close()));
  }
});

test("cosmetic previews retain character pixels, fit true halo geometry and tint only the separate melee effect", async ({
  page,
}) => {
  await open(page, "alice", 844, 390);
  const result = await page.evaluate(async () => {
    const { paintPortraits, charactersReady, drawCharacterStrike } =
      await import("/src/characters.js");
    await charactersReady;
    const results = [];
    for (const element of ["light", "air", "abyssal"]) {
      const root = document.createElement("div");
      root.innerHTML = [false, true]
        .map(
          (aura) =>
            `<canvas width="256" height="256" data-character="${element}" data-cosmetic-preview="true" data-aura="${aura ? "gold" : ""}"></canvas>`,
        )
        .join("");
      const [plain, halo] = root.children,
        ctx = halo.getContext("2d");
      let ellipse;
      const ellipseMethod = ctx.ellipse.bind(ctx);
      ctx.ellipse = (...args) => {
        ellipse = { args, m: ctx.getTransform() };
        return ellipseMethod(...args);
      };
      paintPortraits(root);
      const center = new DOMPoint(
        ellipse.args[0],
        ellipse.args[1],
      ).matrixTransform(ellipse.m);
      const rx = ellipse.args[2] * ellipse.m.a,
        ry = ellipse.args[3] * ellipse.m.d;
      const pixels = plain.getContext("2d").getImageData(0, 0, 256, 100).data;
      const withHalo = ctx.getImageData(0, 0, 256, 100).data;
      results.push({
        element,
        opaque: pixels.filter((_, i) => i % 4 === 3 && pixels[i] > 0).length,
        bodyUnchanged: pixels.every((n, i) => n === withHalo[i]),
        visible:
          center.x - rx >= 0 &&
          center.x + rx <= 256 &&
          center.y - ry >= 0 &&
          center.y + ry <= 256,
      });
    }
    function strike(id) {
      const c = document.createElement("canvas");
      c.width = c.height = 224;
      const x = c.getContext("2d");
      x.translate(112, 112);
      drawCharacterStrike(x, {
        element: "light",
        fx: 1,
        fy: 0,
        swing: 0.06,
        cosmetics: { attack: id },
      });
      return x.getImageData(0, 0, 224, 224).data;
    }
    const a = strike(null),
      b = strike("visible:five");
    return {
      results,
      sameShape: a.every((v, i) => i % 4 !== 3 || v === b[i]),
      colorChanged: a.some((v, i) => i % 4 !== 3 && v !== b[i]),
    };
  });
  for (const r of result.results) {
    expect(r.opaque, r.element).toBeGreaterThan(10);
    expect(r.bodyUnchanged, r.element).toBe(true);
    expect(r.visible, r.element).toBe(true);
  }
  expect(result.sameShape).toBe(true);
  expect(result.colorChanged).toBe(true);
});
