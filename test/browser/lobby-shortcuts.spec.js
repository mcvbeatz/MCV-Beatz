import { test, expect } from "@playwright/test";
import {
  installLobbyService,
  signedTestAccount,
} from "./local-lobby-service.js";

const routeLobby = installLobbyService(test);
test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

async function setup(page, orientation = "auto") {
  await routeLobby(page);
  await page.addInitScript((orientation) => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation, music: 0, sfx: 0 }),
    );
  }, orientation);
  await page.goto("/");
  await page.waitForFunction(() => window.__app?.screen === "home");
  await signedTestAccount(page);
}

test("account navigation brings each selected section into view", async ({
  page,
}) => {
  await setup(page);
  await page.evaluate(() => __app.show("account"));
  const panel = page.locator("#shell-content");
  for (const tab of [
    "records",
    "mastery",
    "achievements",
    "cosmetics",
    "friends",
  ]) {
    await panel.evaluate((el) => (el.scrollTop = 0));
    await page.locator(`[data-tab="${tab}"]`).tap();
    await expect(page.locator(`[data-tab="${tab}"]`)).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect
      .poll(() =>
        panel.evaluate((el) => {
          const offset =
            el.querySelector(".progress-content").getBoundingClientRect().top -
            el.getBoundingClientRect().top;
          return (
            el.scrollTop > 0 &&
            offset >= -1 &&
            offset < el.clientHeight &&
            (offset < 30 ||
              el.scrollHeight - el.scrollTop - el.clientHeight < 2)
          );
        }),
      )
      .toBe(true);
  }
});

for (const orientation of ["auto", "landscape"]) {
  test(`lobby swatches swipe and equip in ${orientation} without a gear list`, async ({
    page,
  }, info) => {
    await setup(page, orientation);
    await page.evaluate(() => {
      __app.account.user.user_metadata.default_element = "fire";
      const store = __app.progressionStore();
      for (const id of [
        "fire:outfit:azure",
        "fire:outfit:umber",
        "c:light:hair:azure",
      ])
        store.save.earned.unlocks[id] = "2026-12-20";
      store.rebuild();
      __app.show("team-battles");
    });
    await page.locator("[data-launch=ffa]").tap();
    await expect(page.locator(".open-lobbies")).toContainText(
      "No open lobbies",
    );
    await expect(page.locator(".lobby-entry-actions button")).toHaveText([
      "Create Lobby",
      "Refresh",
    ]);
    await page.screenshot({ path: info.outputPath("browser.png") });
    await page.locator("[data-create]").tap();
    await page.locator('[data-lobby-tab="cosmetics"]').tap();
    const popup = page.locator("#lobby-panel");
    await expect(popup.locator(".progress-profile small")).toHaveCount(0);
    await expect(popup.locator("h3")).toHaveText([
      "Outer Flame",
      "Inner Flame",
    ]);
    const row = popup.locator('[data-color-slot="outfit"]');
    const azure = row.locator('[data-material-color="fire:outfit:azure"]');
    await expect(
      row.locator('[data-material-color="fire:outfit:jade"]'),
    ).toBeDisabled();
    await azure.tap();
    await expect(azure).toHaveAttribute("aria-pressed", "true");
    const equipped = () =>
      page.evaluate(() => __app.lobby.state.members[0].cosmetics.outfit || "");
    await expect.poll(equipped).toBe("fire:outfit:azure");
    await page.screenshot({ path: info.outputPath("palette.png") });
    const rect = await row.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const rotated = orientation === "landscape";
    for (let i = 0; i <= 10; i++) {
      const f = 0.9 - i * 0.08;
      await cdp.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [
          {
            id: 1,
            x: rect.x + rect.width * (rotated ? 0.5 : f),
            y: rect.y + rect.height * (rotated ? f : 0.5),
          },
        ],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(() => row.evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(10);
    expect(await equipped()).toBe("fire:outfit:azure");
    await row.locator('[data-material-color="fire:outfit:umber"]').tap();
    await expect.poll(equipped).toBe("fire:outfit:umber");
    expect(await row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(10);
    await row.locator('[data-material-color=""]').tap();
    await expect.poll(equipped).toBe("");
    await popup.locator("[data-lobby-close]").tap();
    await page.locator('[data-lobby-tab="elemental"]').tap();
    await page.locator('.lobby-element-dialog [data-choice="light"]').tap();
    await page.locator(".lobby-element-dialog [data-confirm]").tap();
    await expect(page.locator('[data-lobby-tab="elemental"]')).toContainText(
      "light",
    );
    await page.locator('[data-lobby-tab="cosmetics"]').tap();
    await expect(popup.locator("h3")).toHaveText(["Hair", "Skin", "Trim"]);
    await popup.locator('[data-material-color="c:light:hair:azure"]').tap();
    await expect
      .poll(() =>
        page.evaluate(
          () => __app.lobby.state.members[0].cosmetics["c:light:hair"],
        ),
      )
      .toBe("c:light:hair:azure");
  });
}
