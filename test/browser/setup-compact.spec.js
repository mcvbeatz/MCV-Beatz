import { discoverTestForms } from "./local-lobby-service.js";
import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const sizes = [
  [960, 1280],
  [1280, 720],
  [390, 844],
  [844, 390],
  [667, 375],
  [768, 1024],
  [1440, 900],
];
async function open(page) {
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
  await page.evaluate(() => __app.chooseMode("gauntlet"));
  await page.locator('[data-element="light"]').click();
}
async function actionsStayVisible(page) {
  const metrics = await page.evaluate(() => {
    const rect = (selector) =>
      document.querySelector(selector).getBoundingClientRect();
    const footer = rect(".setup-footer"),
      info = rect(".setup-content");
    return {
      buttons: ["#begin-btn", "#change-mode-btn"].map((selector) => {
        const r = rect(selector);
        return {
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          height: r.height,
        };
      }),
      height: innerHeight,
      width: innerWidth,
      covered: info.bottom > footer.top + 1,
      overflow:
        document.querySelector(".setup-content").scrollWidth -
        document.querySelector(".setup-content").clientWidth,
    };
  });
  expect(metrics.covered).toBe(false);
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  for (const r of metrics.buttons) {
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.bottom).toBeLessThanOrEqual(metrics.height);
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.right).toBeLessThanOrEqual(metrics.width);
    expect(r.height).toBeGreaterThanOrEqual(44);
  }
}
async function capture(page, testInfo, name) {
  const dir =
    process.env.FUSION_REVIEW_DIR || testInfo.outputPath("screenshots");
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
}
for (const [width, height] of sizes) {
  test(`compact setup retains accessible actions and complete content ${width}x${height}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const accordion = page.locator(".setup-passive");
    await expect(accordion).not.toHaveAttribute("open", "");
    await expect(accordion.locator("summary")).toContainText("1 passive");
    await actionsStayVisible(page);
    await capture(page, testInfo, `light-${width}x${height}-collapsed`);
    if (width > height) {
      const boxes = await page
        .locator(".setup-champion,.setup-kit,.setup-details")
        .evaluateAll((ns) =>
          ns.map((n) => {
            const r = n.getBoundingClientRect();
            return { x: r.x, right: r.right, top: r.top };
          }),
        );
      expect(boxes[0].right).toBeLessThanOrEqual(boxes[1].x);
      expect(boxes[1].right).toBeLessThanOrEqual(boxes[2].x);
      expect(Math.abs(boxes[1].top - boxes[2].top)).toBeLessThanOrEqual(1);
    }
    await accordion.locator("summary").click();
    await expect(accordion).toHaveAttribute("open", "");
    await expect(page.locator("#profile-passive h4")).toBeVisible();
    await actionsStayVisible(page);
    await capture(page, testInfo, `light-${width}x${height}-expanded`);
    await accordion.locator("summary").focus();
    await page.keyboard.press("Space");
    await expect(accordion).not.toHaveAttribute("open", "");
    await page.keyboard.press("Enter");
    await expect(accordion).toHaveAttribute("open", "");
    // Both own-level active lists and all inherited passives stay present.
    for (const form of ["demonic", "divine", "abyssal"]) {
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
      await expect(accordion).not.toHaveAttribute("open", "");
      await actionsStayVisible(page);
      await capture(page, testInfo, `${form}-${width}x${height}-collapsed`);
      await accordion.locator("summary").click();
      await actionsStayVisible(page);
      const artTop = await page
        .locator(".setup-champion")
        .evaluate((e) => e.getBoundingClientRect().top);
      const kitTop = await page
        .locator(".setup-kit")
        .evaluate((e) => e.getBoundingClientRect().top);
      expect(Math.abs(artTop - kitTop)).toBeLessThanOrEqual(1);
      for (const passive of await page
        .locator("#profile-passive article")
        .all()) {
        await passive.scrollIntoViewIfNeeded();
        await expect(passive).toBeInViewport();
        expect(
          await passive.evaluate((e) => e.scrollWidth - e.clientWidth),
        ).toBeLessThanOrEqual(1);
      }
      for (const ability of await page.locator(".setup-ability").all()) {
        await ability.scrollIntoViewIfNeeded();
        await expect(ability).toBeInViewport();
        expect(
          await ability.evaluate((e) => e.scrollHeight - e.clientHeight),
        ).toBeLessThanOrEqual(1);
      }
      await page.locator(".setup-content").evaluate((e) => (e.scrollTop = 0));
      await capture(page, testInfo, `${form}-${width}x${height}-expanded`);
      await page
        .locator(".setup-content")
        .evaluate((e) => (e.scrollTop = e.scrollHeight));
      await expect(page.locator(".comparison-row").last()).toBeInViewport();
      await actionsStayVisible(page);
    }
    // Native details state, selected form and mode survive repeated Auto-Rotation.
    for (const dimensions of [
      [height, width],
      [width, height],
      [height, width],
      [width, height],
    ]) {
      await page.setViewportSize({
        width: dimensions[0],
        height: dimensions[1],
      });
      await expect
        .poll(() =>
          page.evaluate(() => [
            parseFloat(
              document.documentElement.style.getPropertyValue("--app-width"),
            ),
            parseFloat(
              document.documentElement.style.getPropertyValue("--app-height"),
            ),
          ]),
        )
        .toEqual(dimensions);
      await expect(page.locator("#profile-name")).toHaveText("Abyssal");
      await expect(accordion).toHaveAttribute("open", "");
      expect(await page.evaluate(() => __arena.game.mode)).toBe("fused3");
      await actionsStayVisible(page);
    }
  });
}
test("touch accordion and action footer work without scrolling to start", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await open(page);
    await page.locator(".setup-passive summary").tap();
    await expect(page.locator(".setup-passive")).toHaveAttribute("open", "");
    await actionsStayVisible(page);
    await page.locator("#begin-btn").tap();
    await page.waitForFunction(() => __app.screen === "battle");
  } finally {
    await context.close();
  }
});
for (const [width, height] of [
  [390, 844],
  [1280, 720],
]) {
  test(`three active abilities remain readable ${width}x${height}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.locator('[data-element="dark"]').click();
    await expect(page.locator(".setup-ability h4")).toHaveText([
      "Sabotage",
      "Shadow step",
      "Blindness",
    ]);
    for (const ability of await page.locator(".setup-ability").all()) {
      await ability.scrollIntoViewIfNeeded();
      await expect(ability).toBeInViewport();
      expect(
        await ability.evaluate((e) => e.scrollWidth - e.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await actionsStayVisible(page);
    await page.locator(".setup-content").evaluate((e) => (e.scrollTop = 0));
    await capture(page, testInfo, `dark-${width}x${height}-three-abilities`);
    await page.locator("#change-mode-btn").click();
    await expect(page.locator("body")).not.toHaveAttribute(
      "data-screen",
      "setup",
    );
  });
}

test("long passive lists scroll by touch after rotating a phone", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await open(page);
    await page.evaluate(() => __app.chooseMode("fused3"));
    await page.locator('[data-element="divine"]').tap();
    await page.locator(".setup-passive summary").tap();
    const cdp = await context.newCDPSession(page);
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          page.evaluate(() => [
            parseFloat(
              document.documentElement.style.getPropertyValue("--app-width"),
            ),
            parseFloat(
              document.documentElement.style.getPropertyValue("--app-height"),
            ),
          ]),
        )
        .toEqual([width, height]);
      const content = page.locator(".setup-content");
      await content.evaluate((e) => (e.scrollTop = 0));
      const r = await content.boundingBox();
      const x = r.x + r.width * 0.8,
        y = r.y + r.height - 20;
      const distance = Math.min(180, r.height - 40);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (let i = 1; i <= 8; i++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - (distance * i) / 8 }],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect
        .poll(() => content.evaluate((e) => e.scrollTop))
        .toBeGreaterThan(20);
      await actionsStayVisible(page);
      await expect(page.locator("#profile-name")).toHaveText("Divine");
      await expect(page.locator(".setup-passive")).toHaveAttribute("open", "");
    }
  } finally {
    await context.close();
  }
});
