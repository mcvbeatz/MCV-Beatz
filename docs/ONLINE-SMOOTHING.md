# Practice and online motion audit

Base revision `8f411f2`. These are local measurements on a shared Linux host with a two-core CPU quota, Node 24 and headless Chromium. The browser runs use 844 × 390 CSS pixels, touch emulation and DPR 3. No physical phones, Safari, cellular links or Render instances were measured. Repeated runs can vary considerably, especially under CPU contention. No account data was used.

## What caused the visible pauses

* The old remote fighter blend always lasted 100 ms. A late message left the last pose frozen. The old renderer drew projectiles and wave fronts directly from each network update. On an ideal 10 Hz link this held a moving shot still for 1,450 of 1,740 paints at 60 FPS.
* The new presentation follows server timestamps with a moving estimate of arrival variation. It normally holds four snapshots, with a hard limit of eight, and adds up to 35 ms of jitter margin for remote playback. Playback rate is bounded to 78–122%. No object extrapolates through an unknown impact. Death, form changes, portals, wall crossings, missing objects and long interruptions break continuity immediately. Static hazards and hit indicators remain authoritative. Some traveling abilities with changing velocity or complex ownership deliberately snap to their confirmed state.
* Local inputs bypass that queue. Starts and releases go out immediately. On six 15 FPS paints with Air holding right on a clear path, the old 40 ms cap advanced 18.99 world units in 400 ms compared with 42.67 on twelve authoritative ticks. The new bounded catch-up reached 38.35. Only a continued direction can use up to 100 ms, split into steps of at most 1/30 second. The server still simulates every action.
* The old presentation rebuilt a position map, performed wall checks and traversed fighter properties through unique prototypes on each paint. The new code checks each adjacent pair once and reuses plain render records across paints. Offscreen drawing also skips bodies, falls, tokens, projectiles, waves and local effects with conservative margins. No changes to AI, collision rules, spawns, default fidelity or cosmetic caches.

## Controlled motion replay

Each moving target travels in a straight line. Simulated arrival delay is 40 ms plus a 26 ms sine variation and an additional 125 ms every 27 messages, preserving order. Counts are unchanged positions during known continuous motion over 1,740 paints. Smaller is better. The last column is the largest fighter step in world units. At high rates the original repeatedly restarted the same long blend, masking some pauses at the expense of lag.

| Hz | Fighter holds before → after | Shot holds before → after | Max step before → after |
|:--|--:|--:|--:|
| 10 | 148 → 62 | 1460 → 62 | 6.35 → 3.05 |
| 15 | 88 → 96 | 1333 → 96 | 5.00 → 3.05 |
| 20 | 86 → 116 | 1270 → 116 | 5.00 → 3.05 |
| 30 | 81 → 177 | 1169 → 177 | 4.92 → 3.05 |

## Per-mode CPU trace

Seeded 180-tick trace per mode. Simulation, AI and movement columns are mean thread CPU milliseconds per tick on the current simulation, with overlapping inclusive timings. Movement includes collision handling. The harness times the shared simulation once and feeds both transport paths the same state. Timing instrumentation itself has a cost. Multiplayer measures 50 updates after 10 warmups and six render samples per update without Canvas. The test requires identical serialized packets. CPU measurements include runtime noise and are directional. Dashes denote modes that run locally. FFA uses two seats. Other rooms request their largest listed size. Crowd adds 160 Zombies.

