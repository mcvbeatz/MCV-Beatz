# Approved Level II sprites — completed December 12, 2026

## Artwork and integration

All nine supplied Level II sets are complete: **Sun, Spirit, Apparition, Smoke,
Gravity, Mud, Cloud, Blaze, and Mirror**. The final 13 attachments fill every gap
in the saved inventory. Ice was not supplied and retains its existing artwork.
Air's revised directional sheets and unchanged victory pose remain intact, as do
the completed Level III sets from the preceding commits.

Each character uses a 61-frame lossless WebP atlas: four frames each for stand,
run, damage, strike and casting, separately for front, side and back, plus the
approved victory pose. Left-facing actions mirror the side artwork. The supplied
frame order is preserved. Shared runtime animation timing, movement, combat,
flight, teleport effects and victory sequencing are unchanged. Approved atlases
also supply lobby characters, portraits, battle setup and fallen poses.

All **36 originals** remain verbatim in `art-source/level-two-approved/`.
`inventory.json` records their filenames, SHA-256 checksums and empty missing-sheet
lists. The unnamed December 11 image is Gravity's victory artwork.

Run `python scripts/extract-approved-level-two.py` to reproduce all nine atlases,
or pass character IDs to rebuild selected sets. The script records source crops,
body roots, ground planes and body-height measurements in JSON metadata. It uses
explicit per-sheet boundaries rather than equal-sized crops. Casting exceptions
retain Sun's raised spell and Cloud's shifted poses. No poses were redrawn or
generated, and no runtime pixel processing was added.

Sun's side sheet has a baked black background; Sun's front and Blaze's side have
baked pale/checkerboard backgrounds. Offline matting removes those backings while
preserving enclosed highlights and small dark linework. Selected pale export haze
is removed from Cloud, Spirit front and Blaze front. The original colored effects
remain. Some shadows attached to characters remain part of their supplied pixels.

## Visual review

Contact sheets include every extracted frame, with ground-reference lines:

- [Sun](sun-contact-sheet.png)
- [Spirit](spirit-contact-sheet.png)
- [Apparition](apparition-contact-sheet.png)
- [Smoke](smoke-contact-sheet.png)
- [Gravity](gravity-contact-sheet.png)
- [Mud](mud-contact-sheet.png)
- [Cloud](cloud-contact-sheet.png)
- [Blaze](blaze-contact-sheet.png)
- [Mirror](mirror-contact-sheet.png)

Browser captures use the actual Canvas renderer, not a substituted image.
`<element>-runtime-all-directions.png` covers 80 poses (including mirrored left),
victory and fallen rendering. `setup-<element>-390.png` and
`setup-<element>-844.png` show portrait and landscape setup for each supplied form.
The Level III review folder also contains the two-client online captures.
These are Chromium checks; a physical iPhone was not available.

## Files changed in this continuation

- `src/characters.js`: register eight completed Level II atlases.
- `src/assets/{sun,spirit,apparition,smoke,gravity,mud,cloud,blaze}-approved.{json,webp}`:
  production atlas pixels and source/anchor metadata.
- `scripts/extract-approved-level-two.py`: full inventory, measurements and offline matting.
- `art-source/level-two-approved/24-*.png` through `36-*.png`, plus `inventory.json`:
  missing originals and checksummed inventory.
- `test/level-two-approved.test.js`: all nine inventories, frames, anchors and actions.
- `test/browser/level-two-approved.spec.js`: actual atlas/frame use and responsive previews.
- `test/browser/level-three-approved.spec.js`: two-client synchronization extended to
  all nine supplied Level II forms, in addition to the five updated Level III forms.
- `docs/review/level-two-approved/`: visual evidence and this report.

## Validation and publishing

- `npm test`: **637 passed**, no failures/skips.
- `npm run build`: passed (existing large-chunk advisory remains).
- Relevant Playwright suite: **44 passed** in one run, including all nine Level II
  frame mappings, all five updated Level III forms, actual two-client fusion,
  movement, casting and victory, portrait/landscape setup, base/Light regressions,
  touch ability checks, and Air victory's pixel-for-pixel regression.
- `git diff --check`: passed.

All extracted contact sheets were inspected, along with actual renderer captures,
portrait/landscape setup and online battle screenshots. Publication is authorized
by the user's latest instruction and uses the existing `npm run deploy:pages`
workflow. The published Git tree was verified against every local build file.
This is a client artwork release. Publishing requires updating GitHub Pages;
there is no new server protocol, Render configuration or Supabase migration.


## Published release

- Game source: `8cd833e` on `main` (includes the preceding Level III and revised Air commits).
- GitHub Pages: `b7ea0323bf3f8433524ca17b89ff6b0d42e18852` on `gh-pages`.
- GitHub deployment `8500183345` reported **success** on December 12, 2026.
- Every published build file, including all 20 approved character atlases, matches
  the tested local production build by Git blob hash.
- Direct CDN/browser verification of the live URL was blocked by this workspace's
  HTTP destination policy. The successful deployment status and deployed files
  were verified through GitHub; local Chromium visual/gameplay tests passed.
- No Render or Supabase deployment/configuration change was needed or performed.

Open [Fusion Throwdown](https://mcvbeatz.github.io/MCV-Beatz/) and refresh. On an
installed iPhone home-screen version, close and reopen it to load the new page.
Air's victory pose is unchanged; no more sheets are missing for the nine supplied
Level II sets. Ice retains its existing art.
