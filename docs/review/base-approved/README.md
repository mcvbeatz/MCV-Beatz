# Approved base elemental sprites — December 9, 2026

Earth, Dark, Water, Fire and Air now use the 20 supplied originals. Each base
has 60 directional action frames plus one victory pose: front/right/back,
stand/run/damaged/strike/throw, four frames left to right. Left-facing motion
mirrors the side sheet. Original files are preserved verbatim under
`art-source/base-approved`; SHA-256 provenance and crop/anchor measurements are
included in each production atlas JSON.

The existing Light animation selector is now a shared `approved-animation.js`
module; its compatibility exports and approved Light image/metadata remain
unchanged. Run frames use the existing distance-driven 75-unit stride. Approved
body motion is not given a second procedural walking bounce. Air retains the
world renderer's normal hover. Strike, damage and cast frames follow existing
combat timers. Victory artwork is used only by the existing victory state.
Ground anchors use measured body/foot positions, not the bounding box of a
projectile or raised weapon. Selection does not mutate fighter state.

These are artwork changes, not new abilities. In particular, Earth's supplied
throw row is retained in its atlas; it does not add a projectile attack to Earth.
Rock Shield and all other existing skills retain their gameplay behavior. Fused
forms, dungeon monsters, damage, movement, networking, audio and progression
are unchanged. The production renderer is shared by battles, lobbies, portraits,
and cosmetic previews. The outline cache now includes the approved frame index.

## Extraction

Run `python scripts/extract-approved-bases.py` with Pillow, NumPy and SciPy.
This is a development-only build tool, not a runtime dependency. It uses measured
per-frame gutters, removes sheet labels and tiny cut-edge fragments, retains
existing source transparency and mattes the flattened neutral checkerboard in RGB
sheets. Edge pixels are decontaminated against that backing. Explicitly identified
checkerboard holes inside the Water/Dark victory artwork are removed while white
blade/eye/star interiors remain. No image generation or redesign is involved.

Lossless WebP atlases are generated once. No per-frame extraction, recoloring or
pixel processing was added to the runtime. All 305 frames were inspected in
contact sheets and rendered through the actual browser animation code. The five
new atlases total approximately 16 MiB, cached as normal versioned Vite assets.

## Actual browser captures

The lineup captures use a deterministic local test scene to show all five new
bases together. Online lobby and two-human-client battle checks also ran.

- [Portrait battle](battle-bases-390.png)
- [Landscape battle](battle-bases-844.png)
- [Portrait celebrations](victory-bases-390.png)
- [Landscape celebrations](victory-bases-844.png)
- [Earth portrait setup](setup-earth-390.png)
- [Water landscape setup](setup-water-844.png)
- [Air lobby showcase](lobby-air-showcase.png)
- Complete runtime frames: [Earth](earth-runtime-all-directions.png),
  [Dark](dark-runtime-all-directions.png), [Water](water-runtime-all-directions.png),
  [Fire](fire-runtime-all-directions.png), [Air](air-runtime-all-directions.png).

## Validation

- `npm test`: **601 passed**, no failures or skips.
- `npm run build`: **passed**; existing large-JavaScript-chunk advisory remains.
- Playwright `base-approved`, `light-approved`, `characters`, and `social-update`
  suites: **21 passed**. Coverage includes all new frames, directional previews,
  movement, casting, death/victory rendering, two connected human clients,
  portrait/landscape setup and battle, original Light, cosmetics, discovery,
  friend requests and presence.
- `git diff --check`: passed.

The old character browser test expected a retired three-portrait DOM strip. It
now checks the current champion panel and still renders/tests all three actual
directional previews. Its Air side-animation expectation increases from 29 to 30
animated airborne directions because the new side sheet has four glide frames.
An initial run interrupted by Vite reloads during extraction was rerun against
stable files; all final browser checks passed.

No physical iPhone/Safari session was performed. The browser checks used Chromium
at 390×844 and 844×390 and desktop-sized frame review canvases.

The subsequent [account/Friends update](../account-social-update/README.md) passed the combined 606-test unit suite and 40 distinct selected browser regressions, including these sprite checks.

## Review and deployment

Implemented on `approved-base-sprites`. Not published to the live game.
After approval, merge the branch and publish GitHub Pages using the existing
`npm run deploy:pages` workflow. No Render server change, protocol update, Supabase
migration or account/settings reset is required for these client-only sprites.

On iPhone after publication: reload Safari, choose each base in Battle Setup and
the lobby's Elemental showcase, move in four directions, strike/use an existing
ability, and complete a match to check its victory pose. Rotate once in each
screen to confirm the current responsive layouts remain intact.
