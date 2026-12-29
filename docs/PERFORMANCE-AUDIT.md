# Fusion Throwdown performance review

Baseline `c7c32e7` and working branch `codex/performance-audit`. Local tests using Node 24, Chromium and loopback WebSockets on a shared Linux host with a two-CPU quota. All arrows show baseline → candidate. Values below describe these runs only.

## Findings and changes

* The old offline loop consumed at most 40 ms per paint. At 10 FPS it advanced only 4.8 seconds per 12 real seconds. That can explain a clock deficit like the reported one, though the recording alone cannot establish where it happened. The room server independently capped a late tick at 50 ms. Short delays now advance through at most four bounded steps, up to 160 ms locally or 200 ms on the server. Longer suspensions still drop excess time to avoid runaway catch-up. Visibility changes reset the client clock. Network clients still submit movement once per presentation update, and authoritative outcomes stop catch-up.
* The game already painted static arenas once, but scaled the full backing canvas each frame. A draw probe on the tower measured about 19 ms per draw. Cropping alone made little difference. The new viewport cache uses the current backing resolution and high-quality sampling, reusing a padded raster across small camera moves. Zoom, viewport and map changes invalidate it. Above 3,145,728 padded pixels it uses direct drawing, limiting the extra cache to 12 MiB RGBA. Characters, glows, animation, effects, objectives, health bars and minimap still render live. No DPR or art quality reduction. Map references are released when leaving battle.
* The HUD repeatedly parsed SVG and rewrote text and attributes. It now updates changed values and skips the recurring battle pass in menus. Mode-specific controls no longer get overwritten twice. The app caches the existing catalog's aura IDs instead of searching 412 entries for every fighter on each snapshot.
* The game requested legacy atlases even when approved atlases replaced all their poses. A clean instrumented Duel startup went from 79 to 35 image objects and 178.58 to 104.30 MB of encoded asset bodies. The sum of image dimensions × 4 went from 651.1 to 387.1 MiB. This is potential pixel storage, not measured process or GPU memory. A 4 MiB frame cache replaces permanently retained full-sheet spawn tints. Fire and other material recolors already had bounded caches, so their pixels, masks, inventory and unlock logic are unchanged.
* In a crowd CPU profile, snapshot encoding and line-of-sight checks led the sampled work. Floor lists now follow dungeon stage and wave travel access, and collision tests reuse sorted segment intervals. The Turnpike profile separately identified repeated projections over all 408 track segments. A spatial index preserves original segment order and falls back to the full scan outside the swept wall.
* Zombies keeps the five-second batches, rate of one plus kills up to 100 per batch, gate timing, spawn checks, shared route cache and distant AI cadence. There is no added population cap. The existing 90-unit grid now reuses numeric buckets and neighbor scratch storage. Axis rejection skips impossible separation pairs before computing distance. Spawn eligibility is computed once per batch. Off-camera drops skip text and glow drawing with padding. Dead enemies are already filtered by the simulation. Ally revival and fallen animations remain intact.
* Protocol 4, compression and 10 Hz target delivery remain. The server omits AI routing and scheduling scratch from both snapshot paths. Delta encoding reuses detached JSON-safe nodes, copies mutable metadata and builds full frames on demand for keyframes, resync and periodic sampling. Full-size telemetry now samples materialized keyframes rather than forcing a full encode per tick. Unpacking avoids per-property entry arrays. Existing prediction, interpolation, identity and authority checks stay in place.

## Twelve-second Zombies comparison

The recording reported five seconds of game time in twelve seconds. I reproduced a smaller deficit here. With 160 enemies added through the normal spawner and eight allies, I measured the following continuous 844 × 390 Chromium samples. Baseline and candidate started from the same seed. Combat remained active, so the changing number of enemies could differ across runs.

