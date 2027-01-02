// Capture the same controlled game state on two revisions using the actual renderer.
// Run against a Vite dev server. Each arena includes the real collision geometry.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const dir = process.argv[2] || "test-results/arenas";
const port = process.env.PORT || 5173;
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const scenes = {
  classic: [410, 400],
  garden: [790, 860],
  tower: [392, 688],
  volcano: [760, 400],
  temple: [655, 390, "war"],
  skykeep: [636, 435],
  waves: [438, 414, "gauntlet"],
  dungeon: [464, 1530, "dungeon"],
  corruption: [1040, 680, "corruption"],
  evergreen: [1060, 680, "ctf"],
  gridiron: [880, 540, "gridiron"],
  turnpike: [null, null, "turnpike"],
  flood: [392, 688],
};
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 660 },
    deviceScaleFactor: 1.5,
  });
  page.on("pageerror", (e) => console.error(e));
  await page.route("**/app-config.json", (r) => r.fulfill({ json: {} }));
  await page.goto("http://127.0.0.1:" + port + "/?mode=duel");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  await page.evaluate(async () => {
    await (
      await import("/src/characters.js")
    ).charactersReady;
    const { Renderer } = await import("/src/render.js");
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, {
      width: "960px",
      height: "660px",
      position: "fixed",
      left: 0,
      top: 0,
    });
    document.body.append(canvas);
    window.r = new Renderer(canvas);
    if (r.graphics) r.graphics.preset = "balanced";
  });
  for (const [kind, [x, y, mode]] of Object.entries(scenes)) {
    const data = await page.evaluate(
      async ({ kind, x, y, mode }) => {
        const { Combat, makeFighter } = await import("/src/combat.js");
        const mapId = kind === "flood" ? "tower" : kind;
        const g = new Combat({
          mode: mode || "duel",
          mapId,
          element: kind === "temple" ? "light" : "water",
          enemyElement: "dark",
          random: () => 0.4,
        });
        const a = g.player;
        if (x !== null) Object.assign(a, { x, y });
        const b = makeFighter("two", "fire", 1, a.x + 176, a.y - 56);
        Object.assign(a, { displayName: "MCV", fx: 1, fy: 0 });
        Object.assign(b, { fx: -1, fy: 0 });
        if (kind === "garden") {
          a.x = 742;
          a.y = 1130;
          b.x = 846;
          b.y = 1034;
        }
        if (kind === "turnpike") {
          b.x = g.fighters[1].x;
          b.y = g.fighters[1].y;
        }
        if (kind === "dungeon") {
          b.x = a.x + 100;
          b.y = a.y + 5;
        }
        if (!mode) g.fighters = [a, b];
        g.time = 4;
        if (kind === "flood")
          g.hazards = [
            { kind: "flood", owner: a, x: a.x + 75, y: a.y, r: 560, life: 8 },
          ];
        r.draw(g);
        await r.environment?.ready;
        r.draw(g);
        return r.canvas.toDataURL("image/jpeg", 0.94).split(",")[1];
      },
      { kind, x, y, mode },
    );
    await writeFile(dir + "/" + kind + ".jpg", Buffer.from(data, "base64"));
    console.log(kind);
  }
} finally {
  await browser.close();
}