| Mode | Sim | AI | Move | Pack + delta ms/update | Unpack + prepare ms/update | Presentation ms/paint | Mean JSON bytes |
|:--|--:|--:|--:|--:|--:|--:|--:|
| dungeon | 2.53 | 1.26 | 0.42 | — | — | — | — |
| boss | 1.03 | 0.71 | 0.21 | 1.59 → 1.64 | 0.89 → 1.58 | 0.12 → 0.03 | 5471 |
| zombies | 1.31 | 0.66 | 0.41 | 4.00 → 4.44 | 2.20 → 1.42 | 0.42 → 0.06 | 3519 |
| gridiron | 1.86 | 1.14 | 0.32 | 3.32 → 2.40 | 3.07 → 1.83 | 0.53 → 0.03 | 6219 |
| turnpike | 1.82 | 1.00 | 0.54 | 2.71 → 5.38 | 1.69 → 2.87 | 0.26 → 0.06 | 5012 |
| ctf | 5.08 | 3.54 | 0.77 | 3.17 → 2.87 | 1.37 → 3.04 | 0.44 → 0.07 | 4810 |
| gauntlet | 0.25 | 0.11 | 0.04 | — | — | — | — |
| gauntlet-team | 2.20 | 1.17 | 0.20 | 3.26 → 3.18 | 2.25 → 2.27 | 0.35 → 0.06 | 5841 |
| roulette | 1.15 | 0.70 | 0.31 | 1.29 → 1.73 | 1.08 → 0.89 | 0.12 → 0.01 | 5594 |
| ffa | 0.26 | 0.16 | 0.06 | 0.38 → 0.30 | 0.40 → 0.35 | 0.03 → 0.01 | 1778 |
| war | 1.32 | 1.03 | 0.10 | 3.24 → 2.17 | 3.73 → 1.76 | 0.21 → 0.04 | 5731 |
| tdm | 2.24 | 1.33 | 0.38 | 1.93 → 4.08 | 1.75 → 1.89 | 0.24 → 0.06 | 4920 |
| rush | 2.69 | 2.08 | 0.28 | 3.36 → 3.00 | 2.03 → 2.39 | 0.71 → 0.07 | 5227 |
| corruption | 2.23 | 1.70 | 0.36 | 2.79 → 1.83 | 1.31 → 2.38 | 0.36 → 0.05 | 2393 |
| duel | 0.46 | 0.27 | 0.07 | — | — | — | — |
| fused | 0.61 | 0.17 | 0.11 | — | — | — | — |
| fused3 | 0.18 | 0.02 | 0.00 | — | — | — | — |
| team | 0.85 | 0.63 | 0.19 | — | — | — | — |
| crowd | 8.54 | 5.01 | 1.47 | 21.40 → 20.21 | 7.68 → 12.86 | 4.91 → 0.87 | 33007 |

The client shifts some work to receipt. The crowd case decreased presentation CPU per paint while increasing preparation CPU per snapshot. Interned graph references, one live-object index and a delta fast path avoid redundant work. Backpressured sockets are checked before packing, and a room with no writable recipients skips that send. Small-room timing is sensitive to CPU scheduling and compression. There is no evidence here of a consistent small-room CPU win.

## Snapshot cadence

Baseline transport with a test-only rate scheduler. The server simulates at 30 Hz. A 20 Hz target alternates one and two ticks. Each loopback scenario measured six seconds after warmup, with protocol 4, prediction, delta snapshots and WebSocket compression level 6. Wire figures count socket bytes excluding TLS and proxy overhead, extrapolated to a minute. The Zombies server benchmark starts with 100 extra enemies. The rate sweep overlapped browser work, so compare delivered cadence and tail latencies as well as CPU. Lower traffic at saturation can reflect missed sends.

| Room | Target Hz | Delivered Hz | CPU ms/s | Tick p95 ms | Loop p95 ms | Ping p95 ms | JSON B | Wire B | Wire MB/player/min |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| 1v1 | 10 | 9.35 | 161 | 7.09 | 27.10 | 6.61 | 1704 | 259 | 0.15 |
| 4v4 | 10 | 9.69 | 247 | 5.88 | 24.25 | 14.81 | 4428 | 714 | 0.42 |
| 5v5 | 10 | 9.82 | 286 | 7.45 | 23.82 | 21.26 | 5396 | 952 | 0.56 |
| Zombies | 10 | 9.31 | 672 | 36.14 | 42.80 | 51.21 | 19765 | 4878 | 2.75 |
| 1v1 | 15 | 14.50 | 173 | 4.06 | 22.38 | 13.21 | 1686 | 249 | 0.22 |
| 4v4 | 15 | 14.47 | 414 | 18.70 | 29.70 | 27.00 | 4308 | 703 | 0.61 |
| 5v5 | 15 | 14.28 | 437 | 15.43 | 27.62 | 23.64 | 5348 | 886 | 0.76 |
| Zombies | 15 | 11.66 | 1055 | 78.97 | 96.34 | 193.93 | 20239 | 4411 | 3.34 |
| 1v1 | 20 | 19.21 | 247 | 10.05 | 25.48 | 115.17 | 1722 | 267 | 0.30 |
| 4v4 | 20 | 18.30 | 386 | 14.13 | 34.83 | 23.42 | 4359 | 663 | 0.71 |
| 5v5 | 20 | 13.33 | 394 | 75.41 | 99.29 | 951.47 | 13590 | 1363 | 0.74 |
| Zombies | 20 | 10.51 | 695 | 135.17 | 154.93 | 1965.29 | 127302 | 13110 | 4.67 |
| 1v1 | 30 | 24.74 | 229 | 26.34 | 43.68 | 119.84 | 1815 | 248 | 0.35 |
| 4v4 | 30 | 20.95 | 347 | 52.45 | 87.43 | 580.35 | 8638 | 914 | 0.86 |
| 5v5 | 30 | 26.36 | 459 | 50.58 | 54.79 | 415.82 | 7625 | 1061 | 1.48 |
| Zombies | 30 | 9.44 | 759 | 298.01 | 267.78 | 3396.79 | 162924 | 15997 | 2.54 |