| Camera | FPS | Game seconds | Draw ms/frame | Callback p95 ms | Peak actors |
|---|---:|---:|---:|---:|---:|
| Player | 26.05 → 53.93 | 10.61 → 12.02 | 18.90 → 2.34 | 30.50 → 9.80 | 212 → 209 |
| Panning | 26.56 → 38.64 | 10.76 → 12.03 | 19.25 → 3.57 | 31.60 → 11.40 | 209 → 211 |

A separate normal-spawn run lasted 65.01 wall seconds, advanced 65.01 game seconds, and reached 53 actors at 58.9 average FPS. The match was still in progress. The shorter stress samples below also matter. One 160-enemy sample reached only 24.1 FPS with an 87 ms callback p95, and the dense single-room case remained below 30 FPS. The longer samples do not guarantee a sustained minimum on phones.

## Per-mode results

Each browser sample in the per-mode table covers 36 frames after a 550 ms settling period, with an 844 × 390 touch viewport and requested DPR 3 (existing backing cap 2). FPS is based on animation callbacks. Frame p95 measures main game callback work in milliseconds and excludes deferred GPU work. These are short samples, not sustained phone rates. Fighters use available reviewed colors and auras. The harness swaps simulation state into one renderer, so its selected menu configuration is shared. Browser sessions use separate baseline and candidate Vite servers. Tick means use a separate seeded 15-second fixed-step Node run at 30 Hz. Peaks and restarts come from the long candidate simulation.

| Mode | FPS | Frame p95 ms | Mean tick ms | Simulated seconds | Peak actors | Restarts |
|---|---:|---:|---:|---:|---:|---:|
| Dungeon | 38.9 → 47.7 | 25.3 → 5.4 | 1.108 → 1.617 | 600 | 19 | 21 |
| Boss | 25.6 → 60.0 | 38.6 → 3.1 | 0.440 → 0.354 | 600 | 8 | 26 |
| Zombies | 25.0 → 60.0 | 64.2 → 3.4 | 0.285 → 0.326 | 900 | 469 | 7 |
| Gridiron | 21.2 → 60.0 | 8.2 → 4.4 | 0.532 → 0.760 | 600 | 8 | 3 |
| Turnpike Racing | 36.8 → 60.0 | 30.6 → 12.9 | 3.343 → 0.588 | 600 | 8 | 6 |
| Capture the Flag | 30.9 → 60.0 | 35.2 → 6.0 | 1.535 → 0.911 | 600 | 8 | 3 |
| Solo Waves | 38.2 → 60.0 | 28.7 → 7.3 | 0.086 → 0.101 | 600 | 4 | 23 |
| Team Waves | 30.0 → 60.0 | 35.2 → 3.3 | 0.365 → 0.905 | 600 | 15 | 8 |
| Elemental Roulette | 32.3 → 60.0 | 30.7 → 4.1 | 1.341 → 0.331 | 600 | 24 | 3 |
| Free For All | 30.0 → 60.0 | 34.1 → 10.8 | 0.556 → 0.321 | 600 | 33 | 3 |
| War | 25.0 → 60.0 | 35.0 → 5.0 | 1.539 → 0.659 | 600 | 42 | 3 |
| Team Death Match | 30.4 → 53.9 | 33.7 → 6.1 | 1.030 → 0.358 | 600 | 11 | 8 |
| Fusion Rush | 29.2 → 58.3 | 33.4 → 5.0 | 0.583 → 0.589 | 600 | 39 | 3 |
| Survive the Night | 34.4 → 60.0 | 33.6 → 6.7 | 1.300 → 0.639 | 600 | 8 | 6 |
| Duel | 34.4 → 60.0 | 32.1 → 3.4 | 0.070 → 0.067 | 600 | 2 | 45 |
| Fused II Duel | 24.4 → 56.8 | 93.1 → 5.1 | 0.110 → 0.072 | 600 | 2 | 26 |
| Fused III Duel | 33.9 → 60.0 | 31.4 → 7.0 | 0.108 → 0.085 | 600 | 2 | 23 |
| Team Brawl | 38.9 → 48.8 | 27.7 → 10.0 | 0.510 → 0.797 | 600 | 11 | 18 |

