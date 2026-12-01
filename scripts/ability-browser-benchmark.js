import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { delayedLink } from "./prediction-benchmark/link.js";
const { createLobbyServer } = await import(
  process.env.BENCH_SERVER || "../server/index.js"
);
const enabled = process.env.PREDICTION !== "0";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const results = [];
try {
  for (const condition of [
    { rtt: 80 },
    { rtt: 150, jitter: 25, dropEvery: 13, stallEvery: 17 },
  ]) {
    const service = createLobbyServer({ diagnostics: true });
    await new Promise((r) => service.server.listen(0, "127.0.0.1", r));
    const link = await delayedLink(
      `ws://127.0.0.1:${service.server.address().port}`,
      condition,
    );
    const contexts = [];
    try {
      const pages = [];
      for (let i = 0; i < 2; i++) {
        const context = await browser.newContext({
          viewport: i
            ? { width: 390, height: 844 }
            : { width: 1000, height: 700 },
        });
        contexts.push(context);
        const page = await context.newPage();
        pages.push(page);
        await page.route("**/app-config.json", (r) =>
          r.fulfill({ json: { multiplayerUrl: link.url } }),
        );
        await page.addInitScript((enabled) => {
          window.__FUSION_PREDICTION__ = enabled;
          HTMLElement.prototype.requestFullscreen = undefined;
          localStorage.setItem(
            "elemental-settings",
            JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
          );
        }, enabled);
        await page.goto(process.env.BENCH_URL || "http://127.0.0.1:5173");
        await page.waitForFunction(() => window.__app?.screen === "home");
        await page.evaluate(() => __app.openLobby("ffa"));
        await page.waitForFunction(() => __app.lobby?.state);
      }
      const room = [...service.rooms.values()][0];
      room.startBattle();
      room.game.ai = () => {};
      room.game.map = null;
      room.game.mapId = "classic";
      for (const actor of room.game.fighters) {
        actor.x = 800;
        actor.y = 500;
      }
      await Promise.all(
        pages.map((p) =>
          p.waitForFunction(() => __app.lobby.state.phase === "battle"),
        ),
      );
      const page = pages[0];
      await page.evaluate(() => {
        const draw = __arena.renderer.draw;
        window.__abilityFrames = [];
        __arena.renderer.draw = function (g, ...args) {
          __abilityFrames.push({
            at: performance.now(),
            x: g.player.x,
            y: g.player.y,
            authX: __arena.game.player.x,
            burst: __arena.game.player.burst,
            knock: __arena.game.player.knockX,
            age: performance.now() - __app.lobby.prediction.receivedAt,
            suspended: __app.lobby.prediction.suspended,
          });
          return draw.call(this, g, ...args);
        };
      });
      for (const effect of ["knockback", "burst", "tailwind"]) {
        const a = room.game.player;
        Object.assign(a, {
          x: 350,
          y: 350,
          vx: 0,
          vy: 0,
          knockX: 0,
          knockY: 0,
          burst: 0,
          boost: 0,
        });
        await page.waitForFunction(() => {
          const p = __app.lobby.prediction.presentation();
          return (
            Math.abs(__arena.game.player.x - 350) < 1 &&
            (!p || Math.abs(p.x - 350) < 1)
          );
        });
        await page.waitForTimeout(1100);
        await page.evaluate(() => {
          __abilityFrames = [];
          __app.lobby.diagnostics.reset();
        });
        if (effect === "knockback") a.knockX = 700;
        if (effect === "burst")
          Object.assign(a, { burst: 0.45, burstX: 1, burstY: 0 });
        if (effect === "tailwind") {
          a.boost = 1;
          await page.keyboard.down("d");
        }
        await page.waitForTimeout(1500);
        await page.keyboard.up("d");
        const data = await page.evaluate(() => ({
          frames: __abilityFrames,
          diagnostics: __app.lobby.diagnostics.report(),
        }));
        const steps = data.frames
          .slice(1)
          .map((f, i) =>
            Math.hypot(f.x - data.frames[i].x, f.y - data.frames[i].y),
          );
        const active = steps.filter((d) => d > 0.01);
        results.push({
          condition,
          effect,
          enabled,
          frames: data.frames.length,
          maxFrameStep: Math.max(...steps),
          movingFrames: active.length,
          trace: data.frames,
          ...{ diagnostics: data.diagnostics },
        });
      }
    } finally {
      await Promise.all(contexts.map((c) => c.close()));
      await link.close();
      await service.close();
    }
  }
} finally {
  await browser.close();
}
await writeFile(
  process.env.BENCH_OUTPUT || "/tmp/ability-browser.json",
  JSON.stringify(
    {
      description:
        "Two Chromium clients; controlled authoritative forces; AI held stationary for repeatability. Application delay, not Internet/TCP emulation.",
      results,
    },
    null,
    2,
  ),
);
console.log(results.map(({ diagnostics, trace, ...r }) => r));
