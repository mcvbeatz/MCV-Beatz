# Fire cosmetic colors — Phase 1 (historical)

**Superseded:** the four-region implementation below was replaced by the
two-region editor and renderer documented in [FIRE-PALETTE-REVISION.md](FIRE-PALETTE-REVISION.md).
Do not use the old mask instructions or rollback procedure for the current release.
This document records the earlier implementation, not current rollout status.

Scope: base Fire only. No combat, ability, progression-reward amounts, movement,
network protocol, original sprite atlas or alignment metadata is changed.
This work is on `codex/fire-cosmetics-phase-one`; it has not been deployed.

## Artwork validation and refinement

Authoritative inputs remain `src/assets/fire-approved.webp` (2048 × 1523) and
`src/assets/fire-approved.json` (61 frames, including victory). Their SHA-256
values are recorded in `src/assets/fire-cosmetic-regions.json`; a test checks
that neither input changes. All frame crops, ground anchors and direction/action
indices remain in the original metadata.

The four supplied PNGs are retained byte-for-byte in
`art-source/fire-cosmetic-prototypes/`. They are 1454 × 1082, not atlas-sized:

- `1-…08_53_43…png`: flame crest/head prototype.
- `2-…08_53_31…png`: face/body core prototype.
- `3-…08_53_59…png`: embedded weapon/magic effects prototype.
- `4-…08_53_21…png`: outfit/body prototype.

The fourth prototype is displaced relative to the art (about 10.41% of its
high-confidence pixels fall outside the source silhouette after resizing).
Simply scaling it is unsafe: some poses spill onto faces and outside the frame.
The first and second prototypes track the atlas much more closely. The builder
reconstructs the fourth mask's intended body region from their aligned core
minus head silhouettes instead of translating/warping the actual fighter.

Refinement is deterministic and does not generate or redraw artwork:

1. Resample masks to the exact atlas dimensions; accept only sufficiently opaque,
   near-white prototype pixels, rejecting low-alpha residue.
2. Separate body, exposed face, flame crest and embedded magic. Remove overlap.
   The back of the head belongs to the flame crest, not the skin category.
3. Clip masks to source alpha and the 61 existing frame rectangles.
4. Feather the one-pixel inner boundary; preserve original unmasked outlines,
   eye details, glow fringes and fine features rather than extrapolating masks.
5. Pack category in red and strength in green in an opaque RGB PNG. This avoids
   premultiplied-alpha corruption of channels when Canvas reads it.

Run `python scripts/build-fire-cosmetic-masks.py` with Pillow, NumPy and SciPy
installed. It writes the production region map, validation report and an overlay
contact sheet for visual review. It never writes the source atlas or its JSON.

The region report lists coverage of each category in each frame. Zero skin
coverage on back views and zero weapon coverage in unarmed poses are intentional.
Fire is an illustrated flame figure: “outfit” means its flame body/limbs, “skin”
means its exposed face core, “hair” means its flame crest, and “weapon” means
embedded strike/casting magic. It does not acquire clothes, human hair or new
weapon geometry. Separate world projectiles and unmasked orange/gold outlines
retain their original appearance. These are conservative region recolors,
not complete replacement skins. See all 61 overlays in `docs/review/fire-cosmetics/`.

## Rendering

`fire-cosmetics.js` contains the catalog, selection validation and pure color math.
`fire-cosmetic-renderer.js` loads the mask and produces recolored frame canvases
on demand. `characters.js` uses these in the existing frame draw path for Fire
battle/lobby animations, victory, fallen poses and portraits. All other forms
immediately use their existing atlas.

Colors change hue/saturation and apply a monotonic lightness curve. Source
texture and light/dark ordering remain; pure white highlights, black shadows
and alpha are unchanged. There is no flat whole-character tint. Four categories
are mutually exclusive and can be worn simultaneously.

The cache is capped at 8 MiB of frame pixel storage, using least-recently-used
eviction. Source/mask readback adds about 24 MiB of typed-array storage when
used; browser image/canvas GPU copies are additional. There is no full alternate
atlas per color combination and no pixel readback/recolor work on cache hits.
The first use of a frame incurs processing; timing diagnostics in `docs/review/fire-cosmetics/VERIFICATION.md` are local
Chromium measurements, not iPhone guarantees.

