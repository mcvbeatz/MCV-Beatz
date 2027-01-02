# Browser performance evidence

Pairs compare `799d03a` with the graphics branch. The review build is `1401b98`. These are local Chromium measurements in a shared two-CPU Linux environment. The tests used live frame scheduling and real elapsed time. They do not measure physical device thermals, iOS GPU cost, public internet latency or production Render performance.

## All modes

The benchmark used an 844 × 390 touch viewport at DPR 3 with the usual 2× backing cap. Each mode ran in the live battle loop with a seeded scenario, the maximum configured seats where applicable and available cosmetic dyes. Each sample began after 550 ms of settling and ran for up to 2.4 seconds or match end. The game controls simulation timing. Raster scheduling, compilation, AI decisions and host contention vary between runs. Treat these as short regression probes, especially when there are very few frames.

Frame times come from animation-frame timestamp gaps. The 1% low proxy is 1000 / p99 gap. Draw is the mean time inside the renderer including any synchronous waits. Retained memory is Chromium JS heap after forced GC, excluding native graphics buffers and decoded image memory.

| Mode | Frames | FPS | 1% low proxy | p50 ms | p95 ms | p99 ms | Draw ms | Simulation ms | Retained MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dungeon | 136 → 144 | 55.9 → 59.6 | 20.0 → 59.5 | 16.7 → 16.7 | 16.8 → 16.7 | 50.0 → 16.8 | 2.55 → 1.98 | 1.01 → 0.67 | 11.4 → 11.8 |
| Boss | 123 → 139 | 50.5 → 57.1 | 20.0 → 29.9 | 16.7 → 16.7 | 33.4 → 16.8 | 50.1 → 33.4 | 3.29 → 2.57 | 1.01 → 0.46 | 11.4 → 11.8 |
| Zombies | 125 → 138 | 51.3 → 56.7 | 20.0 → 29.9 | 16.7 → 16.7 | 33.4 → 33.2 | 50.0 → 33.4 | 3.10 → 3.64 | 0.69 → 0.40 | 11.6 → 12.1 |
| Gridiron | 88 → 140 | 36.0 → 57.9 | 10.0 → 59.5 | 16.7 → 16.7 | 66.7 → 16.8 | 100.0 → 16.8 | 5.54 → 2.47 | 2.62 → 0.78 | 12.1 → 12.2 |
| Turnpike Racing | 86 → 124 | 35.2 → 51.2 | 6.0 → 29.9 | 16.7 → 16.7 | 66.6 → 33.4 | 166.7 → 33.4 | 15.86 → 11.14 | 1.99 → 0.80 | 12.0 → 12.5 |
| Capture the Flag | 129 → 144 | 53.0 → 59.2 | 15.0 → 59.5 | 16.7 → 16.7 | 33.4 → 16.7 | 66.6 → 16.8 | 3.10 → 2.33 | 2.20 → 1.29 | 12.2 → 13.1 |
| Solo Waves | 146 → 144 | 60.0 → 59.6 | 59.5 → 59.5 | 16.7 → 16.7 | 16.8 → 16.7 | 16.8 → 16.8 | 1.20 → 1.41 | 0.45 → 0.39 | 12.1 → 12.5 |
| Team Waves | 145 → 133 | 59.6 → 53.2 | 59.5 → 12.0 | 16.7 → 16.7 | 16.7 → 33.4 | 16.8 → 83.4 | 2.69 → 4.96 | 0.92 → 0.81 | 12.3 → 12.7 |
| Elemental Roulette | 127 → 121 | 52.1 → 49.7 | 20.0 → 15.0 | 16.7 → 16.7 | 33.4 → 33.4 | 50.0 → 66.7 | 5.12 → 5.64 | 1.15 → 1.09 | 12.3 → 12.8 |
| Free For All | 94 → 137 | 38.5 → 56.3 | 7.5 → 29.9 | 16.7 → 16.7 | 66.7 → 33.3 | 133.3 → 33.4 | 5.84 → 2.71 | 2.27 → 0.80 | 12.6 → 13.1 |
| War | 99 → 118 | 40.6 → 48.1 | 12.0 → 15.0 | 16.7 → 16.7 | 50.0 → 33.4 | 83.3 → 66.6 | 3.26 → 2.57 | 1.74 → 1.25 | 12.5 → 13.0 |
| Team Death Match | 139 → 141 | 57.1 → 57.9 | 29.9 → 29.9 | 16.7 → 16.7 | 33.2 → 16.8 | 33.4 → 33.4 | 2.64 → 2.54 | 1.22 → 0.79 | 12.6 → 13.1 |
| Fusion Rush | 82 → 90 | 33.5 → 36.8 | 3.3 → 3.5 | 16.7 → 16.7 | 50.0 → 50.0 | 299.9 → 283.2 | 2.44 → 6.19 | 2.30 → 1.35 | 13.0 → 13.1 |
| Survive the Night | 140 → 140 | 57.5 → 57.5 | 30.0 → 20.0 | 16.7 → 16.7 | 16.8 → 16.7 | 33.3 → 50.0 | 2.45 → 1.54 | 0.68 → 0.58 | 12.7 → 13.2 |
| Duel | 132 → 141 | 53.8 → 58.3 | 20.0 → 30.0 | 16.7 → 16.7 | 33.3 → 16.8 | 50.0 → 33.3 | 1.38 → 1.24 | 0.81 → 0.38 | 12.4 → 12.8 |
| Fused II Duel | 126 → 141 | 51.7 → 57.9 | 20.0 → 20.0 | 16.7 → 16.7 | 33.4 → 16.8 | 50.0 → 50.0 | 2.42 → 1.75 | 0.75 → 0.42 | 12.6 → 13.0 |
| Fused III Duel | 123 → 146 | 50.1 → 60.0 | 12.0 → 59.5 | 16.7 → 16.7 | 33.3 → 16.7 | 83.4 → 16.8 | 2.46 → 2.00 | 0.91 → 0.27 | 12.5 → 13.1 |
| Team Brawl | 87 → 139 | 35.6 → 57.1 | 10.0 → 59.5 | 16.7 → 16.7 | 66.7 → 16.8 | 100.0 → 16.8 | 3.93 → 2.49 | 1.78 → 0.62 | 12.8 → 13.2 |
| Zombies +160 | 75 → 84 | 30.2 → 34.3 | 12.0 → 10.0 | 33.3 → 33.2 | 50.1 → 50.0 | 83.3 → 100.0 | 5.98 → 5.12 | 8.85 → 5.66 | 14.0 → 14.0 |
| Zombies +160 panning | 71 → 69 | 28.6 → 28.1 | 8.6 → 7.5 | 33.3 → 33.3 | 66.6 → 83.3 | 116.7 → 133.3 | 4.38 → 5.09 | 5.88 → 5.94 | 13.4 → 14.4 |
| Zombies +160 packed | 11 → 2 | 13.3 → 30.0 | 6.7 → 30.0 | 66.6 → 33.3 | 150.0 → 33.3 | 150.0 → 33.3 | 12.31 → 11.75 | 26.50 → 0.00 | 13.7 → 13.8 |
| Setup idle | 146 → 145 | 60.0 → 59.6 | 59.5 → 59.5 | 16.7 → 16.7 | 16.7 → 16.7 | 16.8 → 16.8 | 0.00 → 0.00 | 0.00 → 0.00 | 12.4 → 12.9 |

