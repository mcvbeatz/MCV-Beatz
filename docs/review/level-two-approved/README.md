# Approved Level II sprites — December 12, 2026

Local working branch: `approved-level-three-sprites`. **Not published.**

## Completed

Mirror's complete front, side, back and victory artwork is integrated into the
shared battle/lobby/portrait renderer. The atlas contains 61 frames: four poses
for stand, run, damaged, strike and casting in each direction, plus victory.
Left-facing actions mirror the side sheet. Supplied row order, game movement,
combat timers, character scale, and victory timing remain unchanged.

The renderer now bypasses legacy core/cold frame conversion when an approved
atlas exists. This is necessary for Mirror: its old six-action core format must
not remap the new 61-frame indices, including previews and fallen poses.

All 23 supplied originals are preserved verbatim in
`art-source/level-two-approved/`. `inventory.json` records the direction, original
filename and SHA-256 hash for each. The unnamed December 11 image is Gravity's
victory artwork and is included as such.

`scripts/extract-approved-level-two.py` reproducibly crops the supplied Mirror
sheets into a lossless WebP atlas and anchored JSON metadata. Shared offline alpha
cleanup lives in `scripts/approved_sprite_tools.py`. No art was generated or
redrawn, and no per-frame pixel processing was added. Casting crops retain the
side cape and the detached upward spell effects. Some original shadows are
connected to the character and remain part of the approved pixels.

## Missing artwork

For the nine characters in this batch, these **13 sheets** are still needed:

| Character | Missing sheets |
| --- | --- |
| Sun | Back |
| Spirit | Front |
| Apparition | Front, back |
| Smoke | Front, side |
| Gravity | Front |
| Mud | Back |
| Cloud | Front, back, victory |
| Blaze | Front, back |

These eight characters retain their current complete appearance until the missing
artwork arrives; their supplied originals are saved and inventoried, but partial
atlases are not presented as finished replacements. Ice was not included in this
batch and remains unchanged. Sun's current front and side inputs and Blaze's side
input also need backing cleanup when their sets are completed (some supplied
backgrounds are baked into RGB/alpha).

## Screenshots

Actual Chromium captures:

- [All Mirror directions and actions](mirror-runtime-all-directions.png)
- [Portrait setup](setup-mirror-390.png), [landscape setup](setup-mirror-844.png)
- [Portrait battle](battle-mirror-390.png), [landscape battle](battle-mirror-844.png)
- [Portrait victory](victory-mirror-390.png), [landscape victory](victory-mirror-844.png)
- [Extracted contact sheet](mirror-contact-sheet.png)

The same batch finishes [Terraformer's previously pending integration](../level-three-approved/README.md).

## Files changed in this continuation

- `src/characters.js`: register Mirror and Terraformer; preserve canonical approved
  indices when the old character also had a core/cold atlas.
- `src/assets/mirror-approved.{json,webp}`: new production atlas/metadata.
- `src/assets/terraformer-approved.{json,webp}`: completed side actions.
- `scripts/extract-approved-level-two.py`, `scripts/approved_sprite_tools.py`,
  `scripts/extract-approved-level-three.py`: reproducible offline extraction.
- `art-source/level-two-approved/`: all 23 originals and inventory.
- `art-source/level-three-approved/20-Terraformer-side.png`: missing original received.
- `test/level-two-approved.test.js`, `test/level-three-approved.test.js`,
  `test/browser/level-two-approved.spec.js`, `test/browser/level-three-approved.spec.js`,
  `test/browser/fusions16.spec.js` (current discovery, visibility-fade and roster fixtures).
- `docs/review/level-two-approved/`, `docs/review/level-three-approved/`: reports/captures.

## Validation and deployment

- `npm test`: **620 passed**, zero failures/skips.
- `npm run build`: passed; existing large-chunk advisory remains.
- Relevant Playwright checks: **35 passed**, including targeted reruns after
  correcting stale test fixtures. Coverage includes all frame/direction mappings,
  actual atlas use, portrait/landscape previews and battle, death/victory,
  two-client authoritative fusions/movement/casting, base/Light regressions,
  Chasm touch input, Stone Prison, Phoenix/Sanctuary abilities and Divine visibility.
- `git diff --check`: passed.

The older fusion tests needed explicit test-only discoveries, time for the
existing 120 ms visibility fade, and the current 25-character chapter roster.
The online fixture also placed fighters at a fixed `(350,350)`, outside the
Garden floor. A direct simulation confirmed zero movement there versus about
151 units in one second from its legal spawn. The fixture now retains the map's
spawn; production collision/movement code is unchanged. Victory captures wait
through the existing three-second slow-motion sequence before taking the pose.

Production combat, networking, account, progression and audio files are unchanged.
This is a client artwork update: GitHub Pages needs republishing after approval.
No Render deployment, protocol change, or Supabase migration is required. No live
service was changed. Screenshots are Chromium renders, not a physical iPhone test.