## UI, rewards and persistence

My Account → Cosmetics contains **Fire · Live customization** alongside the
existing category browser. The four selectors can preview locked or unlocked
colors together; the button can equip only owned choices. The preview uses the
actual character renderer, with Stand/Run/Strike/Cast/Victory and facing controls.
It pauses offscreen/in hidden tabs, respects reduced motion, and stops when its
section is removed. Category cards and comparison portraits use the same masks.

Each category has a Level 2 and Level 5 Fire mastery reward (eight total).
Existing qualifying history is evaluated on load through the existing reward
system. No XP, match counters or achievement conditions change.

**Reset Fire colors to default** clears the four Fire slots, preserving existing
halos and melee-trail equipment. The defaults are the exact original artwork.
The existing progression store validates ownership, saves the four IDs atomically,
updates the normal preferences revision and syncs through
`save_progression_cosmetics`. No separate account store or schema is introduced.
Read-only saves and failed/cloud-unavailable states keep the existing behavior.
Other accounts do not inherit these choices.

Fire's lobby Cosmetics panel includes the four slots. Lobby profiles and combat
snapshots already carry cosmetic IDs; the existing server catalog sanitizer now
recognizes them. No new position, combat, ability or result authority is granted.
Older servers omit unknown colors safely, so coordinated deployment is needed
for other players to see these new cosmetics online.

## Deployment (not performed)

1. Review the implementation and screenshots first.
2. After approval, merge/push the branch. Deploy the updated **Render server**
   so its shared reward catalog accepts the new Fire cosmetic IDs. Existing
   clients remain compatible. No protocol bump or environment variables needed.
3. Publish the updated **GitHub Pages client** with the normal build/deploy flow.
4. **Supabase: no migration or settings changes required.** Existing JSON
   equipment preferences and authenticated save RPC support the new slots.

To roll back, deploy the previous client/server together. The prior client safely
ignores unknown Fire color IDs; original artwork is untouched. Existing history,
XP, achievements and aura rewards remain intact. Older save writers can discard
unknown equipped colors, so re-equipping may be needed after a future upgrade.

## iPhone review after deployment

Sign in → My Account → Cosmetics → Fire · Live customization. Choose one color
from each selector (locked choices are preview-only). Try Run, Cast and Back
facing, then rotate the phone. If you own the colors, tap Equip preview and reload
My Account to verify they persisted. Choose Fire in a lobby and ask a second
player to confirm the same colors. Reset restores the original Fire appearance.
No live rollout or physical-iPhone validation has been performed by this task.

## Changed files

- `src/fire-cosmetics.js`: eight Fire rewards, slot validation, isolated color math.
- `src/fire-cosmetic-renderer.js`: mask loading and bounded frame cache.
- `src/fire-customizer.js`: live multi-color preview and equipment controls.
- `src/characters.js`: use masks in existing character/portrait/fallen rendering.
- `src/rewards.js`: register Fire rewards in the existing catalog.
- `src/progression-storage.js`: atomic equipment save/reset using current storage.
- `src/progression-ui.js`, `src/progression.css`: account controls and previews.
- `src/lobby-ui.js`: expose Fire color selections in the existing lobby controls.
- `src/assets/fire-cosmetic-regions.png` and `.json`: refined map and validation.
- `scripts/build-fire-cosmetic-masks.py`: reproducible offline mask refinement.
- `art-source/fire-cosmetic-prototypes/`: all four unmodified supplied PNGs.
- `test/fire-cosmetics.test.js`, `test/browser/fire-cosmetics.spec.js`: new coverage.
- `test/social-update.test.js`: retain rejection of obsolete cosmetic slots while
  explicitly permitting the four newly implemented Fire-only categories.
- This guide and `docs/review/fire-cosmetics/`: review images and test report.

The cloud RPC round-trip test uses a mock authenticated Supabase client. The
actual production Supabase database is not modified or exercised by these tests.
