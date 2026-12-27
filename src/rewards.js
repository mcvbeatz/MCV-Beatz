import { reviewedColors } from "./elemental-colors.js";
import { FIRE_COSMETICS } from "./fire-cosmetics.js";
import { FORMS, ORIGINS, mastery } from "./progression.js";
import { nameOf } from "./combat.js";
const definitions = [
  [
    "flawless",
    "Combat",
    "Untouched",
    "Win without losing health or being felled.",
    1,
    "frame",
    "Pristine gold",
    "✧",
  ],
  [
    "five",
    "Combat",
    "Five Fallen",
    "Eliminate five opponents in one completed match.",
    5,
    "badge",
    "Arena striker",
    "⚔",
  ],
  [
    "origins",
    "Combat",
    "Six Paths",
    "Win starting with each of the six original elements.",
    6,
    "title",
    "Sixfold Champion",
    "✶",
  ],
  [
    "fusion",
    "Fusion",
    "A New Form",
    "Perform your first successful fusion.",
    1,
    "badge",
    "Fusion spark",
    "◇",
  ],
  [
    "tier",
    "Fusion",
    "Third Ascension",
    "Fuse into a Level III elemental.",
    3,
    "frame",
    "Ascendant violet",
    "◈",
  ],
  [
    "forms",
    "Fusion",
    "Many Faces",
    "Participate as five distinct fusion forms in completed matches.",
    5,
    "title",
    "Shapeshifter",
    "✦",
  ],
  [
    "master",
    "Fusion",
    "Elemental Master",
    "Reach mastery Level 20 with one elemental.",
    1,
    "decoration",
    "Master constellation",
    "✷",
  ],
  [
    "waves",
    "Survival",
    "Beyond the Waves",
    "Complete Solo Waves successfully.",
    1,
    "title",
    "Wavebreaker",
    "≈",
  ],
  [
    "zombies",
    "Survival",
    "Cold Resolve",
    "Survive three minutes in a completed Zombies run.",
    180,
    "aura",
    "Glacial halo",
    "❄",
  ],
  [
    "night",
    "Survival",
    "Dawnbringer",
    "Win Survive the Night without being converted (Light or Spirit).",
    1,
    "aura",
    "Dawn halo",
    "☀",
  ],
  [
    "flags",
    "Objectives",
    "Standard Bearer",
    "Capture three flags across completed matches.",
    3,
    "badge",
    "Golden standard",
    "⚑",
  ],
  [
    "gridiron",
    "Objectives",
    "End Zone",
    "Win a Gridiron match.",
    1,
    "title",
    "Field Champion",
    "◆",
  ],
  [
    "race",
    "Objectives",
    "Sky Circuit",
    "Win Turnpike Racing.",
    1,
    "frame",
    "Sky silver",
    "➜",
  ],
  [
    "dungeon",
    "Exploration",
    "Vaultbreaker",
    "Complete the Dungeon.",
    1,
    "badge",
    "Vault key",
    "⚿",
  ],
  [
    "final",
    "Exploration",
    "Stone Unbound",
    "Defeat the Dungeon’s final boss.",
    1,
    "aura",
    "Emerald halo",
    "✧",
  ],
  [
    "ten",
    "Long-term",
    "Contender",
    "Win ten eligible matches.",
    10,
    "title",
    "Contender",
    "★",
  ],
  [
    "fifty",
    "Long-term",
    "Arena Legend",
    "Win fifty eligible matches.",
    50,
    "decoration",
    "Legend’s orbit",
    "✺",
  ],
  [
    "six",
    "Long-term",
    "Origin Master",
    "Reach mastery Level 20 with all six original elements.",
    6,
    "title",
    "Master of Origins",
    "✹",
  ],
];
export const ACHIEVEMENTS = definitions.map(
  ([id, category, name, description, goal, slot, rewardName, symbol]) => ({
    id,
    category,
    name,
    description,
    goal,
    slot,
    rewardName,
    symbol,
    reward: `achievement:${id}`,
  }),
);
export function achievementProgress(a, state) {
  if (state.achievements[a.id]) return a.goal;
  const objective = (mode, key) => state.modes[mode]?.objectives[key] || 0;
  const best = (mode, key) => state.modes[mode]?.bests[key]?.value || 0;
  const values = {
    flawless: Number(!!state.feats?.flawless),
    five: state.feats?.maxKills || 0,
    origins: state.baseWins.length,
    fusion: state.fusionCount,
    tier: state.highestTier > 1 ? state.highestTier : 0,
    forms: state.fusionForms.length,
    master: Object.values(state.mastery).filter(
      (xp) => mastery(xp).level === 20,
    ).length,
    waves: objective("gauntlet", "completions"),
    zombies: best("zombies", "survival"),
    night: objective("corruption", "lightVictories"),
    flags: objective("ctf", "captures"),
    gridiron: objective("gridiron", "victories"),
    race: objective("turnpike", "victories"),
    dungeon: objective("dungeon", "completions"),
    final: objective("dungeon", "finalBoss"),
    ten: state.totals.wins,
    fifty: state.totals.wins,
    six: ORIGINS.filter((e) => mastery(state.mastery[e]).level === 20).length,
  };
  return Math.min(a.goal, values[a.id] || 0);
}
export function legacyCosmeticCatalog() {
  return [
    ...ACHIEVEMENTS.map((a) => ({
      id: a.reward,
      slot: a.slot,
      name: a.rewardName,
      symbol: a.symbol,
      source: a.name,
      tone: ["zombies", "race"].includes(a.id)
        ? "ice"
        : a.id === "tier"
          ? "violet"
          : a.id === "final"
            ? "emerald"
            : "gold",
    })),
    ...FORMS.flatMap((e) =>
      [
        {
          level: 5,
          slot: "badge",
          name: `${nameOf(e)} Bronze`,
          tone: "bronze",
          symbol: "◆",
        },
        {
          level: 10,
          slot: "frame",
          name: `${nameOf(e)} Silver`,
          tone: "silver",
          symbol: "◇",
        },
        {
          level: 15,
          slot: "aura",
          name: `${nameOf(e)} Gold Halo`,
          tone: "gold",
          symbol: "☀",
        },
        {
          level: 20,
          slot: "decoration",
          name: `${nameOf(e)} Master`,
          title: `Master of ${nameOf(e)}`,
          tone: "gold",
          symbol: "✷",
        },
      ].map((c) => ({
        ...c,
        element: e,
        id: `mastery:${e}:${c.level}`,
        source: `${nameOf(e)} mastery Level ${c.level}`,
      })),
    ),
  ];
}