Median across the 18 mode samples, with stress and idle rows excluded, was 51.5 → 57.3 FPS and 2.89 → 2.51 ms draw time. Navigation through character readiness and battle launch took 8.691 → 4.276 seconds in one local Vite load each. This includes module and asset loading. It does not isolate the texture download.

The first implementation used the same strip-based mirror for dry floors and water and scaled a separate shadow stamp for every zombie. It reached just 3.75 FPS in six packed frames. Dry polished floors now draw a single pose, zombie shadows use the original inexpensive ellipse approach and same-map Dungeon rounds reuse their floor. The packed test still finishes too quickly for a reliable sustained FPS estimate. Panning and crowded frames remain risks. No spawn cap, AI reduction, resolution reduction or simulation changes were applied.

## Loopback multiplayer

Two real-time 35-second sessions per revision, one per mode, used a real browser, AI and a local authoritative WebSocket server. Scripted movement, strikes, charges and releases ran with 25 ms injected lag, periodic stalls and jitter. The table uses the first full 30-second reporting interval per session so a short final interval cannot skew the results. Input latency measures input to the renderer, not physical touch to display. GC is the Node process observer, cumulative from harness startup, including between-mode work.

| Mode | FPS | Frame p95 ms | Draw ms | Input p50 ms | RTT mean ms | Server CPU ms/s | Server GC ms | KiB/player/min | Resyncs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Team Death Match | 40.2 → 43.7 | 44.9 → 39.4 | 18.4 → 18.0 | 18.9 → 17.6 | 123.4 → 103.1 | 200.5 → 140.7 | 242.3 → 105.0 | 413.4 → 396.0 | 0.0 → 0.0 |
| Zombies | 38.9 → 46.3 | 53.5 → 33.5 | 2.4 → 2.7 | 2.2 → 2.9 | 128.3 → 99.8 | 253.9 → 143.7 | 440.8 → 241.9 | 377.2 → 390.6 | 0.0 → 0.0 |

