// Isolate the draw path from AI, match length and network. Run the base revision
// on 5188 and the checkout on 5173. Interleave ABBA blocks to limit clock drift.
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
async function client(port) {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
  });
  await page.route("**/scene-benchmark", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><canvas style="width:844px;height:390px"></canvas>',
    }),
  );
  await page.goto("http://127.0.0.1:" + port + "/scene-benchmark");
  await page.evaluate(async () => {
    const { Renderer } = await import("/src/render.js");
    const { Combat } = await import("/src/combat.js");
    const { spawnZombie } = await import("/src/zombies.js");
    const r = new Renderer(document.querySelector("canvas"));
    await (
      await import("/src/characters.js")
    ).charactersReady;
    await r.environment?.ready;
    if (r.graphics) r.graphics.preset = "balanced";
    let game;
    window.setup = (id) => {
      const multi = id === "tower",
        dense = id === "dense";
      let state = 2632;
      const random = () =>
        (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      game = new Combat({
        mode: dense ? "zombies" : multi ? "tdm" : "duel",
        mapId: id === "flood" ? "tower" : id,
        element: "fire",
        enemyElement: "water",
        players: 8,
        size: 4,
        random,
      });
      const a = game.player;
      a.cosmetics = { outfit: "fire:outfit:azure", skin: "fire:skin:jade" };
      if (dense) {
        a.x = 460;
        a.y = 1700;
        for (let i = 0; i < 160; i++)
          Object.assign(spawnZombie(game), {
            x: 200 + (i % 16) * 34,
            y: 1470 + Math.floor(i / 16) * 47,
          });
      } else {
        game.fighters.forEach((f, i) =>
          Object.assign(f, {
            x: (id === "garden" ? 776 : 470) + i * 33,
            y: 630 + (i % 3) * 42,
          }),
        );
      }
      if (id === "flood")
        game.hazards = [
          { kind: "flood", owner: a, x: a.x + 75, y: a.y, r: 560, life: 10 },
        ];
      window.paint(2);
      return game.fighters.length;
    };
    window.paint = (count) => {
      const start = performance.now();
      for (let i = 0; i < count; i++) {
        game.time = 3 + i / 60;
        r.draw(game);
        // Wait for raster completion. These times include readback, unlike live FPS.
        r.ctx.getImageData(0, 0, 1, 1);
      }
      return (performance.now() - start) / count;
    };
  });
  return page;
}
try {
  const pages = [
    await client(process.env.BASE_PORT || 5188),
    await client(process.env.PORT || 5173),
  ];
  for (const id of ["garden", "tower", "flood", "dense"]) {
    const sizes = [];
    for (const p of pages)
      sizes.push(await p.evaluate((id) => window.setup(id), id));
    if (sizes[0] !== sizes[1]) throw Error("Mismatched actor counts");
    const data = [[], []];
    for (const j of [0, 1, 1, 0, 1, 0, 0, 1])
      data[j].push(await pages[j].evaluate(() => window.paint(16)));
    const med = data.map((a) => {
      a.sort((a, b) => a - b);
      return (a[1] + a[2]) / 2;
    });
    console.log(
      JSON.stringify({ id, actors: sizes[0], medianMs: med, blocks: data }),
    );
  }
} finally {
  await browser.close();
}
