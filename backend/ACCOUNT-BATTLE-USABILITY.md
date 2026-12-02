# Account, rotation and battle usability review

Implementation branch: `account-battle-usability`, based on v0.68.0 (`def5160`).
Publication was approved by the owner on December 2, 2026. Gameplay protocol 4
and the existing server APIs are unchanged. The verification below records the
pre-publication review.

## Behavior and causes

### Rotation

`orientation.js` previously measured only `innerWidth/innerHeight` and listened
only to `window.resize`. Mobile browsers can update the visual viewport and
layout viewport in separate steps. The old app could retain stale dimensions
until another window resize. Old CSS also contained a second immersive rotation
and width/height swap, although later rules overrode it in the ordinary Chromium
cases tested.

`viewport.js` now computes one logical CSS-pixel viewport. At normal zoom it uses
`visualViewport` dimensions and offsets. Orientation, visual-viewport resize and
scroll, fullscreen, window resize and a document ResizeObserver all feed one
animation-frame-coalesced refresh, with a final settled measurement. Only the
orientation root rotates; the top-layer Settings dialog follows that same
geometry. The renderer continues sizing its sharp backing canvas independently
(up to 2× pixel density). Geometry changes release obsolete pointer captures;
unchanged refresh events do not interrupt held controls. Auto mode does not
rotate when the keyboard shortens the visible viewport.

Controlled browser reproduction, using the old orientation module versus the
new module with the same current UI: start at 844×390, then deliver a
visual-viewport-only change to 390×844 while layout dimensions remain stale.
The old root remained **844×390**; the new root became **390×844**, with no added
rotation. Ordinary repeated Chromium viewport rotations worked both before and
after. This identifies a real stale-measurement path; it is not a claim that
physical iPhone Safari's exact timing was reproduced.

### Spectator controls

An actual spectator never advanced the playing member's `lobbyRound` marker.
Consequently every battle snapshot was treated as a new round and `receiveGame`
released input roughly ten times a second. A held stick could not keep panning.
Fresh presentation is now keyed to room, round, phase and membership transitions,
not the participant-only round marker. Existing local camera focus is preserved
across reconstructed snapshots.

The same `cameraSpectating()` predicate now controls camera movement, input
routing and the HUD. Spectator/felled input moves a bounded local focus only.
A felled member sends one neutral transition; their camera directions are not
sent as fighter movement. Playable ghosts retain their normal controls. Respawn
restores the normal camera. SPECTATING replaces form buttons only during eligible
battle spectating, pulses subtly, and stays static for reduced motion. Actual
spectators no longer see an infinite respawn timer.

### Control layout ownership

`battle-layout.css` owns the battle-only layout matrix, explicitly excluding
`data-lobby="true"`. Superseded overrides were removed from older stylesheets.

| Context | Arrangement |
| --- | --- |
| Portrait Standard battle | Bottom-left stick, middle ability grid, bottom-right Strike; extra abilities add rows and reserve matching canvas space. |
| Portrait Strike Cluster battle | Identical stick position, abilities above/left of Strike. |
| Landscape Standard battle | Existing intentional arrangement retained. |
| Landscape Strike Cluster battle | Separate left movement rail, central canvas, right ability/Strike rail. |
| Lobby | Existing lobby geometry, independent of ability-layout preference. |

Controls retain their existing event handlers, charging states, labels and
icons. Canvas dimensions drive rendering and world-space touch conversion;
there is no visual-only canvas stretch. The supplied text specification was
used for portrait placement. `IMG_4760.jpeg` was not available in this turn, so
an exact visual comparison to that missing image remains unverified.

### Account and cosmetics

The identity card is above all five vertical account tabs and stays present in
every section. Favorite Elemental opens the existing picker, saves immediately
on selection with confirmation, and uses the existing account metadata/device
preference. No new competing preference or mode-rule override was introduced.

Cosmetic cards and the larger Previewing/Currently equipped comparison reuse
`profileMarkup`, the same character assets and the same CSS used by equipped
profile/report cosmetics. All five existing slots are covered: aura, frame,
badge, title and animated decoration. Card animations are paused to avoid
running hundreds of animations; the larger preview animates unless reduced
motion is enabled. Short descriptions explain the display location, including
the aura's battle ground ring. Locked items can be previewed but not equipped;
existing ownership validation is unchanged. Previewing never persists a choice.

Sync visibility uses explicit cloud and device states, not success-message text
matching. Success with a valid device copy hides the status and Retry Sync.
Pending, offline, failed, damaged-save and newer-version warnings remain visible.
Cloud success with failed device storage shows a device-backup warning and Retry
device save. Mutations during a sync remain pending and trigger another sync.
Account refresh after sync preserves the selected preview.

### Results and footer

The final-slide Return to Lobby button stays enabled with the authoritative
remaining time. It sends the existing `resultsDone` message and waits for the
server's member transition. Failed sends or missing acknowledgments provide
retry messaging. It does not change the shared deadline, restart the game or
re-award progression. The duplicate upper early-return button is removed; the
Last Results review close button remains. The main-menu footer reads `MCV`.

