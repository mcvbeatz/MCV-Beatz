# Fire flame palette verification

This supersedes the four-part Fire editor and the earlier hue-wheel blend.
The user authorized immediate publication after passing validation. Rollout
status is recorded separately below; local tests are not live-server evidence.

## Visual review

- [Portrait picker](customizer-390.png), 390 × 844 browser viewport.
- [Landscape picker](customizer-844.png), 844 × 390 browser viewport.
- [Gameplay-scale comparison](gameplay-scale-comparison.png): original,
  Outer Flame Azure, Inner Flame Violet, and both, drawn by the actual renderer
  at its normal 64-unit sprite height in eight actions/directions.
- [Contrasting palettes](contrasting-palettes.png): eight combinations, each
  original / outer only / inner only / both, front and back at gameplay scale.
- [All 61 frames](all-61-combined.png): simultaneous Azure/Copper, including
  front/side/back stand, run, damage, strike, casting and victory.
- [Local online battle](online-battle.png): independent browser clients using
  the authoritative local server. This is not a production Render capture.

The palette preserves the source's white cores, shading order, details and
transparency. Native source pixels define the masks; only the orange gradient
between 18° and 32° source hue mixes the two regions. Contrasting palette hues
meet through a neutral transition; neighboring colors such as Azure/Violet
blend directly. Outer palettes are deeper and inner palettes brighter. Pure
pixels of an unselected region are unchanged. Original + Original uses the
unmodified atlas. The original atlas and alignment JSON remain byte-identical.

An initial new test detected 126 faint yellow-green highlights in the Azure-only
result. Inspection confirmed those pixels exactly match the original WebP;
retaining them is intentional. The regression now distinguishes unchanged
original highlights from newly introduced green. No artwork was edited to
make the test pass. A separate palette test accounts for integer RGB rounding
when measuring the hue of nearly neutral transition pixels.

## Test scope

`npm test`: **651 passed, 0 failed**. `npm run build`: **passed**, 4.16 seconds
(existing large-chunk advisory remains). **25 browser tests passed** in 3.8 minutes,
including the production-built two-client checks.

Unit coverage includes all 64 palette combinations, independence of pure
regions, neutral highlights, monotonic shading, brighter inner palettes,
optimized-kernel/reference agreement, immutable art/61-frame metadata, ownership,
locked states, account separation, atomic saves, resets, retired equipment,
monotonic preference revisions and mocked authenticated Supabase round trips.

Browser coverage includes every frame's pixel/animation/state audit;
portrait/landscape swatches, locked previews, Equip, Default, Turn and Run;
two clients retaining cosmetics across lobby/battle/reconnect; a production-built
client retaining old inventory; directory and room-ID joining; authoritative
movement and peer synchronization; once-only results; existing lobby, guest/team
and progression regressions. Authentication/cloud responses are mocked locally.
These tests do not establish live Supabase or Render behavior.

The all-frame audit reports zero changed alpha pixels, changes outside the
mask, animation mismatches or fighter-state mutations. All 61 frames change with
both regions equipped. Cache storage is 8,323,808 of 8,388,608 allowed bytes.
The additional contrast audit checks all 61 frames with eight pairs (488 frame
renders), plus Azure-only transitions throughout the atlas.

Local Chromium measurements in the final browser run: mean first-use frame
processing **4.61 ms**, maximum **127.60 ms** including initial atlas readback;
cached lookup **0.0022 ms**, averaged over 1,000 calls. An earlier isolated run
measured 2.51 ms mean / 41.10 ms maximum / 0.0015 ms cached. These are local,
variable measurements, not iPhone guarantees or network-latency improvements.
There remains an initial readback/cache warm-up cost; cached frames require no
pixel processing. Transport and combat simulation are unchanged.

## Rollout and caching

This is the pre-publication validation record. GitHub repository access works, but this
Cloud environment's network proxy rejects connections to the live GitHub Pages
and Render hosts (HTTP CONNECT 403). Render is not connected to this task.
A Pages deployment success reported by GitHub must be distinguished from a live
browser/WebSocket check. Do not infer the original multiplayer outage's cause
from a free-service cold-start warning; it has not been established here.

Vite generates content-hashed JavaScript and mask URLs. Palette revision 3 also
versions the in-memory frame cache. Reloading the updated page loads the new
script and starts a fresh cache; there is no persistent generated-sprite cache
or service worker. Do not clear local storage or account progress for this update.

No Supabase migration, protocol change or new Render environment variable is
required. Render needs the updated shared catalog for the added Fire color IDs;
older servers safely omit unknown colors rather than breaking gameplay.
See [the implementation and rollout guide](../../../backend/FIRE-PALETTE-REVISION.md).

## Files

Since the preceding unpublished two-region commit: `src/fire-cosmetics.js`,
`src/fire-cosmetic-renderer.js`, `test/fire-cosmetics.test.js`,
`test/browser/fire-cosmetics.spec.js`, `test/browser/fire-recovery.spec.js`,
`backend/FIRE-PALETTE-REVISION.md`, the historical Phase 1 guide, and this review
folder. Publication also includes the previously completed two-region picker,
native masks, storage/catalog compatibility and tests from commit fcb9b2a.
