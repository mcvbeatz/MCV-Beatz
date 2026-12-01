// Decision cadence only: never modifies combat stats, movement or cooldowns.
export const AI_DIFFICULTY = Object.freeze({
  minimumMatches: 5,
  hardKD: 2,
  intervals: Object.freeze({ easy: 0.24, normal: 0.12, hard: 0 }),
});
export function difficultyFromStats(stats) {
  if (
    !stats ||
    !["kills", "deaths", "wins", "losses"].every(
      (k) => Number.isFinite(Number(stats[k])) && Number(stats[k]) >= 0,
    )
  )
    return "easy";
  if (Number(stats.wins) + Number(stats.losses) < AI_DIFFICULTY.minimumMatches)
    return "easy";
  const kd = Number(stats.kills) / Math.max(1, Number(stats.deaths));
  return kd < 1 ? "easy" : kd >= AI_DIFFICULTY.hardKD ? "hard" : "normal";
}
export function assignDifficulty(game, members) {
  const humans = [...members];
  const levels = humans
    .map((m) => (m.guest ? "easy" : m.difficulty || "easy"))
    .sort();
  game.aiDifficultyCache = { levels: levels.length ? levels : ["easy"] };
  const humanIds = new Set(humans.map((m) => m.actorId));
  const teams = new Map();
  for (const a of game.fighters)
    if (!humanIds.has(a.id) && !a.echo) {
      const group = ["ffa", "roulette", "turnpike"].includes(game.mode)
        ? "field"
        : a.team;
      const i = teams.get(group) || 0;
      teams.set(group, i + 1);
      a.aiDifficulty =
        game.aiDifficultyCache.levels[i % game.aiDifficultyCache.levels.length];
    }
}
export function waitForDecision(game, actor, dt) {
  if (!game.aiDifficultyCache) return false; // Offline/Practice unchanged.
  if (!actor.aiDifficulty) {
    const hash = [...String(actor.id)].reduce((n, c) => n + c.charCodeAt(0), 0);
    actor.aiDifficulty =
      game.aiDifficultyCache.levels[
        hash % game.aiDifficultyCache.levels.length
      ];
  }
  const cache = actor.aiSteeringCache;
  if (cache && game.time < cache.next) {
    game.move(actor, cache.x, cache.y, dt);
    return true;
  }
  actor.aiSteeringCache = {
    x: 0,
    y: 0,
    next: game.time + AI_DIFFICULTY.intervals[actor.aiDifficulty],
  };
  return false;
}
