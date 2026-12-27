# Elemental artwork, material cosmetics, and Stone Prison cues

Status: implemented and tested locally on the `codex/elemental-art-materials` working branch; not deployed. The full 24-form cosmetics expansion is **not complete**. Six material regions on Earth, Mud and Demonic are enabled; 57 regions on the other 21 forms remain gated pending accurate masks. Existing Fire colors remain available.

## Artwork integration

The 11 supplied files are preserved verbatim in `art-source/elemental-refresh/`. `scripts/extract-elemental-refresh.py` records source hashes, measured crops, frame order, anchors and facing. Production atlases:

| Fighter | Artwork / alignment metadata | Dimensions | Frames |
| --- | --- | --- | --- |
| Lightning | `src/assets/lightning-approved.webp` / `.json` | 2048 × 658 | 61 |
| Demonic | `src/assets/demonic-approved.webp` / `.json` | 2048 × 2057 | 61 |
| Invincible | `src/assets/invincible-approved.webp` / `.json` | 2048 × 2089 | 61 |

All three use the approved artwork in character previews, battle, lobby, damage, melee, casting and victory rendering. Side poses mirror for left-facing movement. Invincible's presentation scale is 1.4, matching Abyssal; fighter health, hitboxes and movement are unchanged.

**Lightning limitation:** the supplied mixed sheets do not contain dedicated front damage or back damage/strike/throw strips. These slots deliberately retain the new front/back hover artwork rather than switching to an incorrect side view or inventing art. The exact fallbacks are recorded on the frames in the JSON. Dedicated artwork is still needed for these poses.

Demonic's back sheet contained pale matte haze. The extraction uses alpha/chroma confidence to remove backing while retaining the opaque crown, blades and translucent colored effects. No character redesign or generation was used.

## Background gaps: Water, Fire and Dark

The old extraction filled enclosed regions wholesale. This retained sheet backing between arms, flowing hair and flame curls. White eyes and intentional highlights must not be removed by a global white-to-transparent operation.

`art-source/base-approved/background-gaps.json` specifies individually reviewed native-coordinate seeds and bounded regions. `scripts/clean-base-background-gaps.py` clears only connected pale backing inside those regions. It is also applied by the base extraction script. Atlas packing and the existing alignment JSON are unchanged.

| Fighter | Reviewed background pixels removed | Unchanged atlas size |
| --- | ---: | --- |
| Fire | 396 | 2048 × 1523 |
| Dark | 1,203 | 2048 × 1514 |
| Water | 12,073 | 2048 × 1760 |

All other native RGBA bytes are unchanged. The removed pixels are preserved separately in `art-source/base-approved/cleanup/*-removed.png`, allowing reconstruction and exact hash verification against the pre-cleanup atlas. `scripts/verify-background-gaps.py` checks this plus all 61 frame definitions. The Fire color mask was regenerated from the cleaned atlas, so it remains pixel-aligned. The approved source sheets remain untouched.

This is a conservative cleanup of identified backing, not removal of every pale region: white-hot cores, eyes, metal glints and intentional magic highlights are preserved.

## Material cosmetics

- `src/elemental-colors.js` defines the requested 24 forms and 63 named material regions, including the requested blue/clear, non-red, dark/white, and earth-tone restrictions.
- `src/assets/material-masks/reviewed.json` is the enablement gate. Only Earth Skin/Under armor, Mud Skin/Armor, and Demonic Darkness/Heat are currently enabled.
- Mastery levels 2, 5 and 10 unlock colors. Existing unlock/equipment storage and cloud synchronization are reused. Per-fighter Default resets only that fighter's material colors.
- The account customizer uses the same renderer as combat: Turn, Run, independent region swatches, locked previews, Equip, Default, and ownership labels. Existing aura equipment remains intact.
- Portraits and lobby cosmetic controls receive the same equipment. A lazy mask-load notification repaints static portraits after loading.
- Each pixel has one region owner. A monotonic luminance curve preserves shading instead of placing a flat colored layer over the art. No whole-character filter is applied.
- Masks load only for enabled, equipped forms. Recolored frame textures use a 16 MiB LRU cache; mask labels are compacted to two bytes per pixel. Pixel processing occurs on a cache miss, not on every draw.
- Server filtering derives from the shared reward catalog. Old servers safely omit unknown cosmetic IDs, so deploy the updated server before publishing the new client if these rewards are released.

### What remains unavailable

Draft masks exist for the other forms but are **not production-ready**. Color classification alone cannot reliably separate human skin from gold trim, hair from clothing shadows, or weapons from similarly colored armor. Some masks also omit material shading. Enabling them would reproduce the color-bleeding and incomplete recolor problems reported earlier.

The original art is retained for these 21 forms: Light, Dark, Water, Air, Ice, Spirit, Mirror, Sun, Blaze, Cloud, Smoke, Gravity, Apparition, Abyssal, Divine, Multidimensional, Lightning, Invincible, Phoenix, Terraformer and Sanctuary.

