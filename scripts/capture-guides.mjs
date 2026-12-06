// Run against the local Vite server to refresh real in-game tutorial images.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
await page.addInitScript(() => {
  Math.random = () => 0.35;
});
const modesOnly = process.argv.includes("--modes-only");
const onlyElement = process.argv.find((a) => a.startsWith("--element="))?.slice(10);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await mkdir("public/guides", { recursive: true });
await page.goto(process.env.GUIDE_URL || "http://127.0.0.1:5173/");
await page.waitForFunction(() => window.__app?.screen === "home");
await page.evaluate(async () => {
  await (
    await import("/src/characters.js")
  ).charactersReady;
});
const modes = [
  "boss",
  "ctf",
  "gauntlet",
  "gauntlet-team",
  "roulette",
  "ffa",
  "tdm",
  "war",
  "rush",
  "corruption",
  "duel",
  "fused",
  "fused3",
  "team",
];
async function start(mode, element) {
  await page.evaluate(({ mode }) => __app.chooseMode(mode), { mode });
  if (element) await page.locator(`[data-element="${element}"]`).click();
  await page.locator("#begin-btn").click();
  await page.evaluate(() => {
    __arena.game.countdown = 0; // Capture the mode in progress, after its countdown.
    __arena.game.ai = () => {};
    __arena.game.update = () => {};
  });
}
async function capture(name) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page
    .locator("#arena-panel")
    .screenshot({ path: `public/guides/${name}.png` });
}
for (const [i, mode] of (onlyElement ? [] : modes).entries()) {
  await page.evaluate(
    ({ i, mode }) => {
      Math.random = () => (mode === "war" ? 0.999 : [0.05, 0.45, 0.85][i % 3]);
    },
    { i, mode },
  );
  await start(
    mode,
    mode === "war" ? "water" : mode === "corruption" ? "light" : undefined,
  );
  await page.evaluate(async (mode) => {
    const g = __arena.game;
    if (mode === "war") {
      g.time = 10;
      (await import("/src/war.js")).updateWar(g, 0);
    }
    if (mode === "roulette") {
      g.time = 20;
      const { updateAdvanced } = await import("/src/advanced-modes.js");
      updateAdvanced(g);
    }
    if (mode === "corruption") {
      g.time = 7;
      g.corruptionStarted = true;
      g.corrupt(g.fighters[1]);
      g.player.hp = 1;
    }

    if (mode === "ctf") {
      g.player.x = g.flags[1].x;
      g.player.y = g.flags[1].y;
      g.updateFlags?.();
    }
  }, mode);
  await capture(mode);
}
if (!modesOnly) {
  const origins = ["water", "dark", "fire", "air", "earth", "light"];
  const fusions = [
    "mud",
    "spirit",
    "mirror",
    "sun",
    "blaze",
    "cloud",
    "smoke",
    "gravity",
    "apparition",
  ];
  const thirds = [
    "demonic",
    "divine",
    "multi-dimensional",
    "lightning",
    "invincible",
    "phoenix",
    "terraformer",
    "sanctuary",
  ];
  for (const element of [...origins, ...fusions, ...thirds].filter((e) => !onlyElement || e === onlyElement)) {
    await start(
      origins.includes(element)
        ? "duel"
        : fusions.includes(element)
          ? "fused"
          : "fused3",
      element,
    );
    await page.evaluate((element) => {
      const g = __arena.game,
        a = g.player;
      if (element === "sanctuary") g.startCharge(a, "sanctuary");
      if (element === "terraformer") {
        g.placeChasm(a, 510, 350);
        g.time = 0.65;
        g.utility(a, true, "terraformer");
      }
      if (element === "earth" || element === "mirror")
        g.utility(a, true, "earth");
      if (["cloud", "mud", "gravity"].includes(element))
        g.area(
          a,
          1,
          element === "cloud"
            ? "flood"
            : element === "mud"
              ? "quicksand"
              : "gravity",
          140,
          8,
        );
      if (["spirit", "divine"].includes(element)) {
        g.portals.begin(a);
        g.portals.place(a, 450, 260);
        g.portals.place(a, 660, 450);
        g.time = 1;
        g.portals.update();
      }
    }, element);
    await capture(element);
  }
  if (!onlyElement) {
    await start("duel", "water");
    await capture("controls");
  }
}
await browser.close();
if (errors.length) throw new Error(errors.join("\n"));
console.log(
  onlyElement ? `Captured ${onlyElement} guide.` : `Captured ${modes.length + (modesOnly ? 0 : 24)} real game guide images.`,
);