Long runs are accelerated, continuous engine sessions with AI driving seats, automatic reward selection, corridor steering and restarts after completed rounds. They include travel and quieter phases. These are not ten-minute real-time rendered matches. The harness requests the largest lobby size or uses the mode's roster rules. Peak actors include enemies and summoned copies. No claim that every character, ability combination or map permutation ran for the full duration. Short Node results include warmup and scheduling noise, and some modes measured slower.

## Crowd and presentation stress

| Scene | FPS | Draw ms | Callback p95 ms | DOM mutations/frame | Game seconds per second |
|---|---:|---:|---:|---:|---:|
| Zombies | 25.00 → 60.01 | 19.03 → 1.11 | 64.20 → 3.40 | 40.00 → 0.03 | 0.66 → 1.00 |
| 160 enemies | 23.86 → 24.14 | 20.79 → 8.24 | 38.70 → 87.00 | 40.06 → 0.75 | 0.84 → 1.00 |
| 160, camera pan | 25.30 → 27.63 | 21.35 → 5.42 | 44.90 → 37.60 | 40.03 → 0.75 | 0.89 → 1.00 |
| 160, same room | 17.36 → 25.93 | 32.63 → 14.72 | 63.80 → 43.00 | 43.33 → 0.75 | — |
| Menu | 58.33 → 60.00 | 0.00 → 0.00 | 2.60 → 0.80 | 35.00 → 0.00 | — |

The crowd scenes start with 160 enemies plus eight players, then allow normal elimination. The pan case moves camera focus continuously. The same-room stress forces all enemies together and may reach the match ending during the sample, so its clock ratio is excluded. Countdown, intermission and results can pause game clocks independently of FPS.

Candidate portrait samples at 390 × 844, in FPS — duel 53.8, zombies 60.0, crowd 55.3, pan 56.8, dense 32.8, menu 60.0.

Mean milliseconds per stage in a separate seeded Zombies stress run, five three-second episodes per starting count. The first snapshot is excluded from transport measurements. Delta bytes are JSON before compression.

| Enemies | Tick | Pack | Encode | Parse and patch | Unpack | Mean delta bytes |
|---|---:|---:|---:|---:|---:|---:|
| 114 | 4.85 → 3.33 | 4.38 → 4.27 | 10.84 → 4.40 | 1.72 → 1.05 | 2.60 → 1.73 | 49141.83 → 30238.50 |
| 160 | 5.27 → 3.16 | 5.65 → 4.56 | 15.21 → 5.68 | 2.42 → 1.44 | 2.47 → 1.94 | 67000.05 → 39749.28 |
| 320 | 8.64 → 6.21 | 7.40 → 7.10 | 23.24 → 9.06 | 3.60 → 2.57 | 4.23 → 4.08 | 131737.29 → 75589.89 |

## Multiplayer measurements

Local real WebSocket benchmark, compression level 6, delta transport and prediction enabled. Each trial has two seconds of warmup and eight measured seconds. Trial 1 ran baseline first, trial 2 ran candidate first. Clients move, strike and charge. The Zombies benchmark begins with 100 spawned enemies and AI-driven connected seats. Wire KB uses decimal units, extrapolated per player per minute. RTT is loopback ping, not input-to-photon latency. The event loop monitor uses a 20 ms resolution. Server CPU is process CPU time. Both runs are included because host contention and simulated workloads varied.

