# Approved Level III sprite integration — December 12, 2026

Working branch: `approved-level-three-sprites`. Not published.

## Implemented

Invincible, Multidimensional, Phoenix, Divine and Terraformer use the supplied artwork in the
shared battle/lobby/portrait renderer. Each production atlas has 60 action slots
(front, right, back × stand, run, damaged, strike, cast × four keys), plus victory.
Leftward motion mirrors the side artwork. The regular sheets retain their
left-to-right run order, existing movement-distance cadence, combat timers and
character scale. No combat, collision, ability, progression or network rules changed.

Multidimensional's teleport still uses the existing opening rings, timing,
translation and fade, with its new body artwork. Divine's visibility outline uses
the same new animation frame as its visible body; no old silhouette is substituted.
The outline cache includes the approved pose. Existing Light and five origin
artwork remain unchanged.

All 20 originals are preserved verbatim in `art-source/level-three-approved`.
Production JSON records source filenames, SHA-256 checksums, crop measurements,
anchors and source pose keys. `scripts/extract-approved-level-three.py` reproduces
the atlases using Pillow, NumPy and SciPy (development tools only). No artwork was
redrawn or generated. The extractor removes label plaques, adjacent-cell fragments,
faint export backing and the neutral backing remaining in Phoenix's supplied
alpha, while retaining the character artwork and colored magic. Generated WebP
atlases are lossless; no per-frame pixel processing is added to gameplay.

## Terraformer completed

The supplied side sheet completes all 61 Terraformer frames. Its dedicated side
stand, run, damaged, strike and throw rows now replace the old appearance in
battle, lobby and previews. The extractor removes pale neutral export fog from
this sheet while retaining opaque highlights and colored artwork. Front/back
and victory use the previously supplied originals. No front-facing substitution
is used for side actions.

## Divine mapping / artwork limitations

Divine's inputs differ from the other five-row sheets:

- `17-…Sheet-2-`: front idle and forward-hover strip, front damage and attack poses.
- `16-…Sheet`: side hover poses and side attack poses.
- `18-…Sheet-1-`: large victory artwork.
- `19-Divine-back`: all five explicit back-facing action rows.

Its side sheet has no separate damage row; the approved side hover poses serve
as its body fallback during the existing damage flash. Casting reuses supplied
attack poses where no dedicated front/side throw row exists. These mappings are
explicit in the script/metadata. No extra poses were invented, and back-facing
actions use the dedicated back sheet. Some original effects extend close to sheet
gutters; extraction preserves those within the available original pixels.

## Files

- Runtime: `src/characters.js`, `src/render.js`.
- Extraction: `scripts/extract-approved-level-three.py`, `scripts/approved_sprite_tools.py`.
- Assets: `src/assets/{divine,invincible,multi-dimensional,phoenix,terraformer}-approved.{json,webp}`.
- Original art: `art-source/level-three-approved/`.
- Tests: `test/level-three-approved.test.js`, `test/browser/level-three-approved.spec.js`.
- Review images and this report: `docs/review/level-three-approved/`.

## Review images

Extracted full-frame contact sheets:
[Invincible](invincible-contact-sheet.png),
[Multidimensional](multi-dimensional-contact-sheet.png),
[Phoenix](phoenix-contact-sheet.png), [Divine](divine-contact-sheet.png),
[Terraformer](terraformer-contact-sheet.png).

## Deployment

No deployment has been performed. After completion and approval, publish the
client through the existing GitHub Pages process. No Render deployment, protocol
version change or Supabase migration is needed for these artwork changes.

## Browser captures and validation

- [Portrait battlefield](battle-390.png), [landscape battlefield](battle-844.png).
- [Portrait victory](victory-390.png), [landscape victory](victory-844.png).
- [Phoenix setup — portrait](setup-phoenix-390.png),
  [Divine setup — landscape](setup-divine-844.png).
- [Online Phoenix](online-phoenix.png), [online victory](online-victory.png).
- Rendered complete directional frames: [Divine](divine-runtime-all-directions.png),
  [Invincible](invincible-runtime-all-directions.png),
  [Multidimensional](multi-dimensional-runtime-all-directions.png),
  [Phoenix](phoenix-runtime-all-directions.png),
  [Terraformer](terraformer-runtime-all-directions.png).

All captures are actual Chromium renders. Lineup scenes use controlled fixtures
so all five characters can be reviewed together; online checks use two connected
clients and valid authoritative `applyFusion` events. Divine's outline in battle
is its existing invisibility mechanic, not a failed sprite load. No production
accounts or progression were modified for testing.

- `npm test`: **620 passed**, no failures or skips.
- `npm run build`: **passed**, with the existing large-chunk advisory.
- Playwright: see final validation in the [Level II continuation report](../level-two-approved/README.md).
- `git diff --check`: passed.

No physical iPhone/Safari test was performed. Portrait 390×844, landscape 844×390
and desktop frame-sheet captures are included for review. The continuation also
integrates Mirror; see the [Level II report](../level-two-approved/README.md) for
that completed set and the exact missing-art inventory for the remaining batch.
