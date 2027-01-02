import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("graphics controls persist across menus and battle, preserve camera mapping and hide concealed reflections", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    if (!localStorage.getItem("elemental-settings"))
      localStorage.setItem(
        "elemental-settings",
        JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
      );
  });
  await page.goto("/?mode=duel");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.evaluate(() => __app.show("settings"));
  const select = page.getByLabel("Graphics quality");
  await expect(select).toHaveValue("auto");
  await select.selectOption("ultra");
  await page.getByText("Motion trails", { exact: true }).tap();
  await page.reload();
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.locator("#begin-btn").tap();
  await page.evaluate(() => __app.openSettings());
  await expect(select).toHaveValue("ultra");
  await expect(
    page.getByRole("checkbox", { name: "Motion trails" }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Reduced flashing effects" }).tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator("[data-resume]").tap();
  const report = await page.evaluate(async () => {
    const { renderer: r } = __arena;
    await r.environment.ready;
    const { Combat, makeFighter } = await import("/src/combat.js");
    const g = new Combat({ mode: "duel", mapId: "tower", element: "water" });
    const a = g.player,
      b = makeFighter("enemy", "fire", 1, a.x + 70, a.y);
    g.fighters = [a, b];
    g.hazards = [{ kind: "flood", owner: a, x: a.x, y: a.y, r: 180, life: 10 }];
    r.draw(g);
    const n = r.environment.reflections;
    const before = r.view;
    b.zombieSkills = ["invisibility"];
    r.draw(g);
    const invisible = r.environment.reflections;
    const src = r.environment.mirrors[0].ctx.canvas;
    const visible = src
      .getContext("2d")
      .getImageData(0, 0, src.width, src.height)
      .data.some((v) => v > 0);
    const previous = r.graphics;
    r.graphics = { ...previous, reflections: false, preset: "performance" };
    r.draw(g);
    const disabled = r.environment.reflections;
    const pos = r.worldPoint(
      before.tx + before.scale * a.x,
      before.ty + before.scale * a.y,
    );
    r.graphics = previous;
    return {
      n,
      invisible,
      visible,
      disabled,
      delta: Math.hypot(pos.x - a.x, pos.y - a.y),
      flash: previous.reducedFlash,
    };
  });
  expect(report.n).toBe(2);
  expect(report.invisible).toBe(1);
  expect(report.visible).toBe(true);
  expect(report.disabled).toBe(0);
  expect(report.flash).toBe(true);
  expect(report.delta).toBeLessThan(1e-6);
  expect(errors).toEqual([]);
});
