# Fire Outer Flame / Inner Flame palette revision

This supersedes the four-region visual design in FIRE-COSMETICS-PHASE-1.md.
The original generated prototype masks are reference artifacts, not accepted
production segmentation. See `docs/review/fire-colors/VERIFICATION.md` for
validation and rollout status; source implementation alone is not proof of a live deployment.

## Visual cause and correction

The old generator resampled 1454 × 1082 prototype drawings to the 2048 × 1523
atlas, reconstructed body regions from overlapping generated shapes, and
feathered inside boundaries to half strength. These shapes did not faithfully
cover the original red/yellow surfaces. Blending new colors with retained warm
edges produced the orange outlines and the appearance of an overlay.

Fire now has two independently selectable regions: **Outer Flame** (the source
red family) and **Inner Flame** (the source yellow family).
`scripts/build-fire-cosmetic-masks.py` derives weights directly from each original
atlas pixel, without resizing, warping, eroding, or feathering artwork. Source
orange pixels (18–32° hue) define the transition. Every chromatic source pixel
inside all 61 frame bounds is covered; neutral white/gray/black pixels are
unchanged. Weights total 255 on covered pixels and are zero outside source alpha.
This is color-based segmentation, not hand-drawn outfit/skin/hair/weapon separation.

The first two-region implementation interpolated **hue angles**. Blue-to-yellow
therefore traversed green even with aligned masks. The correction computes two
independent fixed-hue shading ramps, then joins their RGB values. If the palette
hues are more than 75° apart, their source-orange transition passes through a
neutral midpoint at the average ramp lightness instead of another saturated hue.
Neighboring hues such as Azure/Violet blend directly. Original is represented by
an unchanged source pixel; pure pixels of an unselected region are byte-identical.
No original-colored layer is left underneath a new translucent color coating.

`FIRE_REGION_PALETTES` centralizes separate outer and inner colors. The same name
has a richer, deeper outer ramp and a brighter inner ramp. Each ramp retains the
source saturation variation and applies a monotonic lightness curve through the
selected midtone (`shadedSourceLightness ** (log(targetLightness)/log(0.5))`).
Revision 4 also retains luminance variation carried by the original warm hues;
see [detail and respawn fixes](FIRE-DETAIL-RESPAWN.md). This
preserves shadow/highlight ordering, source texture and near-white highlights;
pure neutral pixels are unchanged. Source alpha is copied exactly, including
translucent fringes. The neutral bridge is a deliberate low-saturation transition,
not a third color option.

| Color | Outer Flame | Inner Flame |
|---|---|---|
| Azure | #2354bd | #76c4ff |
| Jade | #188452 | #83efc5 |
| Violet | #7137c7 | #b18aff |
| Rose | #b52b70 | #ff91c7 |
| Silver | #78818f | #d9e8f5 |
| Copper | #a44e27 | #ffbd82 |
| Umber | #663b2c | #dba984 |

All 61 stand/run/damage/strike/cast/victory frames use this same path, with their
original anchors and timing. Embedded flame effects follow their source palette;
separately rendered gameplay projectiles remain unchanged. Original + Original
bypasses recoloring entirely. Other fighters are untouched.

The source atlas and alignment JSON remain byte-identical:
- fire-approved.webp SHA-256: 067f9b536d334e410d4b2921fabc329eaccb0e4ed2667236f6856b35a65c459e
- fire-approved.json SHA-256: d2186c3bcf64983dff3ceb9d4e7d2dfe7d4b25b6f8ee81a5bc3ec846fd8522ab

## Controls and save compatibility

My Account → Cosmetics → Elemental colors → Fire opens two region buttons, eight swatches
per region (Original plus seven rewards), one character preview, Equip, and
Default. Turn and Run let players inspect movement without animation/facing
form dropdowns. Locked choices preview but cannot be equipped. Layouts support
portrait and landscape, keyboard focus, and reduced motion.

For compatibility, Outer Flame uses the existing `outfit` slot and Inner Flame uses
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

## Authorized rollout

The user explicitly authorized publication after passing validation.

1. Run unit tests, browser regressions and the production build. Do not revert
   database data or deploy an old frontend wholesale: its catalog can prune new IDs.
2. Push the validated source commit to `main` and update Render so its shared
   cosmetic catalog accepts the added color IDs. No protocol or environment
   variable changes are required. Existing clients still use protocol 4.
3. Confirm `/health` reports `ok: true`, `protocolVersion: 4`,
   `snapshotCodec: json-delta-v1`, and `movementPrediction: movement-v1` (unless
   explicitly disabled in the existing configuration). Social/ranking flags
   depend on existing server credentials and should not be changed here.
4. Publish the matching client with `npm run deploy:pages` (the existing script
   retests, builds and fast-forward pushes `gh-pages`). Wait for GitHub's Pages
   deployment to succeed. No Supabase schema, RLS, or account changes are needed.
   Vite emits content-hashed scripts and masks; palette revision 4 is included in
   the in-memory sprite cache key. Reloading loads a new script and an empty cache.
   Never clear local storage or account data to refresh art.
5. On iPhone, reload the game, sign in, open My Account → Cosmetics → Elemental colors → Fire.
   Try each region separately, both together, Turn, Run, Equip, and Default. Test
   a lobby and match with a second device using a different account or a guest.
6. If a visual regression occurs, switch FIRE_COSMETICS_ENABLED off and rebuild
   the client; keep catalog IDs/storage support. Do not delete player inventory.
