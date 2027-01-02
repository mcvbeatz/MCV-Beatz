// Run against a local Vite dev server. No player sessions or public traffic.
import { chromium } from "playwright";
import { MODES } from "../src/mode-catalog.js";
const port = process.env.PORT || 5173;
const selected = process.argv.slice(2);
// Optional wall-time sample ends early if the match actually ends.
const sampleMs = Number(process.env.SAMPLE_MS || 0);
const portrait = process.env.PORTRAIT === "1";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: portrait
      ? { width: 390, height: 844 }
      : { width: 844, height: 390 },
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map(
        ({ name, value }) => [name, value],
      ),
    );
  page.on("pageerror", (e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
  await page.route("**/app-config.json", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(3000);
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ orientation: "auto", music: 0, sfx: 0 }),
    );
    HTMLElement.prototype.requestFullscreen = undefined;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        const start = performance.now();
        cb(t);
        if (cb.name === "frame" && window.samples)
          samples.push([
            t,
            performance.now() - start,
            window.__arena.game.time,
          ]);
      });
  });
  const loadStart = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?mode=duel`);
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.evaluate(async () => {
    await (
      await import("/src/characters.js")
    ).charactersReady;
    document.querySelector("#begin-btn").click();
    const renderer = __arena.renderer,
      draw = renderer.draw.bind(renderer);
    renderer.draw = (...args) => {
      const t = performance.now();
      const g = args[0],
        previous = g.spectatorFocus;
      if (window.pan)
        g.spectatorFocus = { x: 950 + 120 * Math.sin(t / 1000), y: 1525 };
      draw(...args);
      if (window.pan) g.spectatorFocus = previous;
      if (window.samples) window.drawMs += performance.now() - t;
    };
  });
  console.error("Ready after (ms)", Date.now() - loadStart);
  // Optional real navigation/restart check. Sample the same setup screen after
  // collection so transient DOM/canvas objects don't count as persistent leaks.
  for (let i = 0; i < Number(process.env.RESTARTS || 0); i++) {
    await page.evaluate(
      async (mode) => {
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        __app.chooseMode(mode);
        await frame();
        document.getElementById("begin-btn").click();
        if (__app.screen !== "battle" || __arena.game.mode !== mode)
          throw new Error("Mode switch failed");
        for (let j = 0; j < 10; j++) await frame();
        __app.chooseMode("duel");
        await frame();
        await frame();
      },
      ["duel", "dungeon", "zombies"][i % 3],
    );
    await cdp.send("HeapProfiler.collectGarbage");
    const sample = await metrics();
    console.log(
      JSON.stringify({
        restart: i + 1,
        listeners: sample.JSEventListeners,
        nodes: sample.Nodes,
        retainedMiB: sample.JSHeapUsedSize / 1048576,
      }),
    );
  }
  if (process.env.RESTARTS)
    await page.evaluate(() => document.getElementById("begin-btn").click());
  for (const mode of selected.length
    ? selected
    : [...Object.keys(MODES), "crowd", "pan", "dense", "menu"]) {
    const result = await page.evaluate(async (mode) => {
      const { Combat } = await import("/src/combat.js");
      const { lobbySizes } = await import("/src/multiplayer-protocol.js");
      const { spawnZombie } = await import("/src/zombies.js");
      const { reviewedColors } = await import("/src/elemental-colors.js");
      const { materialMasksReady } = await import(
        "/src/material-cosmetic-renderer.js"
      );
      let seed = 83912;
      const random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      window.pan = mode === "pan";
      const crowd = ["crowd", "dense", "pan"].includes(mode),
        name = crowd ? "zombies" : mode;
      Math.random = random;
      const players = lobbySizes(name).at(-1);
      const g = __arena.game;
      if (mode === "menu") __app.chooseMode("duel");
      else {
        const next = new Combat({
          mode: name,
          players,
          size: name === "gauntlet-team" ? players : players / 2,
          random,
        });
        for (const key of Object.keys(g)) delete g[key];
        Object.assign(g, next);
        g.portals.game = g;
        if (crowd) {
          g.zombies.rate = 100;
          for (let i = 0; i < 160; i++) {
            const a = spawnZombie(g);
            if (mode === "dense") {
              a.x = 200 + (i % 16) * 34;
              a.y = 1470 + Math.floor(i / 16) * 47;
            }
          }
        }
        const colors = reviewedColors();
        for (const a of g.fighters)
          if (!a.zombieEnemy) {
            const items = colors.filter(
              (t) => t.element === a.element && !t.fade,
            );
            if (items.length) await materialMasksReady(a.element);
            a.cosmeticAura = "gold";
            a.cosmetics = Object.fromEntries(items.map((c) => [c.slot, c.id]));
          }
        for (const a of g.fighters) {
          if (a.element === "fire" && !a.zombieEnemy)
            a.cosmetics = {
              outfit: "fire:outfit:azure",
              skin: "fire:skin:jade",
            };
        }
        const update = Combat.prototype.update.bind(g);
        g.update = (...args) => {
          const t = performance.now();
          update(...args);
          if (window.samples) window.simMs += performance.now() - t;
        };
      }
      return { map: g.mapId, initial: g.fighters.length };
    }, mode);
    await page.waitForTimeout(550);
    const before = await metrics();
    const data = await page.evaluate(async (sampleMs) => {
      const mutations = new MutationObserver(
        (records) => (writes += records.length),
      );
      let writes = 0;
      mutations.observe(document.body, {
        childList: true,
        attributes: true,
        subtree: true,
      });
      const g = __arena.game;
      window.samples = [];
      let peak = g.fighters.length;
      window.simMs = 0;
      window.drawMs = 0;
      await new Promise((resolve) => {
        function wait() {
          peak = Math.max(peak, g.fighters.length);
          if (
            sampleMs
              ? samples.length > 1 &&
                (g.finished || samples.at(-1)[0] - samples[0][0] >= sampleMs)
              : samples.length >= 36
          )
            resolve();
          else requestAnimationFrame(wait);
        }
        wait();
      });
      const frames = samples;
      window.samples = null;
      mutations.disconnect();
      const n = frames.length,
        wall = frames.at(-1)[0] - frames[0][0];
      const times = frames.map((x) => x[1]).sort((a, b) => a - b);
      const gaps = frames
        .slice(1)
        .map(([t], i) => t - frames[i][0])
        .sort((a, b) => a - b);
      const frame = (p) => gaps[Math.ceil(gaps.length * p) - 1];
      return {
        frameP50: frame(0.5),
        frameP95: frame(0.95),
        frameP99: frame(0.99),
        lowFps: 1000 / frame(0.99),
        fps: ((n - 1) * 1000) / wall,
        ratio: ((frames.at(-1)[2] - frames[0][2]) * 1000) / wall,
        n,
        peak,
        wallMs: wall,
        gameSeconds: frames.at(-1)[2] - frames[0][2],
        writes: writes / n,
        js: times.reduce((a, b) => a + b) / n,
        p95: times[Math.ceil(n * 0.95) - 1],
        sim: simMs / n,
        draw: drawMs / n,
        final: g.fighters.length,
        finished: g.finished,
      };
    }, sampleMs);
    const after = await metrics();
    await cdp.send("HeapProfiler.collectGarbage");
    const collected = await metrics();
    console.log(
      JSON.stringify(
        {
          mode,
          ...result,
          ...data,
          layout:
            (1000 * (after.LayoutDuration - before.LayoutDuration)) / data.n,
          style:
            (1000 * (after.RecalcStyleDuration - before.RecalcStyleDuration)) /
            data.n,
          listeners: after.JSEventListeners,
          heap: after.JSHeapUsedSize / 1048576,
          retainedMiB: collected.JSHeapUsedSize / 1048576,
          liveListeners: collected.JSEventListeners,
        },
        (_, v) => (typeof v === "number" ? +v.toFixed(3) : v),
      ),
    );
  }
} finally {
  await browser.close();
}
