# Environment rendering

[Compare all 12 arenas and the Flood variant](review/environment/README.md) · [Measurements](GRAPHICS-RESULTS.md)

## Playing

Open **Settings → Graphics** in the menu or a match. Changes take effect locally. Online settings do not pause a match. All four choices keep the same artist sprites, resolution policy, animation frames, gameplay cues and terrain.

| Preset | View-wide ceilings | Rendering |
| --- | --- | --- |
| Performance | 8 ambient motes, 2 accented fighters, 1 reflection | Static terrain and light, simple contact ellipses, faint local lighting, single reflection slice |
| Balanced | 28 motes, 8 accents, 4 reflections | Soft contact shadows, ripples, elemental particles, four water slices |
| Ultra | 64 motes, 14 accents, 8 reflections | More surface highlights, extra shafts or lantern halos, five motes per accented fighter, eight water slices |
| Auto (default) | Starts Balanced | Two consecutive two-second windows averaging over 25 ms per frame step down. Five under 18.5 ms step up. Pauses over 500 ms reset the sample. |

Above 48 fighters, shared ceilings fall to the Performance counts, even in Ultra. Zombies retain their own artwork, contact shadows and attack effects. The local fighter gets first priority for effects. Presets never alter the character roster, camera, AI, physics, snapshots or hit detection.

* **Screen shake** adds a small impact offset, disabled by default. Input uses the same camera transform.
* **Motion trails** controls directional afterimages and extra projectile streaks. Ability telegraphs remain visible.
* **Dynamic lighting** controls additional fighter lights and atmospheric highlights. Baked light remains.
* **Reflections** controls fighter reflections and reflected lantern streaks.
* **Environmental particles** controls drifting motes, wisps, impact flecks and decorative elemental particles.
* **Reduced flashing effects** uses a dark Flash overlay with the same obscuration timing, dims lightning and suppresses shake.
* **Reduced motion** suppresses shake, trails and moving decorative motes, and holds the new water motion still. System reduced motion also applies. Combat animation and existing attack cues continue.

Settings live in the existing browser-local `elemental-settings.graphics` preferences. No account, database, environment variable or protocol changes are required.

## Renderer notes

* The camera draws a cached static floor at its existing world scale with an overscan cache for pans. Static arena paint uses the same floor outlines as the game. Dungeon gate state, objectives, hazards and fighters remain separate. Repeated Dungeon and Zombies rounds share immutable room geometry. Leaving a battle releases active map and pose buffers. Small overscan buffers of at most 512K pixels are sampled at 1.5× to retain fine detail on fractional camera moves. Larger buffers keep the existing resolution and 3-megapixel cutoff.
* Run `node scripts/bake-materials.mjs` to rebuild `src/environment/materials.webp` with Chromium. The single seeded atlas supplies grass, water, wood, canopy and stone. Only used tiles are extracted. Missing textures fall back to vector terrain. Lighting profiles grade only the floor. Relief, transmission, gloss and shafts are 2D baked approximations.
* The renderer reuses 64 particle seeds, up to 40 falloff stamps and at most eight 112 × 120 pose buffers. The camera selects world-space cells. Character motes use the live visible pose, with no trails of stored world coordinates that could survive concealment. Water mirrors use the already dyed pose, clipped and sliced at the waterline. Polished stone and the Ice fighter’s short frost patch use a compressed pose. A reflected frame is invalidated on a new pose, flip, form or dye change, with a 200 ms limit for late cosmetic masks. Actors in transition are repainted. The reflective layer never samples the finished screen.
* Visibility gates include the in-world state, stage availability, natural invisibility, viewer line of sight, Vog and presentation fades. The renderer uses its own deterministic random stream. No graphics data is added to simulation entities or WebSocket payloads.
* `scripts/arena-gallery.mjs` records controlled canvas views with real artwork and fixed scene positions. The arena screenshots preserve the actual rectangular Crosswater banks. The concept's curved bank would imply a different walkable edge. No new collision objects, rendered enemies or pickups were added to imitate the references.

## Scope and remaining limits

* Static directional light and local glow approximate depth. They do not trace rays, simulate fluid flow, or cast moving shadows from every piece of scenery. Water uses the visible pose and a moving texture. The reflected version of an oversized wing or weapon may end at the reflection buffer edge. The original foreground sprite is unchanged.
* The 25 forms share small families of visual effects. Wind, glints, colored light, dust, wisps, embers, arcs, feathers and frost are tied to the fighter. Footprints and debris are short-lived gestures at the current position. No persistent terrain deformation or new damaging fields are created. No new physical landing state or general-purpose refraction pass was added.
* The same terrain atlas is used at all settings. Ultra raises the limits on animated detail and lighting. Auto starts from Balanced on every fresh load, and uses frame pacing in gameplay to adjust the preset. It does not infer device models or temperatures.
* The new switches control the added decorations, selected streaks, Flash presentation and lightning brightness. Reduced motion does not stop essential animation. Reduced flashing does not guarantee a flash-free game.

## Device checks before release

1. Use an iPhone in Safari, Chrome on iOS and an Android Chrome device. Open Settings, leave Auto selected and rotate with Auto-Rotation enabled. Reopen Settings from a battle. Confirm all switches and Resume are reachable after scrolling.
2. Play a garden duel and inspect the river edge, grass and character contact. In the tower, cast Flood. Walk to the edge and check the mirror, waterline, dye and nameplate. Toggle reflections, particles and light independently.
3. Have another player use concealment. Check for any remaining shadow, glow, reflection or wake at their location. Watch both clients while entering and leaving a portal and while respawning.
4. Compare Performance, Balanced and Ultra with the same equipped colors. Try repeated strikes, a charged skill and flight. Verify that aiming, joystick travel, target indicators and the HUD remain aligned.
5. In Zombies play through multiple full spawn waves for at least 20 minutes. Check temperature, battery and responsiveness. Repeat after two map switches. Capture client frame times with `?netdebug=1` on a multiplayer session and distinguish network jitter from rendering stalls.
