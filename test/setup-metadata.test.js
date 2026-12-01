import test from "node:test";
import assert from "node:assert/strict";
import {
  ELEMENTS,
  COMBOS,
  makeFighter,
  skillsFor,
  extraSkillsFor,
  recipe,
} from "../src/combat.js";
import { setupDetails } from "../src/setup-profile.js";
import { setupPassives, comparisonRatings } from "../src/setup-metadata.js";

test("all 25 forms show only their own level abilities, without inherited origin tabs", () => {
  const forms = [...Object.keys(ELEMENTS), ...Object.values(COMBOS)];
  assert.equal(forms.length, 25);
  for (const form of forms) {
    const fighter = makeFighter("preview", form, 0, 0, 0);
    const before = JSON.stringify(fighter);
    const details = setupDetails(form, "duel");
    const shown = details.abilities.map((a) => a.name);
    assert.equal(new Set(shown).size, shown.length);
    const expected = [
      ...skillsFor(form),
      ...extraSkillsFor(form).map((s) => s.name),
    ].filter(Boolean);
    if (form === "multi-dimensional") expected.unshift("Teleport");
    const lowerSkills = new Set(forms.filter(f => recipe(f).length < recipe(form).length && recipe(f).every(p => recipe(form).includes(p))).flatMap(f => [...skillsFor(f),...extraSkillsFor(f).map(s=>s.name)]));
    assert.deepEqual(shown, [...new Set(expected)].filter(n=>!lowerSkills.has(n)), form);
    assert.ok(
      details.abilities.every(
        (a) => a.description && !a.description.includes("Use this skill from"),
      ),
    );
    assert.ok(details.passives.length);
    assert.equal(JSON.stringify(fighter), before);
    assert.ok(
      details.ratings.every((n) => Number.isInteger(n) && n >= 0 && n <= 5),
    );
  }
  assert.ok(
    setupDetails("multi-dimensional", "duel").abilities.some(
      (a) => a.name === "Teleport",
    ),
  );
});
test("complete inherited passives include Drain, venom, reflection, flight and conditional weaknesses", () => {
  assert.deepEqual(
    setupPassives("light").map((p) => p.id),
    ["light"],
  );
  const abyssal = setupPassives("abyssal").map((p) => p.id);
  for (const id of [
    "dark",
    "earth",
    "quicksand",
    "burn",
    "magma",
    "flood",
    "drain",
    "venom",
  ])
    assert.ok(abyssal.includes(id));
  const divine = setupPassives("divine").map((p) => p.id);
  for (const id of [
    "light",
    "air",
    "earth",
    "mirror",
    "spirit",
    "invisible",
    "immunity",
    "portals",
  ])
    assert.ok(divine.includes(id));
  assert.ok(setupPassives("invincible").some((p) => p.id === "weakness"));
  assert.ok(setupPassives("lightning").some((p) => p.id === "lightning"));
});
test("mode overrides and capability comparisons reflect real selectable kits", () => {
  assert.deepEqual(
    setupDetails("air", "turnpike").abilities.map((a) => a.name),
    ["Tailwind"],
  );
  assert.deepEqual(
    setupDetails("light", "corruption").abilities.map((a) => a.name),
    ["Healing"],
  );
  assert.deepEqual(
    setupDetails("ice", "zombies").abilities.map((a) => a.name),
    ["Icicle Burst"],
  );
  assert.equal(comparisonRatings("invincible", []).ratings[0], 5);
  assert.equal(comparisonRatings("air", ["Gust"]).ratings[3], 5);
  assert.ok(
    comparisonRatings("earth", ["Rock shield"]).ratings[1] >
      comparisonRatings("air", []).ratings[1],
  );
  assert.equal(setupDetails("divine", "duel").ratings[4], 0);
  assert.ok(setupDetails("light", "duel").compatible > 0);
  assert.notDeepEqual(
    setupDetails("light", "duel").ratings,
    setupDetails("fire", "duel").ratings,
  );
});

test("fusion previews omit lower-tier actives but retain newly obtained ones",()=>{
 assert.deepEqual(setupDetails('abyssal','fused3').abilities.map(a=>a.name),['Void Mantle']);
 assert.deepEqual(setupDetails('demonic','fused3').abilities.map(a=>a.name),['Minions','Death']);
 assert.deepEqual(setupDetails('mud','fused').abilities.map(a=>a.name),['Quicksand']);
 assert.equal(setupDetails('phoenix','fused3').abilities.length,0);
 assert.ok(setupDetails('phoenix','fused3').passives.some(p=>p.name==='Rebirth'));
});