## Changed source files

- New: `src/viewport.js`, `src/battle-layout.css`, `src/progression-status.js`.
- Orientation/controls: `src/orientation.js`, `src/ability-layout.js`,
  `src/main.js`, `src/app-shell.css`, `src/interface-update.css`, `src/style.css`.
- Camera/results: `src/camera.js`, `src/render.js`, `src/app-shell.js`,
  `src/lobby-client.js` (send success reporting only).
- Account: `src/progression-ui.js`, `src/progression-storage.js`,
  `src/progression.css`.
- Tests: new `test/usability.test.js`, `test/browser/usability.spec.js`;
  updated lobby, online-enhancements, progression and session-results browser
  tests retain their checks with the new UI locations/labels and signed-in setup.

No combat, prediction, server, protocol, database schema or reward definitions
were changed.

## Publishing procedure

1. This branch and its screenshots were reviewed and approved for publication.
2. Publish the tested client to GitHub Pages using the repository's existing
   deployment procedure (`npm run deploy:pages`, from the approved revision).
   It builds and pushes the generated site to `gh-pages`; do not run before
   approval. GitHub → repository → Settings → Pages should continue using the
   existing `gh-pages` configuration.
3. **Render: no new deployment required** for this update. It reuses the
   v0.68.0 server's `resultsDone` and spectator behavior. If a server still runs
   an older release without those features, update it to the existing compatible
   release before publishing the client. No new environment variables or health
   fields are required.
4. **Supabase: no migrations, settings or authentication changes required.**

## iPhone check, on the approved preview or after publishing

1. Open the game in Safari and reload it. Settings → Play Orientation →
   Auto-Rotation. Turn off iPhone Portrait Orientation Lock in Control Center.
2. Start a match, turn the phone sideways and upright several times, and try
   Move immediately after each turn. Repeat with Settings open, in a lobby, and
   while spectating. Test both Safari with browser bars and, if used, your
   Share → Add to Home Screen shortcut.
3. In portrait, compare Standard and Strike Cluster: Move should stay in the
   same bottom-left position. In landscape Cluster, the map should remain clear
   between the control rails. Try a fusion or Zombies pickup with extra skills.
4. Join an active match as a spectator. Hold Move to pan for several seconds;
   SPECTATING should remain visible and no fighter should move on your behalf.
5. Sign in → My Account: the profile and Favorite Elemental button should be
   above Overview. Pick an elemental, see the saved confirmation, and reload.
   Open Cosmetics and preview a locked item, an aura, a title and a decoration;
   compare them to the equipped look before choosing Equip.
6. At match end, tap Next twice. Tap Return to Lobby before its timer expires.
   A second player should remain in results, and Last Results should still open
   from your lobby. The captain must still start the next match.

Physical iPhone Safari, device safe-area hardware and real Supabase credentials
are not available to the automated checks. Browser tests use actual Chromium
pointer/touch events, iPhone-sized viewports, a local authoritative WebSocket
server and controlled account fixtures. These checks do not replace the device
steps above.

## Verification results

- `npm test`: **558 passed, 0 failed** on the final source.
- `npm run build`: **passed**.
- Broad relevant Playwright run: **71/73 passed**. Fusion Rush's delayed
  position-sample assertion failed once (42.93 units against its 35-unit limit),
  then passed all **three unchanged isolated reruns**.
- The existing 400 ms knockback-animation test remains timing-sensitive here:
  it requires more than eight distinct displayed positions. Updated client:
  **1/3 isolated runs passed**, with failures observing 8 and 5. Unmodified
  v0.68.0 (`def5160`) client on this same machine: **0/3 passed**, observing
  5, 8 and 8. No thresholds or assertions were relaxed. This is an outstanding
  baseline verification limitation, not a claimed green networking suite or a
  measured performance improvement. The comparison used the same local server,
  assets, dependencies, simulated link and test, with only the archived client
  source exchanged; Vite's temporary allow-list included the shared fonts.
- Final focused UI and display-density run: **9/9 passed**. Includes all five
  new account/cosmetics, rotation, spectator/results, lobby-isolation/Zombies,
  and passive-note/reduced-motion tests; plus the four existing resolution tests.
- Fullscreen entry/exit and fallback checks: **2/2 passed**.
- Existing tests covered two simultaneous humans, queued spectators, delayed
  snapshots, prediction fallback/reconnect, all eight multiplayer movement
  scenarios, account ownership/persistence, results idempotency, mobile touch
  scrolling, forced orientation and every setup profile. Tests use fixtures;
  no live account credentials or production database writes were needed.

Screenshots and the controlled viewport comparison are preserved in
[`docs/review/account-battle-usability`](../docs/review/account-battle-usability/README.md).
The tests write captures to `FUSION_REVIEW_DIR`, or the operating system's temp
folder under `fusion-usability-review` when that variable is omitted.
