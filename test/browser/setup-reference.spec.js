import { discoverTestForms } from "./local-lobby-service.js";
import { test, expect } from "@playwright/test";
import { installLobbyService } from "./local-lobby-service.js";
const route = installLobbyService(test);
async function open(page) {
  await route(page);
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
  });
  await page.goto("/");
  await page.waitForFunction(() => window.__app?.screen === "home");
  await discoverTestForms(page);
}
for (const [width, height] of [
  [960, 1280],
  [1280, 720],
  [390, 844],
  [844, 390],
]) {
  test(`reference structure, complete kit and reachable actions at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => __app.chooseMode("gauntlet"));
    await page.locator('[data-element="light"]').click();
    const champion = await page.locator(".setup-champion").boundingBox();
    const abilities = await page.locator(".setup-kit").boundingBox();
    expect(champion.x + champion.width).toBeLessThanOrEqual(abilities.x);
    expect(champion.width).toBeGreaterThan(width < 500 ? 110 : 170);
    await expect(page.locator("#profile-role")).toHaveCount(0);
    await expect(
      page.locator(".setup-kit > .profile-heading + .ornament-heading"),
    ).toHaveText("Abilities");
    await expect(page.locator(".setup-ability")).toHaveCount(2);
    await expect(page.locator("#profile-passive h4")).toHaveText(
      "Shadowstep Immunity",
    );
    const lightRatings = await page
      .locator(".comparison-row meter")
      .evaluateAll((ns) => ns.map((n) => n.value));
    for (const form of ["demonic", "abyssal"]) {
      await page.evaluate(() => __app.chooseMode("fused3"));
      await page.locator(`[data-element="${form}"]`).click();
      const expected = await page.evaluate(
        async (form) =>
          (await import("/src/setup-profile.js")).setupDetails(form, "fused3"),
        form,
      );
      await expect(page.locator(".setup-ability h4")).toHaveText(
        expected.abilities.map((a) => a.name),
      );
      await expect(page.locator("#profile-passive h4")).toHaveText(
        expected.passives.map((p) => p.name),
      );
      expect(
        await page
          .locator(".comparison-row meter")
          .evaluateAll((ns) => ns.map((n) => n.value)),
      ).toEqual(expected.ratings);
      expect(expected.ratings).not.toEqual(lightRatings);
      const overlaps = await page.locator(".setup-abilities").evaluate((e) => {
        const rows = [...e.children].map((n) => n.getBoundingClientRect());
        return rows.some((r, i) =>
          rows
            .slice(i + 1)
            .some(
              (other) =>
                r.left < other.right - 1 &&
                r.right > other.left + 1 &&
                r.top < other.bottom - 1 &&
                r.bottom > other.top + 1,
            ),
        );
      });
      expect(overlaps).toBe(false);
      await page.locator("#begin-btn").scrollIntoViewIfNeeded();
      await expect(page.locator("#begin-btn")).toBeInViewport();
      await expect(page.locator("#change-mode-btn")).toBeInViewport();
    }
    const mode = await page.evaluate(() => __arena.game.mode);
    await page.locator(".setup-passive").scrollIntoViewIfNeeded();
    await page.setViewportSize({ width: height, height: width });
    await expect(page.locator("#profile-name")).toHaveText("Abyssal");
    expect(await page.evaluate(() => __arena.game.mode)).toBe(mode);
    expect(
      await page.locator(".setup-panel").evaluate((e) => e.scrollLeft),
    ).toBe(0);
    await page.locator("#begin-btn").scrollIntoViewIfNeeded();
    await expect(page.locator("#begin-btn")).toBeInViewport();
  });
}
for (const [width, height] of [
  [390, 844],
  [844, 390],
]) {
  test(`lobby controls keep their original arrangement regardless of Ability Layout ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() =>
      __app.openLobby("tdm", false, { action: "create" }),
    );
    await page.waitForFunction(() => __app.lobby?.state);
    const measure = () =>
      page.evaluate(() =>
        [
          document.querySelector("#joystick"),
          ...document.querySelectorAll("#lobby-controls button"),
        ].map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        }),
      );
    const baseline = await measure();
    for (const layout of ["cluster", "standard", "cluster"]) {
      await page.locator("#pause-btn").click();
      await page.locator("#battle-ability-layout-setting").selectOption(layout);
      await page.locator("#battle-settings-dialog [data-resume]").click();
      expect(await measure()).toEqual(baseline);
      await expect(page.locator("#lobby-controls button")).toHaveCount(4);
      await expect(page.locator("#lobby-controls [data-start]")).toBeVisible();
    }
  });
}
