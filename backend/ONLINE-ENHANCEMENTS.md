# Online responsiveness, adaptive AI and spectating (v0.68.0)

## Authority and prediction

The production baseline (`150f7e1`) suspended prediction for knockback and Speed
Burst. `samplePresentation` then overwrote the interpolation with raw snapshot
positions whenever the local prediction returned null. This made those movements
advance at the snapshot rate (~10 Hz), although the client drew at 60 Hz.

Confirmed knockback and dash velocity now integrate on the separate predicted
actor with the same `integrateMovement` function as the server. Knockback decays
with the existing exponential law. Burst duration ages **after** movement, like
server `updateBurst`; boosts/slow age before movement. Clients never create a new
impulse or activate a boost speculatively. Pending input replay, acknowledgments,
bounds, stale-update suspension and the delta transport are retained.

Confirmed forces/boosts use a speed-based clear-path correction allowance,
bounded at 220 world units, with the existing 70 ms decay time constant. The
allowance uses confirmed velocity and the authoritative step gap (capped at
350 ms when estimating decayed impulses); it does not accept client positions.
This accommodates dashes spanning more than one snapshot. Ordinary corrections
retain their 24-unit threshold. If stale updates or the replay limit suspend
prediction, the last displayed position is held rather than jumping backward to
an older snapshot. Fresh authority resumes reconciliation; unsafe transitions
discard the hold. These constants live in `PREDICTION_LIMITS`. Portal approaches, immobilization, hazardous
ground transitions and unknown/stale movement fall back to interpolation rather
than raw steps. Teleport/respawn/form changes and large or obstructed displacements
still snap. No authoritative position, damage, hit, ability cooldown, or score is
accepted from a client.

Use `?prediction=0` to compare with the existing interpolated presentation;
`?netdebug=1` shows RTT, rendering and reconciliation diagnostics. These are
browser URL developer flags, not additional player settings.

## Difficulty

`ai-difficulty.js` centralizes thresholds and decision periods. Signed-in totals
are read by the server from the existing `player_stats` table using that user's
verified session. Client-provided stats/difficulty are ignored. No service-role
key is needed. Existing Overall Performance exclusions remain unchanged; the
v0.58 historical-totals migration must already have been applied for accurate
historical data.

Guests, unavailable/malformed totals, fewer than five wins+losses, or K/D below
1 receive Easy. K/D 1–<2 is Normal; 2+ is Hard. Zero deaths uses denominator 1.
Stats are fetched when connecting; a new connection refreshes them. Tiers are
assigned once at match start from current playing humans, excluding spectators.
Each team's AI repeats the same ordered tier mixture, rather than taking the
strongest human as the difficulty for everyone. Different AI counts can leave a
one-slot rounding difference. Dynamically spawned enemies use the fixed match
mixture too.

Decision periods are 240/120 ms for Easy/Normal; Hard decides every server tick (~33 ms). Between decisions AI keeps
its last movement intention, integrated every simulation step; combat timers,
health, speed, damage, shielding and cooldowns are unchanged. Existing visibility
and targeting rules remain the only information available to AI. Hard is the
existing full decision cadence, not an omniscient tier. Offline and Practice
have no assigned difficulty mix and retain their previous AI behavior.

Private totals and cached steering are not in world snapshots. Like existing
client-submitted progression, underlying account totals are not cheat-proof.

## Racing rail

The visible stone/light rail follows the existing spline circuit. Walkability is
the tube around the actual sampled centerline minus fighter clearance. Movement
is swept in at most eight-unit steps and projected against the nearest rail,
allowing sliding rather than crossing the infield. Flight, bursts, pushes,
teleport destinations and portal exits all use the same map geometry. Checkpoints,
lap counting, track shape and normal movement values are unchanged.

Protocol remains 4. `courseWalls` is included in map state: the new client falls
back to legacy open-course collision with an old server. A new server asks old
clients to refresh before joining Racing, avoiding mismatched wall prediction.
Other old clients retain their supported waiting-lobby and results behavior.

## Spectators and early results

The optional `spectate-v1` capability is requested with the existing codec and
movement capabilities. New directories include active matches with captain,
mode, occupancy, status and authoritative remaining simulation time. They refresh
through the existing 2.5-second directory polling. Untimed modes show In progress;
expired regulation with a continuing match shows Sudden death. These are estimates,
not wall-clock promises: celebrations and pauses stop the simulation clock.

Spectators have no fighter or match ticket. Commands are rejected by room
membership checks before combat handlers; they receive no stats, rewards or
progression. The movement stick pans their local camera. A maximum of 16 watchers
per room bounds load. Their FIFO queue promotes into AI seats when the room returns
to its waiting phase, respecting alternating team seats and capacity. Excess
watchers stay queued; captain start rules and succession remain intact.

