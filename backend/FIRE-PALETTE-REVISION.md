# Fire red/yellow palette revision — review candidate

This supersedes the four-region visual design in FIRE-COSMETICS-PHASE-1.md.
The original generated prototype masks are reference artifacts, not accepted
production segmentation. Nothing in this revision has been deployed.

## Visual cause and correction

The old generator resampled 1454 × 1082 prototype drawings to the 2048 × 1523
atlas, reconstructed body regions from overlapping generated shapes, and
feathered inside boundaries to half strength. These shapes did not faithfully
cover the original red/yellow surfaces. Blending new colors with retained warm
edges produced the orange outlines and the appearance of an overlay.

Fire now has two independently selectable regions: **Red parts** and **Yellow
parts**. `scripts/build-fire-cosmetic-masks.py` derives their weights directly
from each original atlas pixel, without resizing, warping, eroding, or feathering
artwork. Red-to-yellow transition pixels interpolate between the two selected
palettes only through the source orange transition (18–32° hue); pure red and
yellow families remain independent. Every chromatic source pixel inside all 61 frame bounds is covered;
neutral white/gray/black pixels are unchanged. Weights total 255 on covered
pixels and are zero outside source alpha. This is color-based segmentation,
not a claim of hand-drawn outfit/skin/hair/weapon separation.

The renderer replaces hue while preserving source HSL lightness and saturation
variation (scaled for a muted/gray selection). It copies source alpha exactly.
There is no new painted layer blended over a retained original-colored border.
White flame cores, highlights, dark outlines, pose geometry, anchors and timing
remain from the original. Keeping either region on Original intentionally keeps
that region's original warm color. Embedded magic in the atlas follows its
source palette; separate gameplay projectiles are unchanged.

The source atlas and alignment JSON remain byte-identical:
- fire-approved.webp SHA-256: 067f9b536d334e410d4b2921fabc329eaccb0e4ed2667236f6856b35a65c459e
- fire-approved.json SHA-256: d2186c3bcf64983dff3ceb9d4e7d2dfe7d4b25b6f8ee81a5bc3ec846fd8522ab

## Controls and save compatibility

My Account → Cosmetics → Fire colors opens two region buttons, eight swatches
per region (Original plus seven rewards), one character preview, Equip, and
Default. Turn and Run let players inspect movement without animation/facing
form dropdowns. Locked choices preview but cannot be equipped. Layouts support
portrait and landscape, keyboard focus, and reduced motion.

For compatibility, Red parts use the existing `outfit` slot and Yellow parts use
`skin`. Existing IDs, unlocks, mastery XP and account data remain recognized.
Old hair and weapon color IDs remain in the catalog/storage but are hidden and
ignored by rendering. Opening the page does not erase saved equipment. Explicitly
equipping the new two-color appearance or pressing Default replaces only Fire's
color slots; halos and attack trails remain equipped. Other fighters are unchanged.

New colors use the existing Level 2/5 Fire mastery requirements, existing account
RPC and existing lobby profile transport. No new inventory currency or combat
values. Recolored cropped frames use the existing bounded 8 MiB LRU cache;
there is no pixel processing on cache hits.

## Verification artifacts

See `docs/review/fire-colors/VERIFICATION.md` for final test results and the
portrait, landscape, all-frame, and actual gameplay-scale captures. Pixel tests
alone do not establish artistic quality; the captures are provided for review.

## Multiplayer incident scope

The owner reports multiplayer restored and supplied a Render startup log showing
“Fusion Throwdown lobby server ready.” We could not independently access Render
or GitHub Pages from this Cloud environment: the network proxy denied both hosts.
The earlier production outage's cause is therefore **not established**. A cold
start warning is not proof of the cause.

Comparing 27d642c8e756458700c40ff7d521b5654eff089e to the cosmetics release found
no changes to server/index.js, lobby-room.js, lobby-client.js, protocol, server
URL, allowed-origin configuration, or Dockerfile. Both server versions passed
local health, allowed/rejected WebSocket origin, public directory, Quick Match,
explicit room-ID join, authoritative movement, reconnect, synchronized results,
and once-only signed result submission checks. These are local checks, not live
Supabase or Render verification. Explicit room-ID join is not private-room
access control; the current game does not implement invite-only room visibility.

## Rollout, only after visual approval

1. Keep this working branch unpublished until approved. Do not revert database
   data or deploy the old frontend wholesale: its catalog can prune new Fire IDs.
2. Once approved, update Render to the approved source commit first so its shared
   cosmetic catalog accepts the added color IDs. No protocol or environment
   variable changes are required. Existing clients still use protocol 4.
3. Confirm `/health` reports `ok: true`, `protocolVersion: 4`,
   `snapshotCodec: json-delta-v1`, and `movementPrediction: movement-v1` (unless
   explicitly disabled in the existing configuration). Social/ranking flags
   depend on existing server credentials and should not be changed here.
4. Publish the matching client through the repository's existing GitHub Pages
   deployment workflow. No Supabase schema, RLS, or account changes are needed.
5. On iPhone, reload the game, sign in, open My Account → Cosmetics → Fire colors.
   Try each region separately, both together, Turn, Run, Equip, and Default. Test
   a lobby and match with a second device using a different account or a guest.
6. If a visual regression occurs, switch FIRE_COSMETICS_ENABLED off and rebuild
   the client; keep catalog IDs/storage support. Do not delete player inventory.
