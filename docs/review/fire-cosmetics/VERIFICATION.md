# Fire Phase 1 verification

Implemented on `codex/fire-cosmetics-phase-one`. Not published or deployed.

## Results

- `npm test`: **646 passed, 0 failed** on the final implementation.
- `npm run build`: **passed**; Vite still reports its large-chunk advisory.
- Relevant Playwright regression suite: **53 passed, 0 failed** (5.8 minutes).
  Includes base fighters, approved Light/Level II/Level III artwork, account
  usability, progression, social/lobby behavior and the Fire cosmetics tests.
- After final Fire portrait-bound and monotonic preference-timestamp fixes,
  the focused Fire browser suite passed again: **4 passed, 0 failed** (45.5 s).
- The final focused test explicitly renders all 61 approved poses through
  `drawCharacter` with all four slots equipped: zero wrong animation indices,
  zero wrong crop sizes and zero fighter-state mutations.
- Across all 61 recolored frames: **0 altered alpha values**, **0 changed pixels
  outside the masks**, **0 mask pixels outside the source silhouette**.
- All 61 frames show a color change with the combined appearance; unarmed poses
  correctly have no embedded weapon region, and rear-facing poses have no face
  region. Other forms do not resolve Fire color IDs.
- Locked selection rejection, per-account isolation, refresh persistence,
  default reset, original halos/trails retained, and authenticated cloud RPC
  round-trip covered by tests. Cloud RPC is mocked; production Supabase was not
  contacted.
- Two real browser clients connected to the local authoritative WebSocket
  service retain all four slots in lobby, battle and after rejoining.
- Source atlas and metadata match Git HEAD byte-for-byte. No source art,
  anchors, combat mechanics, abilities or other elemental assets changed.

## Visual inspection

Reviewed the complete mask overlay and 61-frame combined contact sheets, plus
390 × 844 portrait and 844 × 390 landscape customization captures. The account
content scrolls naturally; colors, facing/animation selectors and equipment
controls remain usable. The live preview uses the actual combat renderer.

- `customizer-390.png`: portrait live preview.
- `customizer-844.png`: landscape live preview.
- `all-61-mask-regions.jpg`: region boundaries over original art.
- `all-61-combined.png`: final combined colors, all 61 frames.
- `online-battle.png`: equipped player's battle view from the local server test.

These are browser captures, not generated mockups. No physical iPhone test was
performed. The prototype-based masks intentionally retain fine outlines/glow
fringes. Weapon colors affect the magic embedded in the atlas, not separate
world projectile rendering. Fire remains a flame-bodied fighter: these colors
are not new clothing, hair geometry or replacement weapon shapes.

## Cache timing diagnostic

Final focused Chromium test (one Playwright worker, on the Cloud machine):
uncached frame creation averaged **3.60 ms**, maximum **51.60 ms**; cache lookup
averaged **0.0008 ms** over 1,000 repeated requests. Initial creation includes
source readback. Cache storage observed **8,323,808 bytes** under its 8 MiB cap.
Concurrent host activity can affect these timings; the broader concurrent suite
had larger cold spikes. These are not iPhone FPS or network-latency measurements,
and no gameplay performance improvement is claimed. First-use color processing
can still incur a brief cost on slower devices; cached frames avoid that work.

## Rollout

See `backend/FIRE-COSMETICS-PHASE-1.md` for the implementation, mask refinement,
changed files, limitations and deployment guide. After approval: deploy the
updated Render catalog first, then publish the GitHub Pages client. No new
Supabase migration, environment variable or protocol version is required.