## Separate server check at 10 Hz

A second pair of runs used no simultaneous browser work. Six seconds per scenario with a separate server process and the same scripted WebSocket benchmark at the production cadence. Values are baseline → branch. Small differences in scheduling, number of ticks and amount of combat work make this a smoke test. Repetition on a production-like host is needed before a capacity decision.

| Room | Delivered Hz | CPU ms/s | Tick p95 ms | Loop p95 ms | Wire MB/player/min |
|:--|--:|--:|--:|--:|--:|
| 1v1 | 8.47 → 8.73 | 373.63 → 272.82 | 19.71 → 9.98 | 45.12 → 28.52 | 0.14 → 0.15 |
| 4v4 | 7.68 → 9.47 | 409.86 → 396.49 | 18.59 → 16.11 | 34.28 → 36.11 | 0.31 → 0.43 |
| 5v5 | 8.79 → 9.66 | 449.86 → 469.89 | 19.98 → 13.79 | 29.64 → 30.34 | 0.53 → 0.53 |
| Zombies | 7.60 → 9.15 | 813.94 → 836.98 | 53.18 → 39.07 | 54.82 → 55.71 | 2.28 → 2.73 |

Zombies delivered about 20% more snapshots per second. Wire traffic per minute also grew about 20%, with approximately 5 KB per player per delivered update on both runs. CPU rose about 3% per second. The 39.07 ms p95 tick remains over the 33.33 ms budget. The 4v4 sample used approximately 39% more wire traffic per minute. No across-the-board bandwidth saving is claimed.

## Browser comparison

Real-time localhost browser samples with one automated keyboard seat and AI. FFA has one opponent. Team Death Match uses a full roster. Crowd starts with 160 extra enemies. Added 90 ms round-trip delay with ordered jitter and periodic stalls. The KBPS run uses 80 ms and an additional 512 kbit/s application JSON queue, before accounting for compression. FPS includes browser scheduling and rendering. The 1% low is reciprocal mean of the slowest 1% of frame intervals. Draw measures the JS call, excluding deferred GPU work. Input measures the first visible position change submitted for drawing after movement starts, excluding panel scanout. A dash indicates no samples.

| Run | Mode | FPS | 1% low | Frame p50 / p95 / p99 ms | Draw ms | Input ms | RTT ms | Receive ms | Gap p95 ms | Fallback % | Peak actors |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Base client | ffa | 34.02 | 3.81 | 22.90 / 59.20 / 172.20 | 3.51 | 4.49 | 320.00 | 2.59 | 270.80 | 0.00 | 2 |
| Base client | tdm | 29.30 | 4.03 | 25.60 / 71.90 / 190.90 | 23.07 | 29.05 | 277.70 | 4.03 | 236.60 | 0.00 | 8 |
| Base client | crowd | 9.92 | 1.41 | 84.20 / 243.40 / 711.10 | 16.85 | 109.20 | 447.50 | 32.41 | 687.80 | 0.00 | 170 |
| Branch | ffa | 49.21 | 18.59 | 18.20 / 34.20 / 48.60 | 1.81 | 3.06 | 134.55 | 2.16 | 176.30 | 0.00 | 2 |
| Branch | tdm | 36.82 | 4.28 | 21.00 / 52.70 / 114.20 | 19.05 | 22.84 | 219.75 | 2.98 | 248.50 | 0.00 | 8 |
| Branch | crowd | 41.81 | 10.85 | 19.40 / 52.30 / 70.00 | 2.35 | 44.15 | 228.05 | 8.61 | 228.10 | 0.00 | 170 |
| KBPS | tdm | 30.41 | 5.03 | 27.60 / 60.90 / 188.90 | 23.94 | 28.24 | 223.75 | 4.02 | 229.50 | 0.00 | 8 |