The two processes share the host CPUs. Browser rendering can compete with the server for CPU here. Test on separate devices before release. This branch changes no authoritative computations, wire format, rate, prediction or server code. Differences in server timing are observations of co-located processes, not proof of a server change.

## Matched scenes

Two checkouts rendered identical scenes, interleaving four 16-frame blocks per revision. The camera and simulation were held fixed. Sprite time advanced. A pixel readback after every draw forced the browser to finish raster work. The median of block means includes that cost and cannot be compared directly to live frame submission times.

| Arena | Actors | Forced draw ms |
| --- | ---: | ---: |
| garden | 2 | 2.67 → 3.38 |
| tower | 8 | 4.48 → 7.14 |
| flood | 2 | 15.73 → 15.77 |
| dense | 168 | 40.06 → 43.21 |

## Sustained Zombies

This separate two-minute local online run during development starts with 160 additional enemies, restarts completed matches and tracks real elapsed time. Each row covers one reporting interval. Peak actors are per interval, not a guaranteed simultaneous visible count.

| Elapsed s | Rounds | Peak actors | FPS | p95 ms | Browser JS heap MiB | Resyncs |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30.1 | 1 | 182 | 20.8 | 105.5 | 40.4 | 3 |
| 60.1 | 2 | 218 | 28.3 | 88.8 | 42.3 | 2 |
| 90.1 | 3 | 229 | 26.1 | 74.2 | 50.6 | 3 |
| 120.2 | 3 | 237 | 26.9 | 82.7 | 45.4 | 4 |

Across 9 returns to setup, retained JS heap in MiB was 11.2, 11.4, 11.5, 11.5, 11.5, 11.6, 11.6, 11.6, 11.7. Listener counts were 267, 267, 267, 267, 267, 267, 267, 267, 267. This does not rule out native memory growth or a longer-session leak.

## Repeated baseline and interpretation

The original baseline and the first implementation ran in an earlier session on this shared host. To check for scheduling differences, we repeated the baseline after the final client run. The columns below compare the repeat baseline with the final client using the same harness. Scripted matches can end at different times. In particular, the final packed test ended after only two measured frames, making its FPS unusable as a sustained estimate.

