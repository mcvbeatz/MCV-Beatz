# Fire color picker review

Unpublished working-branch candidate. This supersedes the four-part Fire editor.

## Visual review

- [Portrait picker](customizer-390.png), 390 × 844 browser viewport.
- [Landscape picker](customizer-844.png), 844 × 390 browser viewport.
- [Actual gameplay-scale comparison](gameplay-scale-comparison.png): original,
  red-only Azure, yellow-only Violet, and both, drawn by the actual character
  renderer at its normal 64-unit sprite height.
- [All 61 frames](all-61-combined.png): simultaneous Azure/Copper, including
  front/side/back stand, run, damage, strike, casting and victory.
- [Local online battle](online-battle.png): independent browser clients using
  the authoritative local server. This is not a production Render capture.

The original artwork's white cores, shading, thin edges and transparent pixels
are retained. Native source colors define the regions; only the orange gradient
between 18° and 32° source hue blends their contributions. Selecting one region
leaves the other region's pure pixels untouched. Selecting both cool palettes
removes the original red/yellow hue from both regions, including translucent edges.
The original atlas and metadata remain byte-identical, not recolored in place.

## Test scope

Final `npm test`: **649 passed, 0 failed**. `npm run build`: **passed** in
4.46 seconds (existing large-chunk advisory remains).

The focused browser suite passes 7 tests: all-frame pixel/animation/state audit;
portrait/landscape swatch interaction, locked preview, equipment persistence,
reset, Turn/Run controls; two-client cosmetics across lobby, battle and reconnect;
gameplay-scale comparisons; production-built client legacy inventory retention;
and two independent production-built clients exercising directory/room-ID join,
start countdown, authoritative movement, peer synchronization, reconnection and
once-only private results. Authentication/cloud are mocked locally. They do not
prove live Supabase or Render functionality.

The 17 existing lobby, guest/team, and progression browser regressions passed.
An earlier new recovery fixture failed because it expected Join buttons before
opening the Join Lobby view; the fixture now opens that view and passes. No game
behavior or existing test assertions were weakened to address that fixture.

The final pixel audit measured zero changed alpha pixels, zero changes outside
the native chromatic mask, zero animation-frame mismatches and zero fighter-state
mutations. All 61 frames changed when both regions were equipped. Cached frame
bytes stayed at 8,323,808 of the 8,388,608-byte cap.

Local Chromium timing: mean first-use frame processing 5.12 ms, maximum 120 ms
(including initial source canvas readback), cached lookup 0.0013 ms averaged over
1,000 calls. These are local measurements, not iPhone frame-rate guarantees.
There remains an initial cache warm-up cost. No claim of network latency
improvement is made; transport and combat simulation are unchanged.

## Files

- `scripts/build-fire-cosmetic-masks.py`
- `src/assets/fire-cosmetic-regions.png` and `.json`
- `src/fire-cosmetics.js`, `src/fire-cosmetic-renderer.js`, `src/fire-cosmetic-release.js`
- `src/fire-customizer.js`, `src/progression-ui.js`, `src/progression.css`
- `src/lobby-ui.js`, `src/rewards.js`
- `test/fire-cosmetics.test.js`, `test/fire-recovery.test.js`
- `test/browser/fire-cosmetics.spec.js`, `test/browser/fire-recovery.spec.js`
- This review folder and `backend/FIRE-PALETTE-REVISION.md`

See the backend guide for save compatibility and coordinated deployment steps.
No Supabase migration is required. New palette IDs require the shared Render
catalog update before publishing the matching GitHub Pages client.