The two browser passes used the same branch server and the same scripted controls. They ran sequentially for approximately eight seconds per case. Each had only two ping observations. Different measured RTTs, evolving encounters, browser cache state and host contention confound the FPS and latency comparison. Do not attribute the entire difference to the patch. Use the fixed trace for the cleaner smoothing comparison.

| Client | Mode | Mean arrival interval ms | Jitter ms | Mean buffer ms | Mean prediction error | Corrections/s¹ | Reconcile ms | Moving actors held % |
|:--|:--|--:|--:|--:|--:|--:|--:|--:|
| Base | ffa | 113.56 | — | — | 3.97 | — | 0.39 | 11.25 |
| Base | tdm | 114.02 | — | — | 5.30 | — | 0.45 | 9.66 |
| Base | crowd | 299.06 | — | — | 12.37 | — | 1.68 | 39.50 |
| Branch | ffa | 102.06 | 38.91 | 85.14 | 2.90 | 8.89 | 0.28 | 4.90 |
| Branch | tdm | 113.14 | 46.20 | 87.62 | 3.63 | 7.87 | 0.30 | 5.20 |
| Branch | crowd | 129.49 | 47.32 | 70.44 | 6.38 | 6.83 | 0.77 | 31.43 |
| KBPS | tdm | 103.27 | 49.00 | 127.79 | 4.93 | 8.21 | 0.44 | 2.93 |

¹ Number of reconciliations per second above a quarter of a world unit. The counter includes tiny eased corrections as well as snaps. The base client lacked this counter. Actor holds count identical rendered coordinates while velocity exceeds 30 units/s and include legitimate stops at obstacles. Jitter measures absolute arrival interval error relative to the authoritative interval. No active prediction fallbacks were observed during the short runs. The long-session results below show that this changes under load.

Local Canvas tests with cosmetic masks and auras, the same browser viewport and a separate encounter seed. These provide context for the online runs. They do not isolate the cost of transport because camera positions, cosmetics and encounter state differ.

| Local mode | FPS | Sim ms | Draw ms | Peak actors | Retained JS MiB |
|:--|--:|--:|--:|--:|--:|
| duel | 51.12 | 0.66 | 2.00 | 2 | 11.37 |
| ffa | 44.41 | 2.07 | 5.54 | 8 | 12.15 |
| tdm | 48.22 | 1.18 | 4.12 | 8 | 12.23 |
| crowd | 24.29 | 10.66 | 6.14 | 169 | 13.23 |
| dense | 10.59 | 34.69 | 13.61 | 168 | 13.44 |

## Sustained wall-clock testing

The endurance tests ran on an intermediate build with buffering, before the final plain-record optimization, held-input fix and final serialization changes. The shared host also ran builds, tests and profilers. These are stress observations, not production capacity estimates.

* Two independent scripted WebSocket seats in Team Death Match ran 600.4 seconds across 3 starts. They decoded 3592 and 3583 snapshots. Round IDs agreed at 20/20 checkpoints. This run tested transport and continuity without rendering.
* One Chromium client with AI, 60 ms nominal simulated RTT and jitter in Zombies ran 1201.0 seconds across 9 starts. Peak population was 441 actors. Across 39 intervals, median FPS was 6.89, median 1% low 0.96 and median p95 frame time 407.4 ms. This fell far short of the mobile target. The Node server and driver process recorded 692 GC events totaling 33.5 s with a 1397 ms maximum. These include scheduling contention.
* Sampled browser JS heap ranged from 33.5 to 88.0 MiB and ended at 60.3 MiB. Live heap varied with the crowd. These readings cannot rule out a leak. The maximum snapshot arrival gap seen by this browser was 13784 ms.
* Measured fallback time included 218.1 s for stale, 58.1 s for felled, 99.5 s for phase. The client deliberately stops prediction when acknowledgments become stale.
* Three local restarts with forced browser garbage collection after switching modes returned 10.8 MiB / 334 listeners, 11.0 MiB / 334 listeners, 11.0 MiB / 334 listeners.

## Regression status