| Trial / scenario | Wire KB/min | CPU ms/s | Tick p95 ms | Loop delay p95 ms | Snapshots/s | RTT ms |
|---|---:|---:|---:|---:|---:|---:|
| 1 / 1v1 | 159.27 → 164.31 | 77.91 → 111.35 | 2.16 → 2.59 | 21.12 → 21.12 | 10.01 → 9.85 | 0.84 → 1.57 |
| 1 / 4v4 | 440.49 → 428.29 | 101.64 → 211.63 | 2.81 → 6.67 | 21.10 → 23.20 | 9.98 → 9.76 | 0.60 → 1.84 |
| 1 / 5v5 | 518.04 → 567.48 | 123.05 → 228.19 | 16.23 → 7.36 | 43.48 → 22.33 | 9.11 → 9.88 | 1.16 → 2.01 |
| 1 / Zombies | 3492.94 → 2803.58 | 412.79 → 499.32 | 33.74 → 30.81 | 40.08 → 39.78 | 9.47 → 9.74 | 20.47 → 2.09 |
| 2 / 1v1 | 159.97 → 161.98 | 86.51 → 165.22 | 3.08 → 11.18 | 21.05 → 21.95 | 10.00 → 9.65 | 0.65 → 8.96 |
| 2 / 4v4 | 440.27 → 425.60 | 127.07 → 194.61 | 3.82 → 6.35 | 21.28 → 23.30 | 9.98 → 9.65 | 0.94 → 4.12 |
| 2 / 5v5 | 571.97 → 561.10 | 151.81 → 142.92 | 4.54 → 5.04 | 21.81 → 21.02 | 9.98 → 9.89 | 1.03 → 0.74 |
| 2 / Zombies | 3696.99 → 2826.45 | 419.74 → 356.03 | 26.84 → 20.07 | 33.24 → 28.80 | 10.03 → 10.01 | 1.46 → 0.83 |

The WebSocket results are mixed. Zombies used about 20–24% fewer wire bytes per player per minute across the two trials. CPU cost and tail latency increased in some other rooms, especially 1v1 and 4v4. There is no evidence for a general server CPU or RTT improvement from these runs. The counts and durations are small and the shared host varied. Recheck these rooms under sustained load on a staging host before rollout.

### Isolated snapshot work

To separate snapshot work from transport, both implementations packed and encoded the same evolving simulation in one Node process. Each used its own graph and encoder, alternating order each frame. These figures use process CPU per snapshot over 120 samples after 30 warmups. Finished rounds were restarted to avoid timing idle results screens. The measurements exclude WebSocket compression, room envelopes and delivery.

| Mode | Seats | Snapshot CPU ms | JSON bytes |
|---|---:|---:|---:|
| ffa | 2 | 0.600 → 0.431 | 1826 → 1826 |
| tdm | 8 | 1.409 → 1.083 | 5808 → 5808 |
| war | 10 | 1.297 → 0.979 | 7108 → 7108 |
| zombies | 8 | 16.066 → 7.982 | 58946 → 33040 |

## Memory and correctness

* Over 235 accelerated restarts across modes, the largest sampled post-GC Node heap was 9.59 MiB. Zombies samples including startup and end were 6.227, 7.04, 7.169, 7.356, 7.983, 7.319, 7.444, 7.445 MiB. Retained heap after the last mode was 8.48 MiB. This includes harness arrays and JIT warmup. Collection was forced between samples. Concurrent workloads make long-run timing unsuitable as a microbenchmark.
* Across twelve Playwright switches between Duel, Dungeon and Zombies, the same setup screen retained 267 → 267 listeners, 1174 → 1174 nodes and 10.64 → 10.98 MiB JS heap after collection. Browser JS heap excludes native canvas, image and GPU memory. This bounded check cannot establish the absence of every leak.
* A separate comparison against the baseline matched 70,000 generated visibility queries across seven map types and 5,296 seeded simulation ticks across 18 modes. Compared fighter positions, health, alive state, forms, targets, kills, scores and projectile coordinates at 30 Hz, up to 300 ticks per mode or match end. Zombies started with 160 enemies in this comparison.

## Regression checks

* `npm test` passed all 690 Node tests. `npm run build` succeeded. Vite warned about chunks larger than 500 kB after minification. Cold loading on limited mobile connections remains a concern.

