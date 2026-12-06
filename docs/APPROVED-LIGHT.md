# Approved Light artwork integration

This client-only change uses the four final attachments supplied December 6,
2026. The original PNGs, including their baked checkerboards, are archived in
`art-source/light-approved/`. SHA-256 hashes are recorded in the production JSON
and checked by tests. Neither the originals nor other elemental assets are edited.

## Rebuilding the atlas

With Python 3, Pillow, numpy, and scipy installed:

```
python scripts/extract-approved-light.py
```

This writes `src/assets/light-approved.webp` (lossless RGBA) and
`src/assets/light-approved.json`. The inspection contact sheet goes to
`test-results/light-approved/`; override that folder with `LIGHT_SCREENSHOTS`.
The PNG originals are not shipped by Vite. Only the production atlas is loaded.

The extractor uses measured source rectangles, separated from label plaques,
and removes neutral exterior checkerboard pixels. Enclosed white clothing and
silver blade interiors stay opaque. Measured checkerboard holes inside gold
magic circles are removed separately, preserving their white blade/star cores.
Detached golden effects are retained. Per-frame bounds include cross-gutter
spear arcs and magic circles, without borrowing adjacent artwork. Transparent
atlas gutters prevent neighboring-frame sampling. No image-generation tool is used.

Direction-specific reference body heights and measured pelvis/ground anchors
are fixed across each four-frame run cycle. Bounding-box width and effect height
never determine per-frame character scale. The higher-resolution victory image
is uniformly resampled to the same body-height standard; the raised spear can
extend above the idle hood. The renderer keeps its health/name label clear of
that raised spear. Ground shadows come from the renderer rather than the sheets.

## Frame and timing contract

| Indices | Facing | Rows, each left to right |
| --- | --- | --- |
| 0–19 | Front/down | Stand, Run, Damaged, Strike, Ability Throw |
| 20–39 | Side/right | Same five rows |
| 40–59 | Back/up | Same five rows |
| 60 | Victory only | Approved raised-spear celebration |

Left-facing actions mirror the side sheet. Front and back actions never substitute
side frames. Casting follows `castFx/castFy`; ordinary facing follows the existing
renderer conventions. The corrected front run row stays in supplied order.

`src/light-animation.js` selects presentation frames only:

- Stand: four supplied keys at 4 fps; UI portraits use the first directional key.
- Run/sidestep: four equally weighted keys over the existing 75-world-unit stride
  period. No added procedural vertical bob, body scaling, or frame permutation.
- Damage: four keys on the existing 0.24-second reaction.
- Radiant spear: four keys on the existing 0.22-second swing. The third key aligns
  with the existing 0.11-second contact; damage remains entirely in Combat.
- Ability Throw: four keys on the existing 0.32-second casting timer. Healing,
  Flash, and modes granting Light additional skills retain their existing events
  and validation. Held states without a cast event retain the standing artwork;
  movement boosts use the directional run rather than old Light art.
- Fallen/terrain-death: the final directional damaged key, existing death effects.
- Victory: index 60 exclusively while the existing victory flag is active.

The same atlas feeds battle, lobby, setup, mastery/account portraits and existing
cosmetic previews through `paintPortraits`/`drawCharacter`. Existing tint and outline
compositing remains supported. The outline cache includes Light's exact animation
key so it cannot retain a previous pose. This does not add new cosmetic features.

Old Light-only run art is no longer preloaded. Shared atlases are still required
by other elementals, but Light does not use their legacy frames. If the new atlas
fails to load, the established procedural missing-art fallback keeps combat
playable; it does not switch back to the old Light character.

The static Light element-guide screenshot was refreshed using:

```
# With Vite running locally
node scripts/capture-guides.mjs --element=light
```

Historical guide images for other modes and the illustrated menu background are
not sprite atlases and are not redesigned by this change.

## Verification and deployment

`test/light-approved.test.js` covers source hashes, frame ordering, constant run
anchors/scale, all directional timers, cast aiming, mirroring, victory selection,
non-mutation, and unchanged melee contact timing.

`test/browser/light-approved.spec.js` renders every frame through the real Canvas
renderer, captures a directional sheet and portrait/landscape setup/battle/victory
screens, tests keyboard movement in all four directions, damage and healing casts,
and connects two browser clients to a local authoritative WebSocket server for
lobby selection, movement replication, cast replication, and synchronized victory.
It also verifies new-art portraits and fallen rendering.

Run `npm test`, `npm run build`, and the Light, setup-compact, lobby-ending and
characters browser suites. One legacy characters test expects the removed
`#character-views` panel; this same failure was reproduced on unchanged commit
`cd34460`. Do not delete or weaken that test to mask the earlier UI mismatch.

Browser verification uses Chromium with mobile-sized viewports, not physical
Safari hardware or the production Render server. Before publishing, review the
screenshots and check on iPhone if available. After approval, republish the
GitHub Pages client. No Render deployment, protocol change, Supabase migration,
or saved-account reset is required. Clear/reload Safari if it retains old assets.

### Recorded verification

- `npm test`: 580 passed, 0 failed.
- `npm run build`: passed; existing large-bundle advisory remains.
- Light/setup-compact/lobby-ending browser suites: 21 passed.
- Characters suite: 4 passed; 1 pre-existing missing-`#character-views` failure,
  independently reproduced against `cd34460` in a separate clean worktree.
- After the final ground-offset/victory-label refinement, Light + Characters
  suites: 8 passed with that same single baseline failure.
- Inspected the extracted contact sheet, actual-renderer four-direction/action
  sheet, portrait and landscape setup/battle/victory, lobby showcase, and two-client
  online screenshots. All new Light paths use the approved atlas.
- Sprite extents fit the existing status/tint buffer: left −56, right 74.56,
  top −91.34, bottom 16 world units (buffer allows −112…112 and −180…44).

No production publishing or deployment was performed for this artwork update.