* All 697 Node tests passed. The Vite production build passed with a chunk size warning.
* All 12 focused network Playwright cases passed. They cover two clients on eight game modes at 150 ms simulated RTT, touch controls, authority, legacy clients, rejoining, disabling prediction, diagnostic export, confirmed forces, teleports, form changes and lost or delayed snapshots.
* All six ability UI cases passed across the targeted runs, including a touch that consumes Sabotage without applying Gust, the normal utility cooldown, and the three translucent samples plus sharp sprite while Gust is active. The rerun included the corrected disabled border. Fused practice tests now use the discovery helper to reach the required forms.
* The initial broad Playwright run on an intermediate build was stopped after 20 of 380 completed. Fourteen passed. Three practice fixtures were fixed and rerun above. The other three failures in `test/browser/animation31.spec.js` also fail against a clean base client. Two expect historical sprite filenames for runs, flight and casting. The third expects the Earth run-to-idle image height ratio to exceed 0.82 and observed 0.714 on both revisions. Those assertions and the artwork are unchanged. The full browser suite is incomplete.
* The existing Sabotage interruption of a charge in progress remains immediate. An armed Sabotage consumes the next valid ability, uses that slot's normal cooldown, and clears. Abilities without a base cooldown retain zero recharge. Gust and allied Tailwind exposures read the existing boost window. No new protocol fields are required for these combat visuals.

## Limits and recommended next measurements

The production Render health route returned HTTP 200 and advertised protocol 4 with `json-delta-v1` and `movement-v1`. One request took 41.54 seconds to first byte. A WebSocket probe could not resolve the host in this environment. That HTTP timing does not measure match RTT, establish a cold start, or verify this candidate on Render. The branch has only been tested locally.

The local dense case alone takes more than 33 ms for simulation on this host, even before drawing. AI dominates the instrumented 160-enemy trace. A 30 FPS floor is unproven. Retest the final branch on a quiet separate server and phone before considering capacity changes. Track tick p95, snapshot gaps, GC pauses and frame p95 together. If one room cannot sustain 30 ticks, measure path queries and graph preparation on the hosting CPU before raising the rate or increasing room capacity. No content, fidelity, enemy-count or difficulty reductions are recommended. GPU timings and thermal behavior still need physical-device tools.

## Reproduction and rollout

Use a separate clean checkout of the base with dependencies installed. Run the following from the working branch. Set `CHROMIUM_PATH` if Chromium is installed elsewhere. Use two local Vite ports for an A/B test with the same branch server and different browser bundles.

```sh
npm test
npm run build
node scripts/network-benchmark/motion.js ../baseline
for rate in 10 15 20 30; do
  HZ=$rate BENCH_SECONDS=6 BENCH_TRANSPORT=delta BENCH_PREDICTION=1 BENCH_OUTPUT=/tmp/rate-$rate.json npm run bench:network
done
node scripts/network-benchmark/soak.js
# Start npm run dev in another terminal first.
LAG=60 SECONDS_PER_MODE=1200 node scripts/network-benchmark/parity.js zombies
LAG=90 SECONDS_PER_MODE=8 node scripts/network-benchmark/parity.js ffa tdm crowd
LAG=80 KBPS=512 SECONDS_PER_MODE=9 node scripts/network-benchmark/parity.js tdm
SAMPLE_MS=5500 RESTARTS=3 node scripts/performance-browser.mjs duel ffa tdm crowd dense
```

Keep 30 simulation ticks, 10 snapshots per second, negotiated delta snapshots, compression level 6 and prediction. No new infrastructure or database migration is required. After review, update Render first to enforce Sabotage cooldowns online, then build and publish Pages. Both versions speak protocol 4. Use `NETWORK_DIAGNOSTICS=1` only during supervised testing for aggregate tick telemetry. Leave it unset otherwise. The client overlay and export require `?netdebug=1`. Frame percentiles use the last 256 samples. Totals and maxima cover the session since reset.

### Physical-device checks still required

1. On the same phone and Wi-Fi, compare a local Practice duel with an online FFA with one AI. Use the same base form and cosmetics. Repeat in Safari, iPhone Chrome and Android Chrome. Record the model, OS, battery saver and time since launch.
2. On the review build append `?netdebug=1` to the game URL. In an online room tap **Export JSON**. Compare with `?netdebug=1&prediction=0` in a fresh room. Also play without diagnostics to check normal HUD space.
3. Test turns, releases, boost trails, Sabotage on a ready skill, portals, knockback, walls, respawn and transformations. Check both touch layouts and orientations. Watch the other phone for authoritative movement.
4. Play a full room for 10 minutes and Zombies for 20. Export at the start and every five minutes. Note onset of heat, dimming, low FPS, high frame p95, long snapshot gaps, empty buffers or large prediction corrections. Repeat on cellular. High RTT with steady frames and high frame time with steady delivery need different fixes.
5. Test leaving and rejoining, spectator entry, match completion and starting another round. Verify cosmetics, cooldowns, progression and rewards. Do not promote a build that produces phantom hits, freezes or sustained memory growth.
