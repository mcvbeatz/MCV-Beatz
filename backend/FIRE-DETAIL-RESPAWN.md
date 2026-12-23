# Fire fine detail and match appearance — 23 December 2026

## Respawn diagnosis and fix

The supplied War recording shows Jade at 0–2 seconds, death around 3 seconds,
and an original-colored fighter after respawn at 14 seconds. `Combat.respawn()`
rebuilds the existing fighter object to clear temporary state. Its retained-field
list omitted `cosmetics` and `displayName`, so the next authoritative snapshot
contained no equipped appearance. This was not a failed account save or cache.

Respawn now keeps those two match identity/appearance fields while retaining the
existing clearing of fusion, status effects, charging, health and cooldown state.
`nightForm()` uses the same destructive reset pattern; it now preserves those
fields through Light/Dark conversions as well. The renderer still applies Fire
colors only to Fire. No temporary combat bonuses are made persistent.

The fix is in shared Combat code and applies offline and on the authoritative
server, including Gridiron round resets that call respawn. Equipment ownership,
account storage and progression are unchanged. No new client authority, network
message or protocol version is introduced.

## Fine-detail diagnosis and fix

Fully saturated red, orange and yellow can all have the same HSL lightness.
Revision 3 retained that lightness but discarded the brightness differences
carried by warm hue variation. This could flatten the orange/yellow detail
inside eyes and along contours into a nearly uniform selected color.

Revision 4 retains that shading signal before the existing palette tone curve.
The original pixel's weighted RGB brightness (.2126 R + .7152 G + .0722 B) is
compared with the native ramp's reference brightness at the same maximum/minimum
channel values: orange at the outer mask's 18° boundary, yellow for the inner
ramp. The ratio darkens existing shading as needed but never brightens a detail.
Each selected hue and saturation still comes from its independent palette.

This operates on original source pixels, not hand-painted eyes or generated
features. Original/default regions, neutral whites, alpha, frame crops and anchors
are unchanged. The atlas, alignment JSON and native mask are byte-identical.
Contrasting colors still use the controlled neutral bridge; all 64 palette pairs
and the atlas-wide Azure-only check still pass without new green contamination.

The optimized kernel uses 4,097-entry tone lookup tables and the existing 8 MiB
frame cache. Cache revision 4 and the content-hashed production script prevent
reuse of revision-3 generated frames after loading the new build.

## Validation

- 662 unit/integration tests passed; production build passed.
- 27 focused browser tests passed, including existing account/progression,
  lobby, guest/team, and cosmetic regressions.
- New lifecycle tests cover repeated respawns in War, TDM, FFA, CTF, Fusion Rush,
  Gridiron, Turnpike and Roulette; Night form changes; and packed authoritative
  snapshots. They also verify temporary combat effects still clear.
- Two production-built browser clients retain Jade after the actual ten-second
  War respawn, a second death/respawn, and peer reconnect. No profile reapplication
  is used to repair the respawn during the test.
- Both regions were tested across all 61 frames. Original/current comparisons
  include front, side, running, damage, casting and victory, at 64px gameplay
  height and an enlarged 144px character height. The comparison's earlier shader
  is frozen in a test-only fixture, so it does not require a full Git checkout.
- An initial browser attempt was interrupted when a concurrent standalone build
  cleared the preview's dist directory (HTTP error before the match opened).
  The final complete run executed without a concurrent rebuild and passed.

Images and measurements: [verification report](../docs/review/fire-colors/VERIFICATION.md).
These are local Chromium checks with mocked authentication, not physical-iPhone
or live Render/Supabase verification. The original illustration's detail remains
the limit; no replacement pupils or other artwork have been drawn.

## Deployment

The earlier immediate-publication authorization applies to these Fire fixes.
Deploy the new source on Render and publish the matching GitHub Pages build.
Updating Pages alone improves detail but cannot repair an old authoritative
server's respawn reset. No Supabase migration or environment-variable change is
required. Protocol 4 and existing accounts remain compatible.

After deployment, reload Safari, equip Jade, enter War, and verify it remains
selected after respawning. Compare Azure eyes using the preview's Turn and Run
controls. Do not clear saved data to refresh sprites.