* The selected Playwright suites covered 46 cases. The first run passed 41. Five passed on targeted reruns after updating stale test fixtures and expectations. Ice and Abyssal now use the established discovery helper, check the visible portrait and render both other directions with the production renderer. The three remaining failures reproduced against the unchanged baseline. Teleport now checks all four approved poses on entry and exit in each direction with normalized body height. The Zombies test now actually rotates, checking the active HUD for each orientation. Gridiron checks the existing three-second celebration and paused clock before verifying possession.
* Multiplayer tests exercised room creation, lobby discovery, Quick Match, ready state, captain countdown, multiple clients, reconnect, mixed protocol-4 clients, dropped and delayed snapshots, authoritative combat, spectator promotion, independent results, and rematch. These used local servers. Browser checks included touch travel, simultaneous charging and movement, device rotation, HUD stability, native-scale background comparison, reviewed material masks and saved Fire colors. The Fire test verified 61 changed frames without alpha errors or edits outside the mask.
* Unavailable measurements include physical iPhone Safari, Chrome on iOS, physical Android, GPU counters, device memory, thermal throttling, WAN and hosted Render latency. Chromium device emulation and forced GC cannot validate those. Particle, glow, shadow and projectile costs are included in whole-frame figures. They were not independently timed, and no effect or animation was disabled.
* Review on a phone should include a cold load, repeated rotations, a moving camera during a crowded round, multiple ten-minute matches and at least fifteen minutes of Zombies with two clients. Watch for sustained frame pacing, battery heat, input lag and diverging clocks. No graphics setting, spawn limit or automatic quality reduction was introduced.

## Change inventory

| Area | Files |
|---|---|
| Simulation and room timing | `src/simulation-clock.js`, `server/index.js`, `src/main.js` |
| Navigation and crowds | `src/battle-maps.js`, `src/event-maps.js`, `src/zombies.js` |
| Rendering, startup, account colors and HUD | `src/render.js`, `src/characters.js`, `src/app-shell.js`, `src/main.js` |
| Snapshot transport | `src/multiplayer-protocol.js`, `src/snapshot-delta.js` |
| Measurement | `scripts/performance-audit.mjs`, `scripts/performance-browser.mjs`, `scripts/performance-compare.mjs` |
| Tests | `test/performance.test.js`, `test/browser/performance.spec.js`, `test/browser/ice-abyssal.spec.js`, `test/browser/teleport-animation.spec.js`, `test/browser/zombies.spec.js` |
| Report | `docs/PERFORMANCE-AUDIT.md` |

## Reproduction

Use a trusted separate checkout of the baseline and the same Node version for both sets of measurements. Run the Node harness from each checkout, copying the benchmark scripts into the baseline first. For the browser harness, point PORT at the corresponding running Vite server. Run the two versions sequentially. CHROMIUM_PATH defaults to /usr/bin/chromium.

```sh
node --expose-gc scripts/performance-audit.mjs 15
node --expose-gc scripts/performance-audit.mjs 600
node scripts/performance-compare.mjs ../baseline
PORT=5173 node scripts/performance-browser.mjs
PORT=5173 SAMPLE_MS=12000 node scripts/performance-browser.mjs crowd pan
PORT=5173 SAMPLE_MS=65000 node scripts/performance-browser.mjs zombies
PORTRAIT=1 node scripts/performance-browser.mjs duel zombies crowd pan dense menu
RESTARTS=12 node scripts/performance-browser.mjs duel crowd pan menu
BENCH_TRANSPORT=delta BENCH_PREDICTION=1 BENCH_SECONDS=8 npm run bench:network
npm test
npm run build
npx playwright test test/browser/{performance,network-performance,online-enhancements,zombies,battle-hud,movement-prediction,fire-cosmetics,roster-materials,lobby,teleport-animation,ice-abyssal}.spec.js --workers=1 --timeout=90000
```

The changes are for review. A future release needs the updated room server on Render and a rebuilt Pages client. The wire protocol remains version 4. No Supabase migration, account changes or new environment variables are required.