During results, Back to lobby opts only that member into a separate Colosseum
waiting scene. Others keep the same finished battle and results deadline. Last
Results stays available. The server returns the room when everyone is done or
the original deadline expires; it never starts the next battle automatically.
Profile/team/start controls remain disabled until the room has actually returned.
The waiting scene is serialized once per room, not per recipient.

Unexpected disconnects reserve playing identity/match ID for up to 60 seconds
while AI takes over. Signed-in reconnects use verified identity; guests receive a
private random resume token stored in sessionStorage. It is not broadcast or
logged. Spectators can resume their queue order within the same window. Explicit
Leave relinquishes the seat. Reservations expire, and an empty reserved room is
removed after expiry. A Render restart loses in-memory rooms and reservations.

## Deployment and device check

1. Deploy the source commit to Render first (Dashboard → multiplayer service →
   Manual Deploy → Deploy latest commit), or wait for the configured auto-deploy.
2. Check `/health`: `ok: true`, `protocolVersion: 4`,
   `snapshotCodec: "json-delta-v1"`, `lobbyFeatures: "spectate-v1"`, and
   `movementPrediction: "movement-v1"` when prediction is enabled.
3. Publish the tested GitHub Pages build with `npm run deploy:pages`.
4. No new environment variables or Supabase migrations are required. Existing
   `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` enable authenticated difficulty
   lookup; failure safely uses Easy. Existing Render diagnostics flags remain.
5. On iPhone, refresh the game in Safari. With Auto-Rotation, disable iOS Portrait
   Orientation Lock. Check Setup in both orientations, join an active game as a
   spectator, pan with Move, then test returning early from results. Two accounts
   or separate guest browser sessions are required for two playing identities.
6. For movement comparison open the same URL with `?prediction=0`, rejoin and
   compare with the normal URL. Append `?netdebug=1` to see aggregate diagnostics.
   RTT itself will not shrink; prediction improves local presentation.

A rollback must restore both source and the matching Pages build. Existing
`MOVEMENT_PREDICTION=0` disables negotiation on Render as an emergency workaround;
remote/interpolated movement remains available. No account data migration occurs.

## Measurements and limitations

Benchmark JSON files are under `backend/benchmarks/2026-11-30-*`. Synthetic force
replay uses 30 Hz authority, 10 Hz snapshots and 60 Hz draws at 0/40/80/150/250 ms
RTT. Browser trials use two real Chromium clients and an ordered application-message
proxy with delay/jitter/dropped updates; they do not simulate radio/TCP congestion.
The wire benchmark measures actual compressed WebSocket bytes and isolated server
CPU in 1v1, 4v4, 5v5 and Zombies scenarios. Short randomized combat samples are noisy;
observed timing differences must not be interpreted as guaranteed speedups.

Live Render latency and physical iPhone Safari cannot be measured from this
workspace. Native-device checking is still needed. Server-created movement cannot
be shown before its first authoritative update arrives; no combat prediction was
introduced to disguise that latency.


### Measured comparison

Baseline is repository commit `150f7e1`, with the same Chromium and local server.
Each browser force trial lasts 1.5 seconds with two connected human clients and
stationary AI to isolate presentation. Positions are world units, not pixels.
These are short controlled trials, not population averages or live Render tests.

| 80 ms simulated RTT | Before: largest frame step | After: largest frame step | After: mean reconciliation |
|---|---:|---:|---:|
| Knockback (700 initial impulse) | 44.80 | 18.82 | 0.040 ms |
| Speed Burst | 65.65 | 29.49 | 0.053 ms |
| Tailwind movement | 32.85 | 6.11 | 0.047 ms |

Tailwind already used prediction. Its deterministic replay is essentially
unchanged; the browser difference includes scheduling/correction differences and
must not be attributed to a new speed formula. At 80 ms RTT, the Tailwind start
input-to-draw estimate was 21.9 ms with prediction and 189 ms without it (one
observed start each). Baseline prediction was already 21.2 ms. Network RTT itself
is not improved. After-update browser rendering was ~60 FPS in this condition;
the baseline Tailwind sample briefly fell to 54.8 FPS, so this is not evidence of
a general rendering speedup. Prediction-off interpolation produced smaller force
steps (7.67 knockback / 11.09 burst), at the cost of its additional presentation
lag; the comparison does not hide that tradeoff.

At 150 ms RTT plus 25 ms jitter, dropped application snapshots and 250 ms stalls,
maximum steps were: knockback **44.45 → 111.50**, burst **259.35 → 38.14**, and
Tailwind **88.54 → 7.23**. The knockback regression occurred after an 842 ms update
gap: the entire impulse was mostly over before its first usable snapshot. Bounded
prediction intentionally stops, and a large authoritative correction can still
snap. A lost resync keyframe can extend the gap because the existing retry is
rate-limited to once per second. Prediction does not solve missing authoritative
updates. The new hold prevents snapping backward merely because replay times out.
Mean reconciliation in the stressed after samples was 0.067–0.140 ms; rendering
58–60 FPS. No universal lag or rubber-banding elimination is claimed.

