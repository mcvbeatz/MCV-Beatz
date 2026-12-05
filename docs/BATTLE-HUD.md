# Battle HUD layout review

This change is client-side and isolated to active battles. Lobby controls, networking,
ability validation and combat values are unchanged. Do not deploy this branch without approval.

## Layout ownership

`battle-control-geometry.js` computes CSS-pixel rectangles from the usable game-wrap,
orientation, visible action count, form count and safe areas. `ability-layout.js`
applies those rectangles on resize or UI state changes, not every simulation frame.
`battle-layout.css` owns active-battle styling. Its selectors explicitly exclude the lobby.
The previous landscape Strike Cluster side strips have been removed.

Portrait reserves a HUD and lower control band. Landscape draws the arena across
the full available game-wrap, like the approved references. A protected camera-focus
rectangle above controls is shared by both layouts. The renderer uses the actual
canvas size and the same camera transform for pointer-to-world mapping. Minimap
placement comes from the same geometry. Drawing resolution still follows DPR (capped at 2).

The joystick and Strike anchors do not change with ability layout or count. The two
layouts reserve the larger of their required control bands, preventing a camera-size
jump when toggling the setting. There is consequently some unused space above the
Standard controls when the equivalent cluster requires a second row.

## Ability count behavior

| Actions | Standard | Strike Cluster |
|---|---|---|
| 0 | Movement and Strike only | Same |
| 1–2 | Horizontal middle cards | Above Strike, right then left |
| 3 | Portrait 2×2; landscape row when it fits | Two above, one left of Strike |
| 4 | Portrait 2×2; landscape four across or two rows | Three above, one left of Strike |
| 5 | Middle grid | Three above, two left if space permits |
| 6–8 | More middle-grid rows | Direct-access middle grid |

A short landscape viewport with several form tabs or large safe insets also uses
the grid fallback if the circular cluster would collide with the HUD. Nothing is
paged or hidden; no additional tap is needed to access an ability. The real dynamic
buttons keep their original order, IDs, pointer handlers, charge meters and shortcuts.
Long labels wrap. Compact phone status text is smaller than desktop text.

## Input and safe areas

The joystick uses a 32px left margin and 34px bottom clearance, plus mapped device
safe insets. Geometry checks include the thumb's size and full 0.34-radius input
travel, rather than just the outer circle. Pointer capture continues beyond its
visible edge. Input now subtracts the joystick border before calculating its center;
previously the 2px border introduced a directional bias. This corrects coordinate
normalization, without changing the game's movement speed.

Safe insets are remapped when a forced orientation rotates the app. Auto-Rotation
uses the existing viewport system and ResizeObserver. The screen is not stretched
with a new CSS transform. Spectators retain the same movement anchor; combat-only
controls remain hidden through the existing spectator state.

## Visual comparison and limits

Screenshots use the real rendered arenas, fighters and icons. They cannot exactly
match illustrated walls, character positions or lighting baked into the mockups.
The compact teal/gold HUD, horizontal Standard cards and circular Strike Cluster
controls follow the approved visual hierarchy. Phone touch targets take precedence
over exact image scaling. Single-form landscape tabs are omitted because the health
panel already names the elemental; multiple-form switching remains available.

Physical iPhone Safari, its changing browser chrome, hardware safe insets and native
fullscreen still require device verification. Chromium mobile emulation and simulated
safe insets do not establish physical-device compatibility on their own.

## Review on iPhone (after an approved preview or release)

1. Open the supplied preview URL in Safari. This branch has not replaced the live game.
2. In Settings choose **Play Orientation → Auto-Rotation**, then **Ability Layout → Standard**.
3. Start Solo Waves with Light. Rotate the phone both ways several times.
4. Open in-battle **Settings**, select **Strike Cluster**, and resume. Confirm the joystick
   stays in place and the battlefield keeps its width.
5. Drag the joystick in a full circle, then hold movement while pressing Strike and Healing
   with another finger. Lift both fingers and confirm movement/charging stops.
6. Test a four-ability form such as Demonic in Practice, and acquired Zombies abilities.
7. Join a lobby and confirm its original controls are unchanged. Check spectator movement
   after being felled, then return to play.
