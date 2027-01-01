import {
  skillsFor,
  extraSkillsFor,
  recipe,
  nameOf,
  ELEMENTS,
  COMBOS,
} from "./combat.js";
import { setupPassives, comparisonRatings } from "./setup-metadata.js";
import { SKILL_HELP } from "./mode-catalog.js";
import { portraitMarkup, paintPortraits } from "./characters.js";
import { icon } from "./icons.js";

const SHORT_HELP = {
  Healing: "Charge to restore an ally’s health.",
  Flash: "Blind nearby enemies and create space.",
  "Water Burst": "Launch a focused jet of water that pushes rivals back.",
  "Sonic boom": "Send a spreading sound wave that weakens with distance.",
  "Rock shield": "Hold a breakable shield to absorb incoming attacks.",
  Flamethrower: "Charge and release a directional fire attack.",
  Magma: "Place molten ground ahead of you for 15 seconds.",
  Sabotage: "Interrupt a charge or waste the next ability and its cooldown.",
  "Shadow step": "Dodge the next strike while the skill is active.",
  "Icicle Burst": "Hold to fire a rapid, continuous stream of icicles.",
  "Void Mantle":
    "Hold a dark-water and stone shield that damages nearby enemies.",
  "Stone Prison": "Trap a nearby enemy inside a breakable stone cage.",
  Portals: "Connect two places; tap again to close your oldest portal.",
  "Life spring": "Place a permanent healing spring, once per match.",
  "Lightning strikes":
    "Strike a nearby rival with lightning. Flood spreads the strike.",
  Telekinesis: "Push a nearby rival away, or swipe them across the field.",
  Chasm: "Tap the field to open a lethal rift beneath grounded fighters.",

  "Laser beam": "Fire a fast, piercing beam through the arena.",
  Heatwave: "Surround yourself with damaging heat.",
  Tornado: "Send a swirling tornado toward your rivals.",
  Flood: "Flood the field; Water moves faster while grounded rivals slow.",
  Vog: "Obscure the field with a cloud of volcanic fog.",
  "Speed burst": "Dash forward with a flame trail and contact damage.",
  "Gravity x2": "Pull nearby fighters into a heavy gravitational field.",
  Doppelgänger: "Summon a double that pursues your enemies.",
  Phase: "Briefly phase out of danger.",
  Minions: "Charge to summon stronger allies that hunt rivals.",
  Death: "Place a sigil that demotes forms on contact, once per match.",
  Radiance: "Heal every living teammate, including yourself.",
  Tailwind: "Boost your movement speed.",
  Teleport: "Tap the field to step through space after a short preparation.",
  Explosion: "Blast nearby fighters away and deal damage.",
};
const abilitySymbols = {
  Healing: "healing",
  Radiance: "healing",
  Flash: "light",
  "Water Burst": "water",
  Flood: "water",
  "Sonic boom": "air",
  Gust: "air",
  Tailwind: "air",
  Tornado: "air",
  "Rock shield": "invincible",
  "Stone Prison": "earth",
  "Void Mantle": "abyssal",
  Magma: "magma",
  Flamethrower: "fire",
  "Speed burst": "strike",
  "Icicle Burst": "ice",
  Teleport: "portals",
  Portals: "portals",
  Revival: "revival",
  "Life spring": "healing",
  "Lightning strikes": "lightning",
  "Laser beam": "lightning",
  Heatwave: "fire",
  "Gravity x2": "gravity",
  Telekinesis: "gravity",
  Chasm: "chasm",
  Explosion: "explosion",
  "Shadow step": "dark",
  Blindness: "dark",
  Sabotage: "practice",
  Doppelgänger: "team",
  Minions: "team",
};
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function setupDetails(element, mode) {
  const parts = recipe(element);
  const skills = (form) =>
    [
      ...skillsFor(form),
      ...extraSkillsFor(form).map((skill) => skill.name),
    ].filter(Boolean);
  // Show this level's own ability buttons, not the inherited origin tabs.
  let abilities = skills(element);
  if (element === "multi-dimensional") abilities.unshift("Teleport");
  let available =
    mode === "zombies" ? abilities : [...abilities, ...parts.flatMap(skills)];
  if (mode === "corruption") abilities = available = ["Healing"];
  if (mode === "turnpike") abilities = available = ["Tailwind"];
  const inherited = new Set(
    [...Object.keys(ELEMENTS), ...Object.values(COMBOS)]
      .filter(
        (form) =>
          recipe(form).length < parts.length &&
          recipe(form).every((part) => parts.includes(part)),
      )
      .flatMap(skills),
  );
  abilities = [...new Set(abilities)].filter((name) => !inherited.has(name));
  // Comparisons still describe the complete playable kit, independently of display.
  const comparison = comparisonRatings(element, [...new Set(available)]);
  return {
    abilities: abilities.map((name) => ({
      name,
      description: (
        SHORT_HELP[name] ||
        SKILL_HELP[name] ||
        "Use this skill from its ability button."
      ).split(/(?<=[.!?])\s+(?=[A-Z])/)[0],
    })),
    ...comparison,
    passives: setupPassives(element),
  };
}
export function renderSetupProfile(root, element, profile, mode, prefix = "") {
  const details = setupDetails(element, mode);
  const stats = ["Power", "Defense", "Range", "Mobility", "Compatibility"];
  const symbols = ["strike", "invincible", "practice", "air", "fusion"];
  root.style.setProperty("--profile-color", profile.color);
  root.innerHTML = `
    <div class="setup-showcase">
      <div class="setup-champion" aria-label="${esc(profile.name)} artwork">
        <div class="champion-halo" aria-hidden="true"></div><div class="champion-ground" aria-hidden="true"></div>
        ${portraitMarkup(element).replaceAll('="96"', '="480"')}
      </div>
      <div class="setup-kit">
        <div class="profile-heading"><h2 id="profile-name">${esc(profile.name)}</h2><span class="tier">${["I", "II", "III"][recipe(element).length - 1]}</span></div>
        <h3 class="ornament-heading"><span>Abilities</span></h3>
        <div class="setup-abilities">${details.abilities.length ? "" : '<p class="setup-mode-note">This level adds passive abilities. Inherited skills remain available in battle.</p>'}${details.abilities.map((a) => `<article class="setup-ability" data-skill="${esc(a.name)}"><span class="setup-ability-icon" data-icon="${abilitySymbols[a.name] || element}">${icon(abilitySymbols[a.name] || element)}</span><div><h4>${esc(a.name)}</h4><p>${esc(a.description)}</p></div></article>`).join("")}</div>
        ${mode === "turnpike" ? '<p class="setup-mode-note">Collect ability drops on the track to gain another skill.</p>' : ""}
      </div>
    </div>
    <div class="setup-details">
      <details class="setup-passive">
        <summary id="setup-passive-heading"><span>◆ Passive Abilities</span><small>${details.passives.length} ${details.passives.length === 1 ? "passive" : "passives"}</small><span class="passive-chevron" aria-hidden="true">⌄</span></summary>
        <div id="profile-passive" class="setup-passive-content">${details.passives.length ? details.passives.map((p) => `<article data-passive="${p.id}"><span class="passive-emblem" aria-hidden="true">${icon("mastery-shield")}</span><div><h4>${esc(p.name)}</h4><p>${esc(p.description)}</p></div></article>`).join("") : "<p>No passive abilities for this form.</p>"}</div>
      </details>
      <section class="setup-comparison" aria-labelledby="setup-comparison-heading">
        <h3 class="ornament-heading" id="setup-comparison-heading"><span>Comparison Stats</span></h3>
        ${stats.map((label, i) => `<div class="comparison-row">${icon(symbols[i])}<span>${label}</span><meter min="0" max="5" value="${details.ratings[i]}" aria-label="${esc(nameOf(element))} ${label}"></meter><b>${details.ratings[i]} / 5</b></div>`).join("")}
      </section>
    </div>`;
  if (prefix)
    root.innerHTML = root.innerHTML.replace(
      /(id|aria-labelledby)="([^"]+)"/g,
      (_, attr, id) => `${attr}="${prefix}${id}"`,
    );
  paintPortraits(root);
}
