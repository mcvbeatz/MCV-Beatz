import { test, expect } from "@playwright/test";

test("floor cache preserves native pixels, clears on exit and HUD writes settle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
  });
  await page.goto("/?mode=duel");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.locator("#begin-btn").click();
  const report = await page.evaluate(async () => {
    const { renderer, game } = window.__arena;
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    await frame();
    const image = renderer.mazeBackground || renderer.background;
    const canvas = document.createElement("canvas");
    canvas.width = 420;
    canvas.height = 236;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    const mock = { canvas };
    function raster(cached, dx) {
      c.resetTransform();
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(0.72, 0, 0, 0.72, -373.25 + dx, -328.5);
      c.imageSmoothingQuality = "high";
      if (cached) renderer.drawFloor.call(mock, c, image, 2048, 1360);
      else c.drawImage(image, 0, 0, 2048, 1360);
      return c.getImageData(0, 0, 420, 236).data;
    }
    const error = [];
    for (const dx of [0, 0, 12.5, 240]) {
      const original = raster(false, dx),
        cached = raster(true, dx);
      let sum = 0;
      for (let i = 0; i < original.length; i++)
        sum += Math.abs(original[i] - cached[i]);
      error.push(sum / original.length);
    }
    const nodes = [
      "hud-symbol",
      "ability-symbol",
      "skill-switcher",
      "leave-btn",
    ].map((id) => document.getElementById(id));
    let mutations = 0;
    const observer = new MutationObserver((list) => (mutations += list.length));
    for (const n of nodes)
      observer.observe(n, { childList: true, subtree: true });
    for (let i = 0; i < 8; i++) await frame();
    observer.disconnect();
    const hasFloor = !!renderer.floorView;
    __app.chooseMode("duel");
    await frame();
    await frame();
    return {
      error,
      mutations,
      hasFloor,
      cleared: !renderer.floorView && !renderer.mazeBackground,
    };
  });
  expect(report.hasFloor).toBe(true);
  expect(report.cleared).toBe(true);
  expect(report.mutations).toBe(0);
  for (const delta of report.error) expect(delta).toBeLessThan(1);
});
