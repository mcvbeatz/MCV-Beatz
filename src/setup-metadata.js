// Informational only. These predicates mirror combat's inherited-passive checks;
// none of these descriptions or ratings are used by the simulation.
import { recipe, hasPassive, burnImmune, COMBOS } from "./combat.js";
export function setupPassives(element) {
  const actor = { element, parts: recipe(element) };
  const has = (form) => hasPassive(actor, form);
  const entries = [];
  const add = (id, name, description) =>
    entries.push({ id, name, description });
  if (has("light"))
    add("light", "Shadowstep Immunity", "Your strikes bypass Shadow Step.");
  if (has("dark"))
    add("dark", "Shadow Affinity", "See other fighters through Vog.");
  if (has("air"))
    add(
      "air",
      "Flight",
      "Fly over ground hazards with faster movement and wider turns.",
    );
  if (has("earth")) {
    add(
      "earth",
      "Hard Skin",
      "Reduce incoming damage by 25%, except Invincible’s lightning weakness.",
    );
    add(
      "quicksand",
      "Quicksand Immunity",
      "Ignore quicksand’s damage and slowing effect.",
    );
  }
  if (burnImmune(actor))
    add("burn", "Burn Immunity", "Ignore contact burns, magma and Heatwave.");
  if (has("water")) {
    add("magma", "Cooling Touch", "Clear magma when you touch it.");
    add(
      "flood",
      "Water Affinity",
      "Move 25% faster in Flood without its slowing effect.",
    );
  }
  if (has("fire")) {
    add(
      "fire",
      "Contact Burn",
      "Burn susceptible fighters while touching them.",
    );
    add(
      "water",
      "Water Resistance",
      "Take 30% less Water ability damage after matchup modifiers.",
    );
    add(
      "vog",
      "Smoke Clearing",
      "Halve a Vog cloud’s remaining life on entry, once per cloud.",
    );
  }
  if (has("ice"))
    add(
      "drain",
      "Drain",
      "Steal health on contact; recover only the health actually drained.",
    );
  if (has("mud"))
    add(
      "venom",
      "Venomous Contact",
      "Contact poisons susceptible fighters for five seconds.",
    );
  if (has("spirit"))
    add(
      "spirit",
      "Angel Guard",
      "In elimination battles, guard surviving allies as a spirit after falling.",
    );
  if (has("mirror"))
    add(
      "mirror",
      "Reflect",
      "Return 40% of reflectable direct ability damage before defenses.",
    );
  if (has("apparition"))
    add("gravity", "Gravity Immunity", "Ignore Gravity x2 fields.");
  if (has("phoenix"))
    add(
      "rebirth",
      "Rebirth",
      "Your first fall restores half health, once per match.",
    );
  if (has("divine")) {
    add(
      "invisible",
      "Invisibility",
      "Hide at rest; movement, attacks and damage briefly reveal you.",
    );
    add(
      "immunity",
      "Divine Protection",
      "Resist burn, venom, Flash, contact shock and Flood’s harmful effects.",
    );
    add(
      "portals",
      "Portal Closure",
      "Tap another fighter’s portal to close it.",
    );
  }
  if (has("lightning"))
    add(
      "shock",
      "Contact Shock",
      "Stop susceptible fighters moving while they touch you.",
    );
  if (element === "lightning")
    add(
      "lightning",
      "Lightning Resistance",
      "Take 50% less damage from Lightning strikes.",
    );
  if (has("invincible"))
    add(
      "strength",
      "Double Melee Strength",
      "Deal double melee damage; Invincible moves 15% slower.",
    );
  if (element === "invincible")
    add(
      "weakness",
      "Lightning Weakness",
      "Lightning strikes bypass Reflect and Hard Skin, dealing 25% extra damage.",
    );
  if (has("sanctuary"))
    add(
      "aurora",
      "Aurora",
      "While alive, protect living teammates from harmful status effects.",
    );
  return entries;
}

// Capability rubric (not a DPS ranking): see backend/BATTLE-SETUP-DESIGN.md.
const POWER = {
  Flamethrower: 4,
  "Water Burst": 4,
  "Sonic boom": 3,
  "Icicle Burst": 3,
  "Void Mantle": 4,
  Quicksand: 3,
  Magma: 3,
  "Laser beam": 5,
  "Lightning strikes": 5,
  Chasm: 5,
  Death: 5,
  Tornado: 4,
  Minions: 4,
  "Speed burst": 4,
  Heatwave: 3,
  Explosion: 3,
};
const REACH = {
  Healing: 3,
  Flash: 3,
  Sabotage: 3,
  Blindness: 3,
  "Water Burst": 5,
  "Sonic boom": 4,
  "Icicle Burst": 4,
  "Void Mantle": 2,
  Quicksand: 4,
  Magma: 3,
  "Laser beam": 5,
  "Lightning strikes": 5,
  Chasm: 4,
  "Stone Prison": 3,
  Tornado: 5,
  Flood: 5,
  Vog: 4,
  Telekinesis: 4,
  "Gravity x2": 4,
  Minions: 4,
  Doppelgänger: 4,
  Radiance: 5,
  Revival: 4,
  "Life spring": 3,
  Heatwave: 3,
  Death: 3,
  Explosion: 4,
};
export function comparisonRatings(element, abilities) {
  const parts = recipe(element),
    actor = { parts, element };
  const has = (form) => hasPassive(actor, form);
  const names = new Set(
    abilities.map((a) => (typeof a === "string" ? a : a.name)),
  );
  const any = (...skills) => skills.some((s) => names.has(s));
  const power = Math.min(
    5,
    Math.max(
      element === "light" ? 1 : has("invincible") ? 5 : 2,
      ...[...names].map((n) => POWER[n] || 0),
    ) + (has("fire") || has("mud") || has("ice") ? 1 : 0),
  );
  const defense = Math.min(
    5,
    1 +
      Number(has("earth")) +
      Number(has("mirror")) +
      Number(any("Rock shield", "Void Mantle")) +
      Number(any("Healing", "Radiance", "Life spring")) +
      Number(any("Shadow step", "Phase") || has("divine") || has("phoenix")),
  );
  const range = Math.max(1, ...[...names].map((n) => REACH[n] || 1));
  const mobility = any("Speed burst", "Gust", "Tailwind", "Teleport", "Portals")
    ? 5
    : has("air")
      ? 4
      : element === "invincible"
        ? 2
        : 3;
  const compatible = Object.keys(COMBOS).filter((key) => {
    const target = key.split("+");
    return (
      target.length > parts.length && parts.every((p) => target.includes(p))
    );
  }).length;
  return {
    ratings: [power, defense, range, mobility, Math.min(5, compatible)],
    compatible,
  };
}
