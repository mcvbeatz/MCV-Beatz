# Cosmetic groups, lobby showcase and final match sequence

This work is on `lobby-cosmetics-match-ending`; it has not been published.

## Interface

My Account → Cosmetics starts with Auras & Halos, Frames, Badges, Titles,
Animated Decorations, and an optional All cosmetics view. Categories retain the
existing unlock requirements, visual previews, comparison, equip and unequip logic.
Mastery reward links open the corresponding group and item preview.

The lobby's Elemental button opens a native modal using the real Battle Setup
renderer: artwork, active abilities, collapsed passive accordion and the existing
five comparison ratings. Selecting a card previews it; Use confirms the choice.
Cancel, X and Escape discard an unconfirmed choice. The modal pauses local lobby
input, preserves the room connection, and closes when the match starts. Forced
mode element restrictions remain in place. Portrait, landscape and forced
landscape use the existing orientation coordinate system. The footer stays
accessible while the showcase scrolls.

## Final match sequence

`match-ending.js` captures presentation data once when a final winner is chosen.
The authoritative result is locked immediately and cannot be replaced by a
repeated finish callback. The server stops combat processing. A three-second
wall-clock deadline precedes the existing four-second victory presentation and
then the existing results flow. Intermediate touchdowns, wave breaks and draws
do not create this final-victory sequence.

Rendering uses separate visual copies at 0.18 animation speed. It never invokes
combat updates, collision damage, objective processing or progression. Fighter
motion is a short wall-checked continuation capped at 28 world units; it is not
additional gameplay. Projectiles, effects and death animations advance visually.
The original victory/defeat presentation remains afterward. Racing and Dungeon
music continue through results; other result music starts after the lead-in.

Each sequence carries an ID and server start/end timestamps in existing snapshots.
Clients use a monotonic estimate of server time and available half-RTT estimates,
so repeated or stale updates do not reset the deadline. Players and spectators
receive the same timestamp. Exact simultaneous display is limited by clock
estimation, delivery jitter and browser frame scheduling, especially before the
first RTT sample. A late client shows only the remaining part of the sequence.

`match-ending-audio.js` plays the supplied cue at normal speed once per ID, seeking
to the elapsed offset on delayed arrivals and skipping expired cues. A bounded
session-storage history prevents sound replay on reconnect/reload in the same tab.
Mute, hidden tabs, suspended audio contexts and missing/failed recording loads do
not block results. Leaving the battle cancels pending playback.

### End Sequence recording

The supplied **End Sequence.mp3** is installed unchanged at
`src/assets/sfx/end-sequence.mp3` and imported directly by the soundtrack module.
It is preloaded and decoded with the existing ending audio controller. The clip is
approximately 2.9 seconds, fits within the three-second visual lead-in, plays at
normal speed, and respects SFX volume. Delayed snapshots seek to the elapsed part
of the cue; repeated snapshots and results review do not replay it.

This recording-only addition needs a client build/GitHub Pages publication after
approval. It needs no Render redeployment, protocol change or Supabase migration
when the existing match-ending implementation is already deployed.

Recording verification: all 574 unit tests, 25 targeted browser tests and the
production build pass. The browser test decodes the actual recording and checks
one normal-speed playback for every Play mode, plus the live application hook.
The built MP3 has the same SHA-256 as the uploaded file.

## Compatibility and initial sequence-feature deployment (after approval)

- Gameplay protocol remains **4**. These are additive snapshot fields; JSON delta
  transport, compression, movement prediction and reconciliation are unchanged.
- When installing the synchronized sequence feature for the first time, deploy
  its source to **Render first**, then republish the client to **GitHub Pages**.
  Adding or replacing the MP3 alone does not require a Render deployment.
- An older client still receives the existing authoritative victory/results flow;
  it does not render the new visual lead-in. An updated client with an older server
  falls back to the old flow because no ending field exists.
- No new Render environment variables. `/health` retains protocol 4.
- **No Supabase migration or configuration changes.**
- No live deployment was performed for this work. Do not run the publishing script
  or push the deployment branch until the user approves.

## iPhone review

1. Open the approved preview/build in Safari and choose Auto-Rotation in Settings.
2. In My Account → Cosmetics, open each group, preview a locked reward, and equip
   and remove an unlocked one. Locked rewards should remain unavailable to equip.
3. Create a multiplayer lobby. Tap Elemental, preview Light and Dark, open the
   passive accordion, and rotate the phone. Scroll the showcase; Cancel and Use
   should remain reachable. Cancel should preserve the original elemental.
4. Finish a match with another browser watching. The final action slows for three
   seconds, then the usual winner presentation and results follow. A normal
   Gridiron touchdown or wave break must not trigger the final-match sequence.
5. Confirm End Sequence plays once at normal pitch when the final slow motion starts;
   reconnecting or revisiting results must not replay it.

## Validation

See the final task report for the completed test counts and screenshots. New
coverage includes real multiplayer clients plus a spectator behind an 80 ms RTT
link with jitter and delayed/dropped application updates, immutable winner and
combat state, fixed ending deadlines, existing music exceptions, cosmetic groups,
modal cancellation/confirmation, and portrait/landscape/forced-rotation rendering.

## Changed files

- UI: `src/progression-ui.js`, `src/progression.css`, `src/lobby-ui.js`,
  `src/lobby-element-picker.js`, `src/setup-profile.js`, `src/setup-screen.css`.
- Integration: `src/app-shell.js`, `src/main.js`.
- Final sequence: `src/match-ending.js`, `src/combat.js`, `src/lobby-room.js`,
  `src/lobby-client.js`, `src/match-ending-audio.js`, `src/sound.js`,
  `src/music-catalog.js`.
- Tests: `test/match-ending.test.js`, `test/multiplayer.test.js`,
  `test/online-enhancements.test.js`, `test/sports-countdown.test.js`,
  `test/browser/lobby-ending.spec.js`, `test/browser/lobby.spec.js`,
  `test/browser/usability.spec.js`.
- Documentation: this file.

### Completed checks (2026-12-04)

- `npm test`: **564 passed**, no failures or skipped tests.
- `npm run build`: passed; the existing large-bundle advisory remains.
- Playwright: **51 passed** across lobby-ending, lobby, usability, ability-sfx,
  audio-countdown, setup-reference, setup-compact and online-enhancements suites.
- The six lobby-ending cases were rerun after final popup sound/screenshot checks.
- Screenshots inspected: popup portrait, landscape and forced landscape; expanded
  passives and scrolled comparison rows; category groups; existing compact Battle
  Setup in portrait and landscape. Real browser tests use Chromium, not a physical
  iPhone/Safari device.
- Audio cue timing was tested with a controlled buffer. The actual requested MP3
  remains unverified and absent; it must be supplied before audio is complete.

No bandwidth/latency improvement is claimed for this UI/presentation update. The
network test verifies consistent timestamps and unchanged authoritative combat
state under the controlled delayed link; it is not a production latency benchmark.
