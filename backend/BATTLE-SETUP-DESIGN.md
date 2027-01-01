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

Landscape uses the approved three-column arrangement: character artwork on the
left, name and own-level abilities in the center, and passives/comparisons on the
right. The carousel stays horizontal above them. On short landscape phones, the
information area scrolls instead of shrinking text or hiding abilities.

The panel is now a two-row grid: `.setup-content` is the **only vertical scroller**;
`.setup-footer` occupies a separate, always-visible row containing the mode
summary and battle actions. The footer is neither fixed nor overlaid on content.
Scrolling to the bottom exposes the last rating/setting above it. Its reserved
height includes a Resume match button when applicable. Safe areas remain outside
the panel, using the existing logical viewport container.

Passives use native HTML `details`/`summary`, initially collapsed on form selection.
The header exposes the passive count and the browser supplies keyboard and
screen-reader expand/collapse semantics. Every inherited passive is still in the
expanded content. Rotation changes CSS layout without recreating the selection,
accordion or game. Reduced motion disables the chevron transition.

The `layout-polish` test now checks `.setup-content` rather than the outer panel
as the single scroller; its no-horizontal-overflow and unclipped-content checks
are retained. `setup-compact` adds immediate action visibility, footer/content
separation, keyboard/touch accordion use, complete long lists, and repeated
rotation tests at phone, tablet, and desktop dimensions.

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
passives remain available in the expandable panel. Comparisons still consider the entire starting kit.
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
  icicles/sonic/floor pressure/Explosion 3; Water Burst/Flamethrower/Tornado/Minions/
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


## Compact refinement review (December 2026)

This refinement was approved for publication and its source was pushed to `main`
as `1cd196e`. See the publication record below.
Only Battle Setup rendering, layout, and its browser coverage changed. Combat,
ratings, passive predicates, mode rules, networking, and saved preferences are
unchanged.

The previous panel used one full-page document flow. Its large stacked showcase,
expanded passives, and lower comparison section pushed the action buttons below
the screen. The former landscape layout still placed passives/stats underneath
the artwork and abilities. The new landscape three-column grid follows the
approved wide mockup. The portrait order follows the original mockup, with the
requested collapsed passives and compact spacing.

Measured Light / Solo Waves button positions before and after (CSS pixels):

| Viewport | Previous Start bottom | New Start bottom | New action initially visible |
|---|---:|---:|---|
| 960 × 1280 | 1243.8 | 1237.0 | Yes |
| 1280 × 720 | 1004.8 | 697.0 | Yes |
| 390 × 844 | 963.6 | 813.9 | Yes |
| 844 × 390 | 961.6 | 378.0 | Yes |

On short phones, information still scrolls: it is deliberately not compressed
into tiny text. Change Mode and Start/Restart stay outside that scroll area.
Expanded fusion passives can be long (Divine has ten); all are reachable and the
five comparison bars can be scrolled entirely above the footer. Dark's three
active abilities and Demonic's two new Level III abilities are included in the
visual checks. Native summary controls support Enter, Space and touch. The action styles also
supersede an older 40px mobile button rule, keeping both actions at least 48px
high. Artwork is top-aligned in landscape so a long expanded passive list cannot
vertically center the portrait below the visible area.

The implementation uses the existing sprite portraits rather than the mockup's
painted high-resolution illustration. CSS rings/glows and SVG ornaments reproduce
the visual treatment; exact painted ornamentation and illustration detail are
not available in the existing assets. Mechanics-based text and ratings are
preserved even where the example image uses different values.

Screenshot artifacts and verification logs are saved under
`/workspace/artifacts/setup-refinement/`. The `setup-compact` browser suite can
recreate the screenshots with `FUSION_REVIEW_DIR` set to a desired directory.
Coverage includes 390×844, 844×390, 667×375, 768×1024, 960×1280,
1280×720 and 1440×900, expanded/collapsed passives, keyboard/touch interaction,
repeated Auto-Rotation, and retained selection. These are Chromium browser
emulations, not a physical iPhone Safari certification.

Publication was approved by the owner. For this refinement alone, only the GitHub
Pages client needs republishing after approval. Render and Supabase need no
changes, environment variables, or migrations.

Final verification on the compact refinement:

- `npm test`: 558 passed, zero failures.
- `npm run build`: passed; Vite retains its existing large-bundle advisory.
- `npx playwright test test/browser/setup-compact.spec.js test/browser/setup-reference.spec.js test/browser/layout-polish.spec.js test/browser/interface-update.spec.js --workers=1`: 30 passed.
- Real browser screenshots inspected for Light portrait/landscape, collapsed and
  expanded passives, Dark's three abilities, and expanded multi-passive fusions.
- Touch scrolling after rotation, keyboard accordion toggles, starting a battle
  from the footer, changing modes, and unchanged lobby controls passed.
- Physical iPhone Safari remains an on-device review step; no live deployment
  was performed to conduct these checks.


## Approved publication record — December 3, 2026

- Approved implementation: `1cd196eb8fd1bc1d008f278ded68913f94cdebd1` on `main`.
- Built client pushed successfully to `gh-pages`:
  `00ea86b36f64a06614c03e9ebf281ef7cd011623`.
- Deployment script reran all 558 unit tests and the production build successfully.
- GitHub Pages configuration confirms `gh-pages` at `/` as the publishing source.
- Published `index.html` matches the local production build SHA-256.
- Live/CDN rollout could not be independently confirmed: this environment cannot
  connect to the public Pages URL. The latest Pages build endpoint returned 404;
  requesting a manual Pages build returned 403 (integration permission).
- If the public site does not update automatically, the repository owner can
  inspect Settings → Pages and its latest deployment, or rerun the Pages workflow
  from Actions if one is listed. No Render or Supabase update is required.
