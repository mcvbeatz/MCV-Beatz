import { writeFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("Origins art and all five menu actions fit both layouts after rotation", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
  });
  await page.goto("/");
  const art = page.locator(".origins-art");
  await expect(art).toBeVisible();
  await art.evaluate(async (image) =>
    Promise.all([image.decode(), document.fonts.ready]),
  );
  for (const [width, height] of [
    [1350, 780],
    [780, 1350],
    [390, 844],
    [844, 390],
    [320, 568],
    [667, 375],
    [568, 320],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const art = document.querySelector(".origins-art");
            const picture = art.getBoundingClientRect();
            const buttons = [...document.querySelectorAll(".home-menu button")];
            const play = buttons[0].getBoundingClientRect();
            return (
              art.naturalWidth === 1536 &&
              Math.abs(picture.width / picture.height - 1.5) < 0.01 &&
              (innerWidth > innerHeight
                ? play.right <= picture.left + 1
                : picture.bottom <= play.top + 1) &&
              buttons.length === 5 &&
              buttons.every((button) => {
                const { left, top, right, bottom, height } =
                  button.getBoundingClientRect();
                return (
                  left >= 0 &&
                  top >= 0 &&
                  right <= innerWidth &&
                  bottom <= innerHeight &&
                  height >= 40 &&
                  button.contains(
                    document.elementFromPoint(
                      (left + right) / 2,
                      (top + bottom) / 2,
                    ),
                  )
                );
              })
            );
          }),
        { message: `Menu at ${width}x${height}` },
      )
      .toBe(true);
    if (width === 1350 || width === 780)
      await page.screenshot({
        path: info.outputPath("menu-" + width + ".png"),
      });
  }
});

test("Heatwave bends the floor and Contact Burn animates only on an affected fighter", async ({
  page,
}, info) => {
  await page.goto("/?mode=duel");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  const result = await page.evaluate(async () => {
    await (
      await import("/src/characters.js")
    ).charactersReady;
    const { makeFighter } = await import("/src/combat.js");
    const g = __arena.game,
      r = __arena.renderer;
    g.update = () => {};
    g.map = null;
    g.time = 1;
    g.effects = [];
    g.events = [];
    g.hazards = [];
    const sun = makeFighter("player", "sun", 0, 442, 340);
    sun.fx = 1;
    sun.fy = 0;
    const target = makeFighter("rival", "light", 1, 560, 350);
    g.player = sun;
    g.fighters = [sun, target];
    const frame = () => {
      r.draw(g);
      return r.ctx.getImageData(0, 0, r.canvas.width, r.canvas.height).data;
    };
    const normal = frame();
    g.area(sun, 1, "heatwave", 300, 5);
    const heat = frame();
    target.burn = 1;
    const burning = frame();
    const image = r.canvas.toDataURL();
    g.time += 0.19;
    const next = frame();
    const field = g.hazards[0];
    let burn = 0,
      flicker = 0,
      shimmer = 0,
      outside = 0;
    for (let i = 0; i < heat.length; i += 4) {
      const x = (i / 4) % r.canvas.width,
        y = Math.floor(i / 4 / r.canvas.width);
      const world = r.worldPoint(x, y);
      const distance = Math.hypot(world.x - field.x, world.y - field.y);
      const different = (a, b) =>
        a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2];
      if (distance > field.r + 4 && different(heat, normal)) outside++;
      if (distance < field.r - 10 && distance > 130 && different(burning, next))
        shimmer++;
      if (different(heat, burning)) {
        burn++;
        if (different(burning, next)) flicker++;
      }
    }
    g.time = 1;
    g.hazards = [];
    target.burn = 0;
    const reset = frame();
    return {
      image,
      burn,
      flicker,
      shimmer,
      outside,
      restored: normal.every((v, i) => v === reset[i]),
    };
  });
  await writeFile(
    info.outputPath("heat.png"),
    Buffer.from(result.image.split(",")[1], "base64"),
  );
  expect(result.outside).toBe(0);
  expect(result.shimmer).toBeGreaterThan(500);
  expect(result.burn).toBeGreaterThan(50);
  expect(result.flicker).toBeGreaterThan(50);
  expect(result.restored).toBe(true);
});