8. Repeat with Safari's bars expanded and collapsed and, if used, the Home Screen version.

## Deployment

After approval, merge the working branch and publish the client to GitHub Pages using
the repository's existing Pages workflow/script. No Render redeployment, network
protocol change, environment variable, Supabase setting or database migration is
required. Keep the previous Pages revision available for rollback.

## Files changed

- `src/battle-control-geometry.js`: shared control, canvas, safe-area and minimap rectangles.
- `src/ability-layout.js`: cached DOM layout updates and orientation mapping.
- `src/battle-layout.css`: battle-only HUD and touch presentation.
- `src/camera.js`, `src/render.js`: focus rectangle, actual viewport and minimap integration.
- `src/battle-maps-render.js`, `src/corruption-map-render.js`: protected minimap positioning.
- `src/main.js`: joystick border-box/content-box coordinate correction.
- `test/battle-control-geometry.test.js`, `test/browser/battle-hud.spec.js`: geometry, input and visual coverage.
- `test/browser/usability.spec.js`: checks the protected focus region for the approved landscape overlay design; portrait still checks the entire physical canvas.
- `test/browser/resolution.spec.js`: waits for the rendered backing-store dimensions after an asynchronous viewport change, preserving the exact DPR assertion.

The existing Battle Setup implementation was retained. Its collapsed-by-default
passives, reachable battle actions, level-specific active skills, inherited passives,
long lists and separate portrait/landscape arrangements are covered by the setup
browser suites. This HUD refinement does not replace that work.

## Verification — 2026-12-05

- `npm test`: **574 passed**, zero failures.
- `npm run build`: passed. Vite still reports the existing large-bundle advisory.
- The 48-scenario targeted browser run covered HUD layouts, setup/reference screens,
  usability, accounts, guest teams, DPR resolution and multiplayer prediction.
  Forty-six passed on the first full run; two resize assertions raced a fixed 100ms
  sleep. They now poll the same exact backing-store condition and pass at DPR 1, 2 and 3.
- After the final layout refinements, the 12 affected HUD/resolution/usability scenarios
  passed across the final run and targeted rerun. The new circle-travel fixture was
  corrected to use the same radius on both axes; the successful rerun tests gestures
  extending to 60% of joystick width, beyond the visible ring, plus multitouch and cancel.
- Actual 1/2/3/4-skill forms were tested at all nine viewport sizes. Synthetic eight-action
  controls also passed with simulated 44px notch insets and a 21px bottom safe area.
- Two connected clients passed the existing prediction/synchronization checks in TDM,
  FFA, War, Fusion Rush, CTF, Gridiron, Racing and Zombies, including 150ms RTT,
  reconnect/version fallback and authoritative special-movement transitions.
- Portrait/landscape captures for Light and four-ability Demonic were opened and visually
  inspected, together with collapsed/expanded Battle Setup captures.
- In the Light captures, the 390×844 viewport uses a 388×463 CSS-pixel canvas; 844×390
  uses 842×340. Both Standard and Strike Cluster have identical canvas rectangles.

The full historical browser suite is **not claimed to be green**. Three older tests
also fail on the unchanged `b1e07e2` baseline: `fused-skills` expects Lightning's old
three-skill list (it now includes Flood); `lobby` expects immediate dismissal when
selecting a form (the showcase requires confirmation); `navigation-camera` assumes
all horizontally scrolled carousel cards are onscreen. Their assertions were not
removed or weakened in this update. Baseline evidence and current run logs are in
`/workspace/artifacts/battle-hud/` in the review workspace.

Reproduce the targeted review with:

```sh
npm test
npm run build
FUSION_HUD_REVIEW_DIR=/tmp/fusion-battle-hud npx playwright test \
  test/browser/battle-hud.spec.js test/browser/setup-compact.spec.js \
  test/browser/setup-reference.spec.js test/browser/usability.spec.js \
  test/browser/interface-update.spec.js test/browser/resolution.spec.js \
  test/browser/guest-teams.spec.js test/browser/movement-prediction.spec.js --workers=2
```

No production publication was performed for this HUD branch. Physical iPhone Safari
validation remains the device-specific follow-up; use the steps above with a preview.