export const COSMETIC_GROUPS = [
  ["aura", "Auras & Halos", "light"],
  ["attack", "Melee trail colors", "strike"],
  ["outfit", "Fire colors", "fire"],
  ["materials", "Elemental colors", "fusion"],
];
export function cosmeticCatalog() {
  return [
    ...FIRE_COSMETICS,
    ...reviewedColors(),
    ...legacyCosmeticCatalog().filter((c) => c.slot === "aura"),
    ...FORMS.map((element) => ({
      id: `visible:early:${element}`,
      slot: "aura",
      element,
      level: 2,
      name: `${nameOf(element)} Silver Halo`,
      tone: "silver",
      symbol: "☀",
      source: `${nameOf(element)} mastery Level 2`,
    })),
    {
      id: "visible:fusion",
      slot: "aura",
      achievement: "fusion",
      name: "Ascension Halo",
      tone: "violet",
      symbol: "◇",
      source: "A New Form achievement",
    },
    {
      id: "visible:ten",
      slot: "aura",
      achievement: "ten",
      name: "Contender Halo",
      tone: "rose",
      symbol: "☀",
      source: "Win ten eligible matches",
    },
    {
      id: "visible:five",
      slot: "attack",
      achievement: "five",
      name: "Emerald weapon trail",
      tone: "emerald",
      symbol: "⚔",
      source: "Five Fallen achievement",
    },
    {
      id: "visible:light:5",
      slot: "attack",
      element: "light",
      level: 5,
      name: "Azure weapon trail",
      tone: "ice",
      symbol: "⚔",
      source: "Light mastery Level 5",
    },
    {
      id: "visible:light:10",
      slot: "attack",
      element: "light",
      level: 10,
      name: "Violet weapon trail",
      tone: "violet",
      symbol: "⚔",
      source: "Light mastery Level 10",
    },
  ];
}
export function unlockVisibleCosmetics(state, date) {
  const unlocked = [];
  for (const c of cosmeticCatalog())
    if (!c.hidden && (
      (c.achievement && state.achievements[c.achievement]) ||
      (c.level && mastery(state.mastery[c.element] || 0).level >= c.level)
    ))
      if (!state.unlocks[c.id]) {
        state.unlocks[c.id] = date;
        unlocked.push(c.id);
      }
  return unlocked;
}
