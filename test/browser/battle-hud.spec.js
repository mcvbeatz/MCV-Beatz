import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
const review = process.env.FUSION_HUD_REVIEW_DIR || "/tmp/fusion-battle-hud";
const sizes = [
  [360, 780],
  [390, 844],
  [430, 932],
  [780, 360],
  [844, 390],
  [932, 430],
  [667, 375],
  [768, 1024],
  [1366, 768],
];
async function start(page, width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({
        orientation: "auto",
        abilityLayout: "standard",
        music: 0,
        sfx: 0,
      }),
    );
  });
  await page.goto("/?mode=gauntlet");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.locator('[data-element="light"]').click();
  await page.locator("#begin-btn").click();
  await page.evaluate(() => {
    __arena.game.countdown = 0;
    __arena.game.update = () => {};
  });
}
async function form(page, element) {
  await page.evaluate(async (element) => {
    const { makeFighter } = await import("/src/combat.js");
    Object.assign(
      __arena.game.player,
      makeFighter("player", element, 0, 650, 450),
    );
  }, element);
  await page.waitForTimeout(100);
}
async function layout(page, value) {
  // Same settings event path as the actual in-battle Settings dialog.
  await page.locator("#pause-btn").click();
  await page.locator("#battle-ability-layout-setting").selectOption(value);
  await page.locator("[data-resume]").click();
  await page.waitForTimeout(100);
}
const intersects = (a, b) =>
  a.x < b.x + b.width - 0.5 &&
  a.x + a.width > b.x + 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  a.y + a.height > b.y + 0.5;
async function metrics(p) {
  return p.evaluate(() => {
    const rect = (e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const canvas = document.querySelector("#game"),
      g = document.querySelector("#game-wrap").battleLayout;
    const controls = [
      ...document.querySelectorAll(".skill-controls>.ability"),
    ].filter((b) => !b.hidden);
    return {
      canvas: rect(canvas),
      backing: [canvas.width, canvas.height],
      dpr: Math.min(devicePixelRatio, 2),
      g,
      joy: rect(document.querySelector("#joystick")),
      timer: rect(document.querySelector(".round-info")),
      strike: rect(document.querySelector("#attack-btn")),
      abilities: controls.map((e) => ({
        ...rect(e),
        id: e.id,
        clip: e.scrollHeight - e.clientHeight,
        icon: !!e.querySelector("svg"),
      })),
      wrap: rect(document.querySelector("#game-wrap")),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}
test("all four layouts, real 1–4 skill forms, dynamic abilities and repeated Auto-Rotation", async ({
  page,
}) => {
  test.setTimeout(240000);
  await start(page);
  await mkdir(review, { recursive: true });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    let joy;
    for (const element of ["earth", "light", "spirit", "demonic"]) {
      await form(page, element);
      let before;
      for (const value of ["standard", "cluster"]) {
        await layout(page, value);
        const m = await metrics(page);
        expect(m.abilities).toHaveLength(
          { earth: 1, light: 2, spirit: 3, demonic: 4 }[element],
        );
        expect(m.overflow).toBeLessThanOrEqual(1);
        if (width > height)
          expect(
            Math.abs(m.timer.x + m.timer.width / 2 - width / 2),
          ).toBeLessThan(2);
        expect(m.canvas.width).toBeGreaterThan(width - 5);
        expect(m.canvas.height).toBeGreaterThan(150);
        expect(
          Math.abs(m.backing[0] - m.canvas.width * m.dpr),
        ).toBeLessThanOrEqual(2);
        expect(
          Math.abs(m.backing[1] - m.canvas.height * m.dpr),
        ).toBeLessThanOrEqual(2);
        joy ??= m.joy;
        expect(m.joy).toEqual(joy);
        before ??= m.canvas;
        expect(m.canvas).toEqual(before);
        const all = [m.joy, m.strike, ...m.abilities];
        for (let i = 0; i < all.length; i++) {
          const r = all[i];
          expect(r.width).toBeGreaterThanOrEqual(44);
          expect(r.height).toBeGreaterThanOrEqual(44);
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.width).toBeLessThanOrEqual(width);
          expect(r.y + r.height).toBeLessThanOrEqual(height);
          for (let j = 0; j < i; j++)
            expect(
              intersects(r, all[j]),
              `${element} ${width} ${value} controls ${i}/${j}`,
            ).toBe(false);
        }
        for (const r of m.abilities)
          expect(
            r.clip,
            `${element} ${width} ${value} ${r.id} text`,
          ).toBeLessThanOrEqual(1);
        if (
          [390, 844].includes(width) &&
          ["light", "demonic"].includes(element)
        )
          await page.screenshot({
            path: join(
              review,
              `${width < height ? "portrait" : "landscape"}-${value}-${element}.png`,
            ),
          });
      }
    }
  }
});
test("full eight-direction joystick, circular travel, simultaneous Strike/charge, cancel and rotation", async ({
  page,
}) => {
  await start(page);
  const c = await page.context().newCDPSession(page);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      __arena.game.player.abilityCd = 0;
      __arena.game.player.attackCd = 0;
    });
    const r = await page.locator("#joystick").boundingBox();
    const center = { id: 1, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [center],
    });
    for (let i = 0; i <= 16; i++) {
      const angle = (i * Math.PI) / 4;
      const point = {
        id: 1,
        x: center.x + Math.cos(angle) * r.width * 0.6,
        y: center.y + Math.sin(angle) * r.height * 0.6,
      };
      await c.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [point],
      });
      await expect
        .poll(async () => {
          const v = await page.evaluate(() => __arena.stick);
          return (
            Math.abs(v.x - Math.cos(angle)) + Math.abs(v.y - Math.sin(angle))
          );
        })
        .toBeLessThan(0.01);
      const v = await page.evaluate(() => __arena.stick);
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 3);
      expect(v.x).toBeCloseTo(Math.cos(angle), 2);
      expect(v.y).toBeCloseTo(Math.sin(angle), 2);
    }
    await c.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    const moving = { id: 1, x: center.x + r.width * 0.38, y: center.y };
    for (const id of ["attack-btn", "charge-btn"]) {
      await c.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [moving],
      });
      const b = await page.locator("#" + id).boundingBox();
      const other = { id: 2, x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await c.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [moving, other],
      });
      await page.waitForTimeout(50);
      expect((await page.evaluate(() => __arena.stick)).x).toBeGreaterThan(
        0.99,
      );
      if (id === "charge-btn") {
        const state = await page.evaluate(() => ({
          charging: __arena.game.player.charging,
          cd: __arena.game.player.abilityCd,
          disabled: document.querySelector("#charge-btn").disabled,
          pressed: document.querySelector("#charge-btn").className,
          pointer: __arena.stick.pointer,
          mode: __arena.game.mode,
          form: __arena.game.player.activeForm,
          counting: __arena.game.countingDown,
          gesture: __arena.game.player.ai,
          alive: __arena.game.player.alive,
          stagger: __arena.game.player.stagger,
        }));
        expect(state.charging, JSON.stringify({ width, state })).toBe(true);
      } else
        expect(
          await page.evaluate(() => __arena.game.player.attackCd),
        ).toBeGreaterThan(0);
      await c.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      if (id === "charge-btn")
        expect(await page.evaluate(() => __arena.game.player.charging)).toBe(
          false,
        );
    }
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [moving],
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    expect(await page.evaluate(() => __arena.stick)).toMatchObject({
      x: 0,
      y: 0,
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [moving],
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    expect(await page.evaluate(() => __arena.stick)).toMatchObject({
      x: 0,
      y: 0,
    });
  }
  await c.detach();
});

