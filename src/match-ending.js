// Presentation only. No update(), collision, attack, objective or reward hooks run here.
export const MATCH_END_MS = 3000;
export const MATCH_END_RATE = 0.18;
const actorFields = [
  "id",
  "x",
  "y",
  "vx",
  "vy",
  "fx",
  "fy",
  "gaitDistance",
  "movingTime",
  "swing",
  "clash",
  "clashFx",
  "clashFy",
  "hitReact",
  "castTime",
  "castFx",
  "castFy",
  "burst",
  "burstX",
  "burstY",
  "shield",
  "charging",
  "charge",
  "draining",
  "drained",
  "teleportArrival",
  "blink",
  "dimension",
  "transit",
];
let serial = 0;
export const endingNow = (g) => g.matchClock?.() ?? Date.now();
export function captureMatchEnding(g) {
  if (g.matchEnding) return;
  const start = endingNow(g);
  g.matchEnding = {
    id: `${start}-${++serial}-${Math.random().toString(36).slice(2, 8)}`,
    start,
    end: start + MATCH_END_MS,
    time: g.time,
    fighters: g.fighters.map((a) =>
      Object.fromEntries(
        actorFields.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]),
      ),
    ),
    effects: g.effects.map((e) => ({ ...e })),
    projectiles: g.projectiles.map((p) => ({ ...p })),
    waves: g.waves.map((w) => ({ ...w })),
    deaths: g.fallenAnimations.map((d) => ({ ...d })),
  };
}
export function endingActive(g, now = endingNow(g)) {
  return !!(g.finished && g.matchEnding && now < g.matchEnding.end);
}
export function celebrationDelta(g, dt, now = endingNow(g)) {
  return g.matchEnding
    ? Math.min(Math.max(0, dt), Math.max(0, (now - g.matchEnding.end) / 1000))
    : dt;
}
export function endingScene(g, now = endingNow(g)) {
  if (!endingActive(g, now)) return null;
  const end = g.matchEnding,
    t = Math.max(0, (now - end.start) / 1000) * MATCH_END_RATE;
  const scene = Object.create(g);
  scene.finished = false; // Keep the live camera framing until the normal victory presentation.
  scene.endingVisual = true;
  scene.time = end.time + t;
  const originals = new Map(g.fighters.map((a) => [a.id, a]));
  scene.fighters = end.fighters.map((saved) => {
    const a = Object.assign(
      Object.create(originals.get(saved.id) || null),
      saved,
      { victory: false },
    );
    // A short, wall-checked cosmetic continuation, never authoritative movement.
    const speed = Math.hypot(saved.vx || 0, saved.vy || 0),
      step = Math.min(t, speed ? 28 / speed : 0);
    const to = {
      x: saved.x + (saved.vx || 0) * step,
      y: saved.y + (saved.vy || 0) * step,
    };
    if (!g.map?.lineClear || g.map.lineClear(saved, to, 18))
      Object.assign(a, to);
    a.gaitDistance = (saved.gaitDistance || 0) + speed * step;
    a.movingTime = (saved.movingTime || 0) + t;
    for (const k of [
      "swing",
      "clash",
      "hitReact",
      "castTime",
      "burst",
      "teleportArrival",
    ])
      a[k] = Math.max(0, (saved[k] || 0) - t);
    return a;
  });
  scene.player = scene.fighters.find((a) => a.id === g.player.id) || g.player;
  scene.effects = end.effects
    .map((e) => ({ ...e, life: Math.max(0, e.life - t) }))
    .filter((e) => e.life > 0);
  scene.projectiles = end.projectiles
    .map((p) => {
      const step = Math.min(t, Math.max(0, p.life));
      const to = { x: p.x + (p.dx || 0) * step, y: p.y + (p.dy || 0) * step };
      return {
        ...p,
        ...(!g.map?.lineClear || g.map.lineClear(p, to, p.r) ? to : {}),
        life: p.life - t,
      };
    })
    .filter((p) => p.life > 0);
  scene.waves = end.waves;
  scene.fallenAnimations = end.deaths
    .map((d) => ({ ...d, elapsed: d.elapsed + t }))
    .filter((d) => d.elapsed < d.duration);
  return scene;
}