| Mode | Frames | FPS | Draw ms | p95 ms |
| --- | ---: | ---: | ---: | ---: |
| Dungeon | 121 → 144 | 49.7 → 59.6 | 1.70 → 1.98 | 16.8 → 16.7 |
| Boss | 127 → 139 | 52.1 → 57.1 | 1.89 → 2.57 | 16.8 → 16.8 |
| Zombies | 127 → 138 | 52.1 → 56.7 | 1.87 → 3.64 | 16.8 → 33.2 |
| Gridiron | 127 → 140 | 52.1 → 57.9 | 3.52 → 2.47 | 16.7 → 16.8 |
| Turnpike Racing | 120 → 124 | 49.2 → 51.2 | 7.10 → 11.14 | 33.4 → 33.4 |
| Capture the Flag | 141 → 144 | 57.9 → 59.2 | 1.82 → 2.33 | 16.7 → 16.7 |
| Solo Waves | 132 → 144 | 54.2 → 59.6 | 1.31 → 1.41 | 16.8 → 16.7 |
| Team Waves | 138 → 133 | 56.7 → 53.2 | 2.87 → 4.96 | 16.8 → 33.4 |
| Elemental Roulette | 135 → 121 | 55.8 → 49.7 | 3.24 → 5.64 | 16.8 → 33.4 |
| Free For All | 139 → 137 | 57.1 → 56.3 | 2.61 → 2.71 | 16.8 → 33.3 |
| War | 132 → 118 | 54.2 → 48.1 | 2.25 → 2.57 | 33.3 → 33.4 |
| Team Death Match | 141 → 141 | 57.9 → 57.9 | 1.90 → 2.54 | 16.7 → 16.8 |
| Fusion Rush | 119 → 90 | 48.8 → 36.8 | 1.59 → 6.19 | 50.0 → 50.0 |
| Survive the Night | 138 → 140 | 56.7 → 57.5 | 1.60 → 1.54 | 16.8 → 16.7 |
| Duel | 142 → 141 | 58.3 → 58.3 | 1.06 → 1.24 | 16.8 → 16.8 |
| Fused II Duel | 127 → 141 | 52.1 → 57.9 | 1.80 → 1.75 | 16.8 → 16.8 |
| Fused III Duel | 137 → 146 | 56.3 → 60.0 | 1.30 → 2.00 | 33.2 → 16.7 |
| Team Brawl | 141 → 139 | 57.9 → 57.1 | 1.71 → 2.49 | 16.7 → 16.8 |
| Zombies +160 | 42 → 84 | 16.7 → 34.3 | 9.28 → 5.12 | 249.9 → 50.0 |
| Zombies +160 panning | 44 → 69 | 16.8 → 28.1 | 8.38 → 5.09 | 100.0 → 83.3 |
| Zombies +160 packed | 4 → 2 | 3.8 → 30.0 | 61.65 → 11.75 | 466.5 → 33.3 |
| Setup idle | 139 → 145 | 57.1 → 59.6 | 0.00 → 0.00 | 16.8 → 16.7 |

The original client alone measured 51.5 and 55.0 median FPS in two runs. During development the revised client measured 43.5 FPS, then 57.3 FPS in the final run. The second baseline's median draw time was 1.84 ms, compared with 2.51 ms in the final run. Its load took 3.755 seconds. These runs cannot establish a throughput or load-time improvement.

The interleaved, fixed-camera test is a better estimate of the added drawing work. In that test the median rose 0.71 ms for Garden, 2.66 ms for Tower and 3.15 ms for the dense scene. Flood differed by 0.04 ms. Dry reflections and ground lighting are additional work in Tower. Flood was the most expensive change in the first pass, at 34.22 ms versus 16.83 ms for the original scene. That led to combining its water layers and reusing the pose buffers. No measurements separate the contribution of each change.

### Repeated multiplayer control

First 30 seconds of each repeated baseline → final run. Same network harness and settings as above.

| Mode | FPS | Frame p95 ms | Draw ms | Input p50 ms | RTT mean ms | CPU ms/s | Resyncs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Team Death Match | 39.9 → 43.7 | 46.1 → 39.4 | 17.0 → 18.0 | 17.4 → 17.6 | 101.4 → 103.1 | 162.5 → 140.7 | 0.0 → 0.0 |
| Zombies | 54.8 → 46.3 | 26.4 → 33.5 | 1.5 → 2.7 | 2.5 → 2.9 | 64.9 → 99.8 | 150.1 → 143.7 | 0.0 → 0.0 |

### Final client under sustained load

A second two-minute run on the review build used the same 160 extra Zombies and scripted inputs. Retained heap after forced collection is a different measurement from this live heap. The rounds and actor counts depend on actual deaths and spawns.

| Elapsed s | Rounds | Peak actors | FPS | p95 ms | Input p50 ms | JS heap MiB | Resyncs |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30.7 | 1 | 194 | 31.1 | 60.0 | 4.6 | 63.9 | 2 |
| 60.9 | 2 | 238 | 39.4 | 46.0 | 3.0 | 46.9 | 1 |
| 91.0 | 3 | 220 | 35.8 | 49.3 | 4.0 | 46.5 | 1 |
| 120.4 | 3 | 195 | 30.0 | 62.9 | 4.1 | 44.3 | 4 |

