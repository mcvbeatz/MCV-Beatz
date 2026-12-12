# Revised Air artwork — December 12, 2026

Local branch: `approved-level-three-sprites`. Not published.

## Implemented

The three new approved Air directional sheets replace its front, side and back
stand, run, damaged, strike and casting artwork. The supplied left-to-right frame
order and the existing animation/facing conventions are retained. Leftward
movement mirrors the side sheet. No movement physics, flight rules, abilities,
combat values, networking, accounts, UI layout or other character art changed.

The original victory artwork is retained. A decoded RGBA comparison against the
previous production atlas is byte-for-byte identical, including dimensions,
anchor and draw height. Its decoded pixel SHA-256 is
`4227754cd3f1c6cbb07dac55ab9f7b9f33ed9552616cb61ce81e3575b2f8e0b2`.
The new browser test compares the actual decoded atlas frame against a preserved
reference lossless WebP; atlas packing coordinates may change without changing the pose.

## Extraction

All three originals are copied verbatim into `art-source/base-approved/` as
`21-Air-front-adjusted.png`, `22-Air-side-adjusted.png`, and
`23-Air-back-adjusted.png`. Original Air sheets and `13-Air-victory.png` remain
available. The production JSON records checksums, source crops, anchors and pose
order for all 61 frames.

Rebuild just Air with `python scripts/extract-approved-bases.py air` (Pillow,
NumPy and SciPy are offline tooling only). Running without an argument continues
to rebuild all five bases. The revised side and back sheets contain RGB backing;
the Air-specific matte preserves neutral silver hair/armor, removes the backing
and detached ground shadows, and excludes measured background gaps between the
feet. The transparent front sheet retains its supplied alpha. Neither artwork
nor new animation poses were generated. Runtime rendering still uses the cached
lossless WebP atlas, without per-frame matting or pixel processing.

## Review images

Actual Chromium captures:

- [All actions in all four directions](air-runtime-all-directions.png)
- [Portrait character preview](setup-air-390.png)
- [Landscape character preview](setup-air-844.png)
- [Lobby character showcase](lobby-air-showcase.png)
- [Portrait battlefield lineup](battle-bases-390.png)
- [Landscape battlefield lineup](battle-bases-844.png)
- [Portrait victory lineup](victory-bases-390.png)
- [Landscape victory lineup](victory-bases-844.png)
- [Extracted contact sheet](air-contact-sheet.png)

The lineup scenes use controlled fixtures to make every base character visible.
Online checks use two connected browser clients; screenshots and tests do not
modify production accounts. This is Chromium verification, not a physical
Safari/iPhone run.

## Files

- `art-source/base-approved/21-Air-front-adjusted.png`
- `art-source/base-approved/22-Air-side-adjusted.png`
- `art-source/base-approved/23-Air-back-adjusted.png`
- `scripts/extract-approved-bases.py`
- `src/assets/air-approved.json`, `src/assets/air-approved.webp`
- `test/base-approved.test.js`, `test/browser/base-approved.spec.js`
- `test/browser/fusions16.spec.js`: deterministic classic floor for fixed-coordinate ability fixtures
- `test/fixtures/air-victory-approved.webp`
- `docs/review/air-adjusted/`

## Validation

- `npm test`: **621 passed**, zero failures/skips.
- `npm run build`: **passed**, with the existing large-chunk advisory.
- Relevant Playwright checks: **36 passed**, including targeted reruns after
  correcting the cross-format reference and fixed-coordinate test fixture.
  Covers all four render directions and actions, exact victory pixels, portraits,
  lobby selection, two online clients, movement/casting, fusion and base-character
  regressions, portrait/landscape battle scenes, and small-phone ability controls.
- `git diff --check`: passed.
- Decoded victory pixels and draw anchors match the previous atlas exactly.

The victory regression reference uses lossless WebP like the production atlas.
A PNG reference produced browser differences only in translucent RGB channels
(alpha and fully opaque pixels matched); using the same decoder avoids that
cross-format premultiplication artifact without adding a pixel-error tolerance.
The older Chasm fixture also assumed a fixed coordinate was valid on a randomly
selected map. Its fixture now uses the classic floor; production maps and ability
validation are unchanged.

## Remaining Level II artwork and deployment

The completed Terraformer and Mirror integrations remain intact. The
[Level II report](../level-two-approved/README.md#missing-artwork) lists the 13
missing sheets for Sun, Spirit, Apparition, Smoke, Gravity, Mud, Cloud and Blaze.
Their current complete appearances remain until the new sets can be completed.
No new Ice art was supplied.

Nothing has been published or deployed. After approval, only the GitHub Pages
client needs republishing. Render and Supabase require no updates for this art
change. A local browser preview can be opened for review before publication.

The remaining Level II sheets have since arrived and are integrated; see the
[completed Level II report](../level-two-approved/README.md). Air victory is unchanged.
