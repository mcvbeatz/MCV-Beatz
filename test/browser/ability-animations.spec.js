import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";

test("ability effects animate on the battle canvas without moving fighters or changing health", async ({
  page,
}, info) => {
  await page.goto("/?mode=duel");
  await page.waitForFunction(() => window.__app?.screen === "setup");
  const result = await page.evaluate(async () => {
    await (
      await import("/src/characters.js")
    ).charactersReady;
    const { makeFighter } = await import("/src/combat.js");
    const g = __arena.game,
      r = __arena.renderer;
    g.update = () => {};
    g.map = null;
    g.tokens = [];
    g.events = [];
    const sheet = document.createElement("canvas");
    sheet.width = 1080;
    sheet.height = 800;
    const c = sheet.getContext("2d");
    const snapshots = {};
    const check = (name, element, enemy, prepare) => {
      const a = makeFighter("player", element, 0, 390, 355),
        b = makeFighter("enemy", enemy, 1, 632, 355);
      a.fx = 1;
      a.fy = 0;
      b.fx = -1;
      b.fy = 0;
      g.player = a;
      g.fighters = [a, b];
      g.hazards = [];
      g.projectiles = [];
      g.waves = [];
      g.effects = [];
      g.portals.portals = [];
      g.time = 2;
      const frames = [];
      for (const phase of [0, 1, 2]) {
        g.time = 2 + phase * 0.08;
        prepare(a, b, phase);
        const state = [a.x, a.y, a.hp, b.x, b.y, b.hp].join();
        r.draw(g);
        if (state !== [a.x, a.y, a.hp, b.x, b.y, b.hp].join())
          throw Error("render mutated combat state");
        const x = (Object.keys(snapshots).length % 2) * 540,
          y = Math.floor(Object.keys(snapshots).length / 2) * 200;
        if (phase === 1)
          c.drawImage(r.canvas, 242, 214, 540, 200, x, y, 540, 200);
        frames.push(r.ctx.getImageData(310, 220, 410, 190).data);
      }
      snapshots[name] = frames
        .slice(1)
        .map((frame, i) =>
          frame.reduce((n, v, j) => n + (v !== frames[i][j]), 0),
        );
    };
    check("Sonic Boom", "air", "earth", (a, b, i) => {
      g.waves = [
        {
          originX: a.x,
          originY: a.y,
          fx: 1,
          fy: 0,
          halfAngle: 0.56,
          radius: 165,
        },
      ];
    });
    check("Tornado", "cloud", "fire", () => {
      g.projectiles = [{ kind: "tornado", x: 512, y: 355, r: 37 }];
    });
    check("Speed Burst", "blaze", "earth", (a, b, i) => {
      a.x = 565;
      b.x = 680;
      g.effects = Array.from({ length: 24 }, (_, k) => ({
        kind: "flame-trail",
        x: a.x - 9 * k,
        y: a.y,
        life: 0.45 - 0.015 * k,
        max: 0.45,
      }));
    });
    check("Reflect", "mirror", "light", (a, b, i) => {
      if (!i) g.damage(b, a, 10, true);
      g.effects.find((e) => e.kind === "reflect-beam").life = 0.3 - 0.09 * i;
    });
    check("Vog", "earth", "smoke", (a, b, i) => {
      g.effects = [
        {
          kind: "vog-dispersal",
          x: 512,
          y: 350,
          r: 100,
          life: 0.6 - 0.22 * i,
          max: 0.6,
        },
      ];
    });
    check("Cooling Touch", "water", "fire", (a, b, i) => {
      g.effects = [
        {
          kind: "cooling",
          x: 512,
          y: 355,
          r: 66,
          life: [1.5, 1.12, 0.52][i],
          max: 1.55,
        },
      ];
    });
    check("Void Mantle", "abyssal", "light", (a, b) => {
      a.x = 485;
      b.x = 538;
      a.shield = 1;
      a.shieldHp = 65;
      a.shieldKind = "void";
      a.shieldTime = 1;
      b.mantleSource = a;
    });
    check("Life Spring", "sanctuary", "light", (a, b, i) => {
      g.hazards = [{ kind: "spring", x: 510, y: 340, r: 85, createdAt: 2 }];
    });
    g.hazards = [];
    g.effects = [];
    g.fighters = [(g.player = makeFighter("player", "light", 0, 385, 350))];
    g.portals.portals = [
      { id: 1, owner: "player", x: 405, y: 350, r: 25, opensAt: 0 },
      { id: 2, owner: "player", x: 610, y: 350, r: 25, opensAt: 0 },
    ];
    const traveller = g.player;
    const frame = () => {
      r.draw(g);
      const pixels = r.ctx.getImageData(300, 240, 430, 160).data;
      traveller.alive = false;
      r.draw(g);
      traveller.alive = true;
      const empty = r.ctx.getImageData(300, 240, 430, 160).data;
      let x = 0,
        count = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] !== empty[i]) {
          x += 300 + ((i / 4) % 430);
          count++;
        }
      return count ? x / count : null;
    };
    g.portals.enter(traveller, { x: 374, y: 350 });
    const entry = frame();
    g.time += 0.14;
    const inside = frame();
    g.time += 0.04;
    g.portals.tick(traveller, 0.18);
    g.time += 0.03;
    const exit = frame();
    g.time += 0.25;
    const outside = frame();
    const { drawSmoke } = await import("/src/battle-effects.js");
    const smoke = document.createElement("canvas").getContext("2d");
    g.effects = [
      {
        kind: "vog-dispersal",
        x: traveller.x,
        y: traveller.y,
        r: 100,
        max: 0.6,
      },
    ];
    const coverage = [0.6, 0.3, 0].map((life) => {
      g.effects[0].life = life;
      return drawSmoke(smoke, g, g.time);
    });
    return {
      coverage,
      snapshots,
      entry,
      inside,
      exit,
      outside,
      image: sheet.toDataURL().split(",")[1],
    };
  });
  await writeFile(
    info.outputPath("effects.png"),
    Buffer.from(result.image, "base64"),
  );
  for (const [name, changes] of Object.entries(result.snapshots))
    expect(Math.min(...changes), name).toBeGreaterThan(100);
  expect(result.coverage).toEqual([1, 0.25, 0]);
  expect(result.inside).toBeGreaterThan(result.entry);
  expect(result.inside).toBeLessThan(410);
  expect(result.exit).toBeGreaterThan(600);
  expect(result.exit).toBeLessThan(result.outside);
});