test("extra controls, long names, safe insets and minimized control fallback remain directly accessible", async ({
  page,
}) => {
  await start(page, 390, 844);
  // Exercise the renderer's fallback beyond today's normal four active skills.
  await page.evaluate(() => {
    const root = document.querySelector(".skill-controls");
    for (let i = 0; i < 6; i++) {
      const e = document.createElement("button");
      e.id = "test-ability-" + i;
      e.className = "ability";
      e.innerHTML =
        '<span class="ability-icon">✦</span><strong>Lightning strikes</strong><small>Tap to activate</small>';
      root.append(e);
    }
  });
  for (const [width, height] of [
    [360, 780],
    [390, 844],
    [667, 375],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator(".arena-panel").evaluate((e, portrait) => {
      e.style.setProperty("--native-safe-top", portrait ? "44px" : "0px");
      e.style.setProperty("--native-safe-left", portrait ? "0px" : "44px");
      e.style.setProperty("--native-safe-right", portrait ? "0px" : "44px");
      e.style.setProperty("--native-safe-bottom", "21px");
      window.dispatchEvent(new Event("appviewportchange"));
    }, width < height);
    for (const value of ["standard", "cluster"]) {
      await layout(page, value);
      const m = await metrics(page);
      expect(m.abilities).toHaveLength(8);
      const controls = [m.joy, m.strike, ...m.abilities];
      for (let i = 0; i < controls.length; i++) {
        const r = controls[i];
        expect(r.width).toBeGreaterThanOrEqual(44);
        expect(r.height).toBeGreaterThanOrEqual(44);
        expect(r.x).toBeGreaterThanOrEqual(width < height ? 0 : 44);
        expect(r.x + r.width).toBeLessThanOrEqual(
          width - (width < height ? 0 : 44),
        );
        expect(r.y + r.height).toBeLessThanOrEqual(height - 21);
        for (let j = 0; j < i; j++)
          expect(intersects(r, controls[j])).toBe(false);
      }
      for (const r of m.abilities)
        expect(r.clip, JSON.stringify({ width, value, r })).toBeLessThanOrEqual(
          1,
        );
      expect(m.canvas.height).toBeGreaterThan(150);
    }
  }
});