Dense multiplayer remains the main release risk. Snapshot resynchronizations occurred during stress testing. This test puts the browser and server on the same two CPUs and cannot attribute resynchronizations to the renderer. Measure again with a separate server and a real handset before rollout.

## Longer follow-up for the three largest short-run drops

The short samples with the largest FPS declines relative to the repeat control were rerun for up to 12 seconds each. Each checkout used a fresh browser for the sequence. Map and initial actors match. Results can diverge as simulation proceeds. Original → review build.

| Mode | Wall seconds | Frames | FPS | 1% low proxy | Draw ms | p95 frame ms | Simulated / real time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fusion Rush | 12.0 → 12.0 | 484 → 306 | 40.2 → 25.3 | 7.5 → 3.5 | 14.36 → 23.72 | 50.0 → 66.7 | 0.977 → 0.916 |
| War | 12.0 → 12.0 | 570 → 431 | 47.4 → 35.8 | 20.0 → 10.0 | 3.20 → 4.29 | 33.4 → 50.1 | 0.995 → 0.979 |
| Elemental Roulette | 12.0 → 12.0 | 605 → 571 | 50.2 → 47.4 | 20.0 → 10.0 | 4.37 → 4.30 | 33.4 → 33.4 | 1.000 → 0.989 |

### Reverse-order follow-up

We repeated the sequence with the review build first. A temporary browser probe measured elapsed time around the new environment methods. These measurements include waits for queued canvas commands and, for reflections, paint of the equipped pose. A single slow call cannot identify whether the GPU, cosmetic preparation, garbage collection or host scheduling caused the delay. FPS and draw pairs still read original → review build.

| Mode | FPS | Draw ms | Frame p95 ms | Reflection ms per frame | Longest reflection call ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fusion Rush | 43.9 → 39.7 | 12.57 → 15.15 | 33.4 → 50.0 | 1.00 | 185.0 |
| War | 54.3 → 41.7 | 2.71 → 4.06 | 33.3 → 50.0 | 0.15 | 13.4 |
| Elemental Roulette | 57.0 → 56.0 | 2.86 → 2.81 | 16.8 → 16.8 | 0.10 | 4.4 |

Fusion Rush ranged from 25.3 to 39.7 FPS with this renderer. Mean reflection time in the instrumented run was 1.00 ms per frame, with one 185 ms call. Treat busy scenes with multiple fusions as a performance risk. On a real device, compare the same encounter with reflections on and off and check for stalls when a new form appears. These tests do not demonstrate stable 60 FPS or cost parity.

## Validation notes

* All 712 Node tests and 16 targeted Chromium tests passed. Vite completed the production build with a warning about the 1,426 kB main JavaScript chunk. The only added in-game image is the 697 kB material atlas.

* The original phone tests expected Garden or Tower in Capture the Flag. That mode uses Evergreen in the baseline. The tests now exercise Garden and Tower via Duel and verify Evergreen separately. The floor-cache accuracy check also caught fractional-pan blur on a 420 × 236 surface. The renderer now oversamples small caches. The original error threshold is unchanged.
* In the separate 65-second, two-seat, script-controlled WebSocket test, both clients reported the same round at 30, 60 and 65 seconds. Final decoded frame counts were 480 and 479. The two-browser test also injected dropped, duplicate and delayed snapshots.
* The benchmark only observes browser JS heap and server GC, without mobile GPU or client GC traces. The packed match is a short stress probe. A release decision needs longer device sessions and physical input measurements.
* The comparison gallery uses a real renderer and controlled positions. The live performance runs are separate from the gallery capture.

## Reproduce

Start Vite in a clean baseline checkout on port 5188 and in this branch on 5173. Run these commands here, setting PORT=5188 for the original client. The server code is the same in both revisions.

```sh
SAMPLE_MS=2400 node scripts/performance-browser.mjs
SAMPLE_MS=12000 node scripts/performance-browser.mjs rush war roulette
SECONDS_PER_MODE=35 LAG=25 node scripts/network-benchmark/parity.js tdm zombies
node scripts/compare-scenes.mjs
SECONDS_PER_MODE=120 LAG=25 node scripts/network-benchmark/parity.js crowd
RESTARTS=9 SAMPLE_MS=1500 node scripts/performance-browser.mjs duel
node scripts/arena-gallery.mjs test-results/arenas
```