The deterministic 30 Hz / 10 Hz / 60 Hz replay additionally covers 0, 40, 80, 150
and 250 ms RTT. Its JSON includes both enabled/disabled traces and position lag.
Real browser coverage includes two clients across TDM, FFA, War, Fusion Rush,
CTF, Gridiron, Turnpike and Zombies, plus mobile/landscape UI and delayed updates.

Existing compressed-delta wire benchmark, eight seconds per scenario:

| Scenario | KiB/player/min before → after | Process CPU ms/sec before → after | Mean server tick ms before → after |
|---|---:|---:|---:|
| 1v1 | 161.4 → 156.5 | 20.2 → 28.2 | 0.216 → 0.336 |
| 4v4 | 435.9 → 439.5 | 48.7 → 45.6 | 0.435 → 0.424 |
| 5v5 | 558.2 → 558.8 | 54.3 → 57.3 | 0.463 → 0.532 |
| Zombies | 4715.0 → 3630.2 | 235.8 → 244.3 | 3.662 → 3.711 |

Snapshot delivery stayed about 10.0–10.12 Hz. Compression, shared room encoding,
delta format and backpressure are unchanged. CPU measurements are mixed: **no CPU
improvement is claimed**. Random combat and the requested newcomer AI cadence
change the Zombies population/activity, so its bandwidth reduction is not a
codec improvement. Normal team-match bandwidth remained approximately unchanged.
Raw JSON retains compressed bytes, serialized bytes, tick/encoding timings and
event-loop measurements for inspection.

Reproduce with `node scripts/ability-movement-benchmark.js`,
`node scripts/ability-browser-benchmark.js` (Vite running on 5173), and
`npm run bench:network`. `BENCH_OUTPUT` selects the output file; browser comparison
supports `PREDICTION=0`, `BENCH_URL`, and `BENCH_SERVER` for an isolated baseline.
The browser script requires Chromium at `/usr/bin/chromium`.


## Validation and file inventory

- `npm test`: 554 passing tests, including shared movement, force corrections,
  stale presentation bounds, all setup forms, race rail sweeps, mixed AI tiers,
  spectator authority/FIFO promotion and guest reconnects.
- Production Vite build passes. It retains the existing large-chunk warning;
  this update does not split or remove game assets.
- 53 relevant Playwright tests pass, covering reference setup at 960×1280,
  1280×720, 390×844 and 844×390; forced orientation; all setup profiles;
  lobby control geometry; eight-mode two-client prediction; guest/captain flows;
  settings/accounts; touch scrolling; and spectator/results synchronization.
- The full spectator queue reconnect edge case is additionally covered by a
  real-WebSocket test: reconnecting humans reclaim their actor/match ID even
  when all 16 watcher slots are occupied. Watcher reservations retain capacity
  and FIFO order for the documented reconnect window.
- Actual portrait, landscape, phone and fusion screenshots were captured and
  visually inspected. They are attached to the implementation task's final report.
  Real iPhone Safari and live Render latency remain unverified.

Modified/added paths (benchmark files include raw measurements, not player data):

- `README.md`
- `backend/BATTLE-SETUP-DESIGN.md`
- `backend/MOVEMENT-PREDICTION.md`
- `backend/ONLINE-ENHANCEMENTS.md`
- `backend/benchmarks/2026-11-30-ability-after.json`
- `backend/benchmarks/2026-11-30-ability-before.json`
- `backend/benchmarks/2026-11-30-browser-after.json`
- `backend/benchmarks/2026-11-30-browser-before.json`
- `backend/benchmarks/2026-11-30-browser-off.json`
- `backend/benchmarks/2026-11-30-wire-after.json`
- `backend/benchmarks/2026-11-30-wire-before.json`
- `index.html`
- `package-lock.json`
- `package.json`
- `scripts/ability-browser-benchmark.js`
- `scripts/ability-movement-benchmark.js`
- `server/index.js`
- `src/ai-difficulty.js`
- `src/app-shell.js`
- `src/camera.js`
- `src/combat.js`
- `src/event-maps.js`
- `src/event-render.js`
- `src/icons.js`
- `src/interface-update.css`
- `src/lobby-browser.js`
- `src/lobby-client.js`
- `src/lobby-room.js`
- `src/lobby-status.js`
- `src/lobby-teams.js`
- `src/main.js`
- `src/movement-prediction.js`
- `src/multiplayer-protocol.js`
- `src/network-presentation.js`
- `src/setup-metadata.js`
- `src/setup-profile.js`
- `src/setup-screen.css`
- `test/browser/layout-polish.spec.js`
- `test/browser/movement-prediction.spec.js`
- `test/browser/navigation-camera.spec.js`
- `test/browser/online-enhancements.spec.js`
- `test/browser/setup-reference.spec.js`
- `test/event-modes.test.js`
- `test/lobby-spectator-network.test.js`
- `test/movement-prediction.test.js`
- `test/online-enhancements.test.js`
- `test/setup-metadata.test.js`
