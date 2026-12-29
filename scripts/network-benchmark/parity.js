// Real wall-clock loopback. Example: PORT=5173 SECONDS_PER_MODE=1200 node scripts/network-benchmark/parity.js zombies
import { chromium } from "playwright";
import { createLobbyServer } from "../../server/index.js";
import { spawnZombie } from "../../src/zombies.js";
import { lobbySizes } from "../../src/multiplayer-protocol.js";
import { MULTIPLAYER_MODES } from "../../src/mode-catalog.js";
import { PerformanceObserver } from "node:perf_hooks";

const modes = process.argv.slice(2),
  env = process.env;
const seconds = Number(env.SECONDS_PER_MODE || 8),
  lag = Number(env.LAG || 0);
let seed = 7391;
Math.random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const service = createLobbyServer({
  diagnostics: true,
  snapshotHz: Number(env.HZ || 10),
});
await new Promise((resolve) => service.server.listen(0, "127.0.0.1", resolve));
const gc = { count: 0, ms: 0, max: 0 };
const observer = new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    gc.count++;
    gc.ms += e.duration;
    gc.max = Math.max(gc.max, e.duration);
  }
});
observer.observe({ entryTypes: ["gc"] });
const browser = await chromium.launch({
  executablePath: env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const mode of modes.length ? modes : MULTIPLAYER_MODES) {
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 3,
      hasTouch: true,
    });
    page.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await page.route("**/app-config.json", (r) =>
      r.fulfill({
        json: {
          multiplayerUrl: "ws://127.0.0.1:" + service.server.address().port,
        },
      }),
    );
    await page.addInitScript(() => {
      localStorage.setItem(
        "elemental-settings",
        JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
      );
      HTMLElement.prototype.requestFullscreen = undefined;
    });
    await page.goto("http://127.0.0.1:" + (env.PORT || 5173) + "/?netdebug=1", {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page.waitForFunction(() => window.__app?.screen === "home");
    await page.evaluate(async (mode) => {
      await (
        await import("/src/characters.js")
      ).charactersReady;
      await __app.openLobby(mode === "crowd" ? "zombies" : mode, false, {
        action: "create",
      });
    }, mode);
    await page.waitForFunction(() => __app.lobby?.state);
    const room = Array.from(service.rooms.values()).find((r) => r.population);
    room.capacity = mode === "ffa" ? 2 : Math.max(...lobbySizes(room.mode));
    function start() {
      room.startBattle();
      if (mode === "crowd")
        for (let i = 0; i < 160; i++) spawnZombie(room.game);
    }
    await page.evaluate(
      ({ lag, kbps }) => {
        const client = __app.lobby,
          ws = client.socket,
          send = ws.send.bind(ws),
          receive = ws.onmessage;
        if (lag || kbps) {
          let n = 0,
            last = 0;
          ws.send = (data) => setTimeout(() => send(data), lag / 2);
          ws.onmessage = (e) => {
            n++;
            const now = performance.now();
            // Preserve WS ordering, add a periodic stall and optional throughput ceiling.
            last = Math.max(
              last + (kbps ? (8 * e.data.length) / kbps : 0),
              now +
                lag *
                  (0.5 + 0.32 * Math.sin(n * 1.84) + (n % 27 === 0 ? 1.3 : 0)),
            );
            setTimeout(() => receive(e), last - now);
          };
        }
        const renderer = __arena.renderer,
          draw = renderer.draw.bind(renderer);
        let previous = new Map(),
          last,
          previousLocal;
        window.reset = () => {
          client.diagnostics.reset();
          last = null;
          window.measure = {
            frames: [],
            draw: 0,
            stationary: 0,
            moving: 0,
            shots: 0,
            stuckShots: 0,
            peak: 0,
            fallback: 0,
            active: 0,
          };
        };
        reset();
        renderer.draw = (g, ...rest) => {
          const now = performance.now(),
            s = measure;
          if (last) s.frames.push(now - last);
          last = now;
          s.peak = Math.max(s.peak, g.fighters.length);
          for (const a of g.fighters) {
            if (a === g.player || !a.alive) continue;
            const p = previous.get(a.id);
            if (p && Math.hypot(a.vx, a.vy) > 30) {
              s.moving++;
              if (p.x === a.x && p.y === a.y) s.stationary++;
            }
            previous.set(a.id, { x: a.x, y: a.y });
          }
          if (previous.size > 2 * g.fighters.length + 100) previous.clear();
          const shot = g.projectiles[0];
          if (shot && previousLocal && shot.owner?.id === previousLocal.id) {
            s.shots++;
            if (previousLocal.x === shot.x && previousLocal.y === shot.y)
              s.stuckShots++;
          }
          previousLocal = shot && { x: shot.x, y: shot.y, id: shot.owner?.id };
          if (g.player.alive && !g.finished) {
            s.active++;
            if (!client.prediction.presentation()) s.fallback++;
          }
          const t = performance.now();
          draw(g, ...rest);
          s.draw += performance.now() - t;
        };
        window.read = () => {
          const s = measure,
            a = s.frames.sort((x, y) => x - y),
            n = a.length;
          const mean = (v) => v.reduce((x, y) => x + y, 0) / v.length;
          const result = {
            fps: 1000 / mean(a),
            low: 1000 / mean(a.slice(-Math.ceil(n * 0.01))),
            p50: a[Math.floor(n * 0.5)],
            p95: a[Math.floor(n * 0.95)],
            p99: a[Math.floor(n * 0.99)],
            draw: s.draw / n,
            paused: s.stationary / s.moving,
            shotPause: s.stuckShots / s.shots,
            shotFrames: s.shots,
            peak: s.peak,
            fallback: s.fallback / s.active,
            client: client.diagnostics.report(),
          };
          reset();
          return result;
        };
      },
      { lag, kbps: Number(env.KBPS || 0) },
    );
    start();
    await page.waitForFunction(() => __app.lobby.state.phase === "battle");
    await page.waitForTimeout(1200);
    await page.evaluate(() => reset());
    service.metrics.reset();
    let rounds = 1,
      sample = performance.now(),
      i = 0;
    const begin = sample;
    const keys = ["d", "s", "a", "w"];
    while (true) {
      const key = keys[i++ % 4];
      await page.keyboard.down(key);
      await page.evaluate(() => {
        __app.lobby.send({ kind: "strike" });
        __app.lobby.send({ kind: "startCharge" });
      });
      await page.waitForTimeout(440);
      await page.keyboard.up(key);
      await page.evaluate(() => __app.lobby.send({ kind: "releaseCharge" }));
      await page.waitForTimeout(110);
      if (room.phase === "results") {
        room.preparedGame = null;
        room.createLobby();
        start();
        rounds++;
      }
      const now = performance.now(),
        elapsed = (now - begin) / 1000;
      if (now - sample >= 30000 || elapsed >= seconds) {
        const report = await page.evaluate(() => read());
        console.log(
          JSON.stringify({
            mode,
            lag,
            elapsed,
            rounds,
            ...report,
            server: service.metrics.report(),
            gc,
            heap: process.memoryUsage().heapUsed,
          }),
        );
        sample = now;
        service.metrics.reset();
      }
      if (elapsed >= seconds) break;
    }
    await page.close();
  }
} finally {
  observer.disconnect();
  await browser.close();
  await service.close();
}
