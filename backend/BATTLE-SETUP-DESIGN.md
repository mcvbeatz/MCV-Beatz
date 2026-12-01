# Reference Battle Setup

This document covers the UI portion of v0.68.0, approved with the level-specific
ability adjustment. This portion alone requires no gameplay, server, protocol,
Supabase, account or saved-settings changes; the combined online release does
require a Render update (see ONLINE-ENHANCEMENTS.md).

## Reference and arrangements

Portrait follows the supplied 960×1280 concept: header, mode/information row,
horizontal carousel, gold-outlined showcase with large character at left and
name/abilities at right, gold passive banner, five comparison bars, mode summary,
and two battle buttons. Subtitle, role badges and their intervening divider are
absent; abilities immediately follow the name. Existing illustrated scenery is
preserved. Setup has one vertical scroller; the carousel scrolls horizontally.
No fixed footer obscures content. Safe-area insets and the logical orientation
container apply in fixed Portrait, fixed Landscape and Auto-Rotation.

Landscape keeps a horizontal carousel and the same showcase, with a shorter
header and limited artwork width. Passives and comparisons sit side by side at
sufficient width, stacking below 740 logical pixels. At 1100+ logical pixels,
long ability lists use two columns. All content remains in natural document flow.
The old `layout-polish` single-viewport assertion has been replaced with checks
for no horizontal overflow, unclipped inner sections, and both footer buttons
reachable by scrolling, matching the owner's new explicit scrolling requirement.
All existing test scenarios remain present.

## Assets and differences

Characters are the game's actual sprite portraits painted to a larger canvas;
the high-resolution painted Light illustration in the reference is not an
existing game asset. It is intentionally not replaced with unrelated/generated
art. Gold rings, ambient illumination, ability icons, shield/star and ornaments
use CSS and small SVGs; there are no new animation loops or network assets.
Reduced motion disables setup transitions. Ornaments approximate the reference
rather than reproducing its painted foliage pixel-for-pixel. Descriptions wrap
on narrow screens rather than being truncated to one line.

Healing is charge/release healing in the engine, not the mockup's 'over time'
wording. Light's attacks bypass Shadow Step; the passive text states that exact
mechanic. Numeric ratings intentionally follow the rubric below instead of the
reference's example scores. Complete inherited passives make fusion screens
longer than the two-ability Light example.

## Data and verification sources

`setupDetails` reads `skillsFor`, `extraSkillsFor`, `recipe` and the real origin
and fusion catalog. Level II and III list only abilities newly obtained at that
level: skills already available to any lower-tier subset of the recipe are
omitted. Thus Mud shows Quicksand, Demonic shows Minions and Death, and Abyssal
shows Void Mantle. Phoenix adds Rebirth as a passive; its inherited active skills
remain usable in battle but are not repeated in this preview. All inherited
passives remain visible. Comparisons still consider the entire starting kit.
Multi-Dimensional's arena-tap Teleport is included. Mode-specific
starting kits restrict Survive the Night to Healing, Turnpike to Tailwind, and
Zombies to Ice's starting abilities; later match pickups/perks are not claimed
as starting skills. Skill help comes from `SKILL_HELP` with concise display
summaries; Vog is obscuring, not damaging.

`setupPassives` uses the same `hasPassive` recipe-subset predicate and
`burnImmune` helper as combat. It covers origins and inherited fusion traits:
Light's dodge bypass, Dark's Vog vision, Air flight, Earth damage reduction and
quicksand immunity, Fire contact burn/Water resistance/Vog clearing, Water magma
clearing/Flood movement, Ice drain, Mud venom, Spirit angel guard, Mirror reflect,
Apparition gravity immunity, Phoenix rebirth, Divine concealment/protection/portal
closure, Lightning contact shock/resistance, Invincible strength/weakness/weight,
and Sanctuary aurora. Source checks: `combat.js` damage, canSee, flying, rebirth,
fell, isShocked, updateHazards and contact loop; `movement-physics.js` movement
multipliers. Conditional exceptions remain in descriptions. No simulation code
imports these informational ratings or descriptions.

## Comparison rubric

Ratings describe capabilities, not measured DPS, win probabilities or modifiers.
They are recalculated from the selected form, its actual available starting
skills, its inherited traits and `COMBOS`.

- **Power:** normal melee starts at 2, Light at 1 (its reduced melee), inherited
  Invincible strength at 5. Use the highest available attack capability: sustained
  icicles/sonic/floor pressure/Explosion 3; Hydro pump/Flamethrower/Tornado/Minions/
  Speed burst/Void Mantle 4; Laser beam/Lightning strikes/Chasm/Death 5. Contact
  burn, venom or drain adds one, capped at 5. Control-only skills add no damage.
- **Defense:** start at 1. Add one each for Earth protection, Mirror reflection,
  an active Rock shield or Void Mantle, healing (Healing/Radiance/Life spring),
  and evasion/recovery (Shadow step/Phase/Divine/Phoenix), capped at 5. This is
  tool coverage, not universal immunity; listed matchup weaknesses still apply.
- **Range:** highest offensive/support reach category. Melee/defensive self skills
  1; Void Mantle's close area 2; local fields/support and short targeted tools 3;
  mid-range icicles/sonic/Chasm/Telekinesis/Gravity/Vog/summons/Revival 4; long
  projectiles/Lightning strikes/broad Flood/team Radiance 5. Portals and movement
  skills count toward Mobility, not attack range. Explicit per-skill categories
  are in `setup-metadata.js` and are reviewable display heuristics.
- **Mobility:** normal ground movement 3; Invincible's slower ground movement 2;
  passive flight 4; a selectable Gust/Tailwind/Speed burst/Teleport/Portals 5.
  Injury, charges and temporary match modifiers are not included.
- **Compatibility:** one point per distinct strict-superset fusion recipe
  reachable from the current recipe, capped at 5. Level III correctly has 0/5
  because the current game has no higher-tier fusions.

## Review and deployment

Local review: `npm ci`, `npm run dev`, then open the displayed localhost URL.
Choose Solo → Solo Waves → Light for the reference composition. Practice →
Fused III exposes the long fused kits. Rotate or change the saved orientation;
the selected elemental/mode remain intact and the panel remains scrollable.

After the owner’s approval, merge the reviewed source branch and run
`npm run deploy:pages`. That script tests, builds and publishes gh-pages without
force-pushing. No Render redeploy or Supabase migration is needed for this UI
change. Native iPhone Safari should still be checked on-device after approval.

## Validation

All 25 forms are checked against their native skill/extra-skill definitions,
with inherited passives checked separately. Responsive browser coverage checks
portrait, landscape, forced rotation, all profiles, actual touch scrolling,
reachable actions, account/settings behavior, and unchanged lobby control
geometry under both ability layouts. The old fixed 120×112 carousel assertion
is replaced with uniform cards within each arrangement, square unwarped artwork,
selection preservation, and restoration of dimensions on returning to portrait.
This follows the explicit request for separate portrait and landscape layouts.

The setup changes alone need no backend update; the combined v0.68.0 online release needs the Render update described in ONLINE-ENHANCEMENTS.md.