The catalog and shader support their requested regions (including Apparition's downward fade), but their cosmetics are not awarded, equipable, or rendered until the corresponding masks pass review. The current UI labels these options unavailable. No placeholder reward is presented as unlocked.

For completion, refine the candidate masks in `src/assets/material-masks/` at their exact atlas dimensions. `manifest.json` maps every candidate to its original atlas, metadata, source hash, frame coverage and region order. Keep pixels at the same coordinates, assign the red channel to a region index starting at 1 (0 = untouched), and leave other materials unassigned. The blue channel carries Apparition's optional vertical fade only. Do not resize, regenerate, or recolor source artwork. Every direction/action/victory frame needs visual review and simultaneous-color testing before adding a region to `reviewed.json`. Sanctuary also needs its remaining legacy victory-render path checked before enabling colors.

## Stone Prison controls

`src/prison-controls.js` provides a presentation-only cue for existing Strike, Speed burst and Teleport controls. It is applied after mode-specific labels, including Zombies pickups. Hidden, disabled, lobby, spectator, dead, or otherwise inactive controls do not pulse. The cue clears as soon as imprisonment ends or the action changes.

The gold outline pulses twice per second without moving the button or obscuring labels. Reduced-motion users get a steady outline. Existing cooldown checks, prison damage, teleport destination selection, input handlers and authoritative combat remain unchanged. The Multidimensional Teleport control remains its existing informational control; escape still uses the existing arena-tap targeting.

## Verification

- `npm test`: **675 passed, 0 failed**.
- Relevant Playwright regression run: **50 passed**, covering sprite directions/actions, base and Level III regressions, 61-frame simultaneous recolors, locked/equipped/default states, portrait/landscape account UI, local two-client authoritative fusions/respawn/reconnection, built-client matchmaking/results, progression, Fire persistence, and Stone Prison controls.
- Four focused browser checks passed again after the final Water highlight/gap correction.
- Native-pixel cleanup verification: all three atlases pass; only the recorded background pixels changed and all alignment metadata is identical.
- Production Vite build passed in the built-client test suite. The final `npm run build` is also recorded in the working export log.
- Source whitespace/error check: `git diff --check` passed.

The new material cache stayed within 16 MiB for every 61-frame comparison. Repeated cached frame draws measured approximately 0.011–0.018 ms in this headless Chromium run. These are local cache-call timings, not network latency measurements or iPhone FPS claims. No networking performance improvement is claimed by this artwork update.

Browser tests use independent local client contexts and a locally hosted authoritative server. They do not establish current Render production health or physical iPhone performance. Account fixtures exercise local persistence/ownership; no real Supabase account data was modified.

Reviewed screenshots:

- [New sprite directions and actions](review/elemental-refresh/)
- [Material masks and actual color comparisons](review/elemental-colors/)
- [Background cleanup before/after](review/background-gaps/)
- [Portrait account customizer](review/elemental-refresh/account-colors-390.png)
- [Landscape account customizer](review/elemental-refresh/account-colors-844.png)
- [Stone Prison portrait controls](review/elemental-refresh/prison-390.png)
- [Stone Prison landscape controls](review/elemental-refresh/prison-844.png)

## Deployment and iPhone checks

No changes have been published as part of this working update. Do not release the gated draft masks as finished cosmetics.

After review/approval of the implemented subset:

1. Merge/push the tested source to the production branch used by Render.
2. In Render Dashboard → multiplayer service → Manual Deploy → Deploy latest commit (or wait for its configured automatic deployment). Wait for Live and verify `/health` returns `ok: true` with the existing protocol version 4. No new environment variables are required.
3. Publish the client using the existing `npm run deploy:pages` workflow. It runs tests/build and pushes the built site to `gh-pages`; confirm GitHub's Pages deployment succeeds.
4. No Supabase schema, authentication settings, migration, account reset, or inventory reset is required. Keep the existing account/progression setup.
5. On iPhone Safari, reload the game after deployment. Vite uses content-hashed sprite/mask URLs, so the rebuilt client references the updated assets. Close/reopen an old game tab if it still shows the prior client; do not clear site data merely to refresh artwork.
6. In My Account → Cosmetics → Elemental colors, preview Earth/Mud/Demonic colors, Turn/Run, equip an owned color, then confirm it remains after respawn and rejoining. Verify locked colors cannot be equipped and Default restores the source art.
7. In a battle with Stone Prison, check Strike and any available Speed burst/Teleport controls pulse; breaking free must stop the cue. With iPhone Settings → Accessibility → Motion → Reduce Motion enabled, check the cue becomes steady.
8. Compare Water/Dark/Fire in front, side and back motion against the supplied cleanup sheets. Test portrait and landscape. No artwork or cosmetic changes should affect hit detection, ability strength or movement.

For rollback, restore the prior tested source/client pair without changing Supabase data. Unknown equipment remains in account storage; the old catalog omits its rendering. Do not delete inventory to roll back an appearance update.

## Changed files

See [the complete file list](review/elemental-refresh/changed-files.txt). Main integration files are `src/characters.js`, `src/elemental-colors.js`, `src/material-cosmetic-renderer.js`, `src/material-mask-urls.js`, `src/elemental-customizer.js`, `src/rewards.js`, `src/progression-storage.js`, `src/progression-ui.js`, `src/lobby-ui.js`, `src/main.js`, `src/prison-controls.js`, and `src/battle-layout.css`. Artwork, mask manifests, extraction/audit scripts, regression tests, source attachments and review screenshots are listed separately in that file.
