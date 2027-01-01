# Fusion Throwdown · v0.68.0

## v0.68.0 Setup, online movement and shared lobbies

- Reference-based portrait/landscape Battle Setup, level-specific active skills, complete inherited passives, and mechanics-based comparison ratings. Lobby controls ignore Ability Layout.
- Confirmed knockback/dashes use shared predicted movement; bounded corrections and stale-frame holding reduce visible jumps while combat stays authoritative.
- Match-start AI decision tiers use verified eligible human K/D, with a balanced mixture for mixed lobbies and Easy fallback for newcomers/guests.
- Turnpike has continuous collision rails around its actual circuit, including flight and boosted movement.
- Active matches appear in the lobby browser with authoritative status/time. Spectators queue into AI seats; reconnect reservations preserve identities. Players can return from results early without rushing others or automatically starting a match.
- [Setup and rating rubric](backend/BATTLE-SETUP-DESIGN.md) · [Online architecture, measured performance, tests and deployment](backend/ONLINE-ENHANCEMENTS.md). Update Render and Pages; protocol remains 4, with optional `spectate-v1`. No Supabase migration or new environment variables.

## v0.66.2 Racing music

- MCV- Good Golly replaces Obey in the Turnpike Racing playlist. It alternates with Kuuler and continues through results, retaining existing volume and playback behavior. No server or database changes are required.

## v0.66.0 Account access, controls and battle setup

- My Account requires sign-in before showing Overview, Stats, Elemental Mastery, Achievements or Cosmetics. Manage Account adds email/password updates alongside sign-out and account deletion.
- Quick Match searches open multiplayer lobbies across all modes before creating a new one. Guests can still play online.
- A larger Settings button opens the same controls as the main menu without leaving the lobby or match. Solo play pauses; online play continues with local input released.
- Auto-Rotation follows the device. Ability Charging offers Hold & Release or Tap to Charge; Ability Layout offers Standard or Strike Cluster, with saved preferences.
- Battle setup now has an elemental carousel, large existing character artwork, individual ability cards, passive traits and play-style comparison bars. Combat mechanics and values are unchanged.
- [Implementation, verification and deployment notes](backend/INTERFACE-UPDATE.md). This release is prepared on a working branch, not published. Deploy Render before the client for global Quick Match; no Supabase migration or new environment variables are needed.

## v0.65.0 Music, menu sounds and sports countdowns

- Gridiron uses Gridiron2; War uses Don't Let Up2, retaining no smoke on Ember Caldera. Win/loss recordings are replaced by A Win is a Win2 and Downcast2, preserving existing volume settings.
- Turnpike cycles Kuuler and Obey. Dungeon loops Taking it Back. Both continue through all results screens without switching to outcome music.
- Ice Spike2 replaces the per-icicle effect. Cancel plays for Back, Leave and close controls and respects the SFX setting.
- Flash covers the battlefield beneath the HUD and touch controls in both orientations.
- Online Gridiron and Turnpike show a synchronized three-second field countdown after the five-second lobby countdown. Movement, combat and the clock wait until Go; Gridiron's opening whistle sounds then. Existing touchdown celebrations are unchanged.
- Deploy both the Pages build and latest Render source for all changes. Protocol remains **4**, including optional delta snapshots and movement prediction; no new environment variables or Supabase migrations are required.

## v0.64.0 Local movement prediction and reconciliation

- Ordinary multiplayer movement uses a separate predicted presentation with shared movement physics, sequenced intentions and server-step acknowledgments. Combat, hits, health, objectives and ability validation remain authoritative.
- Small corrections settle smoothly; unsafe abilities, teleports, knockback, respawns and stale updates fall back to server state. Remote players retain interpolation. Input history/replay is bounded.
- Optional `movement-v1` negotiation preserves protocol **4**, delta snapshots, compression, shared serialization and old-client/server fallback.
- Added developer-only `?netdebug=1` diagnostics and `?prediction=0` comparison URLs, controlled latency benchmarks and multi-client/mobile regression tests.
- [Measured results, architecture, complete file inventory, limitations, iPhone verification and deployment/rollback instructions](backend/MOVEMENT-PREDICTION.md). No required environment variables or Supabase changes. Deployment approved by the owner on 2026-11-24.

## v0.63.0 Lossless multiplayer delta transport

- Negotiated delta snapshots retain protocol-4 compatibility, all authoritative gameplay state, 30 Hz combat and 10 Hz snapshots. Stable graph references avoid resending unchanged state; each optimized room serializes once per update.
- Full snapshots recover joins, reconnects, missing updates and slow sockets. Existing movement interpolation, account/progression behavior, matchmaking and combat are unchanged.
- Optional aggregate Render Free diagnostics measure actual WebSocket socket bytes, serialized bytes, tick/serialization timings, process CPU and event-loop delay. Browser counters measure rendering FPS, receive times and ping RTT without recording identities or inputs.
- Added multi-client, mixed-version, recovery and all-mode graph tests, plus repeatable server/browser benchmarks. See [measurements and deployment guidance](backend/NETWORK-PERFORMANCE.md).
- Deploy the server and Pages client; no database migration is required. Protocol remains **4**, with optional `json-delta-v1` capability. Cached protocol-4 clients remain supported.

## v0.62.0 Guest multiplayer, teams and player names

- Guests can create and join the same shared online lobbies as signed-in players. The server assigns each guest a unique identity/name; guest sessions cannot impersonate account IDs and invalid account tokens are rejected.
- The mode-entry screen now has Create Lobby and Join Lobby, with a centered Sign in button underneath for guests. Removed the AI-only option and explanatory menu copy; there is no silent offline-room fallback.
- Usernames appear above character health bars during lobby and match play, respecting invisibility and ally-health visibility. Ready! sits above the name.
- Team Death Match, War, Capture the Flag, Fusion Rush and Gridiron offer Jade/Ember team buttons on the lobby floor. Full teams lock; switching replaces an AI seat. The server preserves team choices through start and rematches, including Gridiron’s differently ordered roster.
- Only signed-in sessions save new statistics, mastery, achievements and rewards. Guests still see the current match scoreboard and can review it while in the lobby; existing legacy saves and settings are preserved.
- Deploy the matching Render server update (`protocolVersion: 4`). No new database migration is required. See [multiplayer setup](backend/MULTIPLAYER.md).

## v0.61.0 Choose your lobby and revisit results

- Multiplayer mode selection opens a live lobby browser showing captain usernames and human/total seats. Create your own room or join a chosen room. Guests are clearly offered private AI-only play or sign-in; two online players need different signed-in accounts.
- Quick Match automatically joins an available room or creates one when none has space. The field appears only after the Colosseum lobby snapshot arrives, keeping the selected battle map out of the joining flow.
- Captains reducing capacity below the current human count must select exactly who to remove and confirm, or choose a larger capacity. Validation is atomic on the server; kicked players return to the lobby browser.
- The top-left Last Results button reopens the latest completed scoreboard, mastery and honors from the lobby without repeating rewards or account writes. The next captain-started countdown closes review.
- Deploy the latest server commit on Render: `/health` must show `protocolVersion: 3`. No database changes are required. See [multiplayer setup](backend/MULTIPLAYER.md).

## v0.60.0 Lobby controls and captain-led rematches

- Configured the online endpoint as `wss://mcv-beatz.onrender.com`. The Render service must deploy this release; `/health` reports lobby protocol 2 and older servers produce a clear update message.
- Four buttons beside the movement stick replace the always-open settings panel: START, Players, Elemental, Cosmetics. Captain START begins a shared, full-screen five-second countdown; other players signal Ready! above their character. Settings open only when requested.
- Rooms default to their maximum supported capacity. Non-captains can inspect the player limit but cannot change it. Required mode forms override defaults in both the lobby and match, with selection disabled. War previews assigned armies and reserves army changes for the captain.
- Results pages remain manual throughout the 30-second window. Players return to the same lobby afterward and wait for captain START. Touch gestures over the scoreboard scroll the full report vertically while retaining horizontal column scrolling, including rotated phones.
- Multiplayer order: Team Death Match, War, Capture the Flag, Free For All, Survive the Night, Gridiron, Turnpike Racing, Zombies, Fusion Rush, Elemental Roulette, Team Waves, Boss.
- [Hosting and verification](backend/MULTIPLAYER.md). Guests continue to use clearly labelled AI-only rooms; combat rules and progression rewards are unchanged.

## v0.59.0 Shared lobbies and smoother rematches

- Play is now divided into Multiplayer (team modes plus Night, Racing, Free For All and Roulette) and Solo (Dungeon and Solo Waves). Multiplayer opens a movement-only Colosseum lobby with AI seats, default/selected origin and selectable cosmetics. Click your name in My Account to save your default origin.
- Added an authenticated Node/WebSocket room server that runs the existing combat engine. Humans replace AI seats; the first arrival captains supported player-count settings and the five-second countdown. Captaincy transfers in arrival order. Shared results run for 30 seconds before a synchronized rematch with the same roster.
- **Online hosting must be configured separately:** GitHub Pages cannot run the server. Without it, or for guests, lobbies are explicitly AI-only. Follow the [step-by-step hosting guide](backend/MULTIPLAYER.md); no additional lobby SQL is needed.
- Scoreboard player rows match their team header, with a gap between teams and a separate user highlight. Gridiron always uses Jade and Ember; only scorers celebrate, and bots move/idle independently during the three-second touchdown break.
- Battles with more than four fighters no longer select the Sunken Colosseum. Lobbies intentionally retain it at all supported sizes.
- Preloads/decodes menu audio before selection and resumes interrupted browser audio on return or interaction. Global pointer release, capture loss and page restoration reset the joystick; online stale input also clears automatically.

## v0.58.0 Gridiron celebrations and account updates

- Team session scoreboards now group players by team; solo modes and Zombies retain their single list. Gridiron includes touchdown assists.
- Completed passes in an unbroken scoring possession award each eligible passer one assist when a teammate scores. Fumbles, interceptions and missed catches clear the pending credit. A passer who scores the touchdown does not assist themselves.
- Gridiron cheers after every three distinct forward yard lines crossed during a carry, with a separate touchdown cheer. Touchdowns pause the clock/combat for three seconds: living players can run or automatically pose while idle. Then the conceding team's highest-kill player receives possession and the whistle starts the next round. Sudden-death winners celebrate before final results.
- Solo/Team Waves retain mastery and per-mode records but no longer contribute any Overall Performance totals. Dungeon/Zombies still exclude only eliminations. Historical local totals rebuild automatically.
- Reordered mode lists, removed mode-card subtitles, highlighted Sign in / Register, and added confirmed account deletion under Manage Account.
- Fixed the original SQL username-pattern syntax error. The combined [v0.58 database update](backend/update-v058.sql) creates/repairs the public leaderboard, installs private progression and self-deletion, and corrects historical public totals once. **It must be run by the project owner in Supabase SQL Editor; deploying the client cannot apply SQL.** [Setup and verification](backend/README.md).

## v0.57.0 Mode scoreboards and focused results

- Completed Play matches now show three pages: each mode's requested all-player scoreboard, animated mastery bars with elemental portraits, and personal bests/achievements under a gold trophy. Next plays Selection; existing victory/defeat celebrations and music remain intact. Practice returns to setup without results.
- Tracks every participant's actual eliminations, deaths, damage, healing, laps and relevant objectives. Survive the Night includes successful conversions and cumulative time as Light; Dungeon separates monsters and bosses with encounter totals.
- Detailed private performance is available under Leaderboard → My Stats. My Account has full-width vertical buttons, with Stats immediately after Overview.
- Dungeon and Zombies eliminations remain in their mode statistics but no longer increase Overall Performance kills/KD. Existing local journals rebuild automatically; existing hosted accounts need the idempotent [session statistics migration](backend/session-stats.sql) to correct historical public totals.
- Combat balance, AI, controls, sprites and progression reward rules are unchanged. See [statistics and database details](backend/PROGRESSION.md).

## v0.56.0 Player progression and rewards

- Independent Level 1–20 mastery for all 25 origins/fusions, capped match XP, actual combat/objective statistics and dated per-mode personal bests.
- My Account now supports guests and includes Overview, Elemental Mastery, Records, Achievements and Cosmetics. Eighteen achievements and four mastery milestones per form unlock usable badges, frames, halos, titles and animated decorations.
- Post-match reports retain the existing celebration/music and add performance, XP breakdowns, level increases, unlocks and personal-best highlights, with Fight Again, Change Mode and View Records.
- Versioned local saves keep guests and accounts separate, deduplicate stable match IDs, preserve unlocks, and handle corrupt/offline saves. Optional private Supabase journal sync uses a non-destructive migration; existing public leaderboard totals remain intact. [Progression/database details](backend/PROGRESSION.md).
- Gridiron starts each round with a synthesized referee whistle through the existing SFX volume control. No combat balance, AI, map or sprite changes.

## v0.55.3 Sound for every icicle

- Every fired Icicle Burst projectile now starts Ice Spike, including concurrent Ice and Abyssal casters. Removed the icicle audio retrigger delay and the two-clip rejection rule. A separate 32-voice pool retires old tails when full while admitting every new shot; the normal eight combat-effect slots remain available.
- Replaced Solace2 with the latest uploaded MP3, retaining its seamless loop and normal playback speed.
- Reduced Selection sound gain by exactly 20%, preserving the existing SFX slider, mute and rapid-click limits.
- Browser checks count successful audio starts against actual projectile counts during sustained and simultaneous firing, including a full normal effect mixer.

## v0.55.2 Uploaded menu and ice audio

- Solace2 replaces the menu soundtrack at its original speed, using the existing seamless audio-buffer loop and independent music volume control.
- Selection replaces the synthesized menu click. The exact uploaded recording is preloaded, plays at its original pitch without extra reverb, respects SFX volume/mute and retains a four-voice limit during rapid selection.
- Ice Spike accompanies Icicle Burst volleys for both Ice and Abyssal. Its recording uses the spatial combat mixer, a 0.6-second audio retrigger limit and at most two overlapping clips; projectile cadence and damage are unchanged. Blocked or released abilities stay silent, and pause/results stop battle sounds.
- Menu cross-dissolves now last 400ms (previously 240ms); the older-browser fade lasts 350ms. Reduced-motion settings still disable animation.

## v0.55.1 Sharper menus, dissolves and string clicks

- Added a restored, sharper 1672×941 menu background in WebP (the previous concept was 1280×720). Both the scene and framed logo use the HD art; the original reference is retained.
- Menu navigation cross-dissolves over 240ms, including battle setup. Rapid navigation supersedes stale destinations; entering battle cancels any pending dissolve. Older browsers fade in the destination, and reduced-motion preferences bypass animation.
- Menu controls play a brief high-register plucked string with stereo reverb, slight pitch variation and at most four simultaneous voices. The existing SFX slider controls volume and mute independently of music; menu music continues through navigation.
- Main-menu buttons now contain only their icons, larger gold labels and chevrons. Button names and destinations remain unchanged.

## v0.55.0 Fusion Throwdown menu makeover

- Renamed the game to Fusion Throwdown in the menu branding, browser title and installable app name. Existing save keys, account data, game modes and navigation destinations are unchanged.
- Uses the supplied concept artwork directly: its logo is framed above live, gold-edged icon buttons, and its elemental champions fill the landscape showcase. Portrait puts the champions above a full-width menu; compact and rotated phones retain reachable controls.
- Carried the deep teal, warm gold, illustrated icons and stone-temple backdrop into battle categories, mode lists, tutorials, settings, accounts, leaderboards and setup. Gameplay rendering and character sprites remain unchanged.
- Original concept artwork is retained at `public/menu/fusion-throwdown-concept.jpg`; CSS/SVG frame it without embedding the concept's fictional menu labels into navigation.

## v0.54.1 Map-wide electric blasts

- Zombies gate blasts now defeat all Fire enemies across the map, including other rooms, corridors and portal travelers. Ice teammates remain safe.
- Each blast pauses every Fire spawn for seven seconds, without banking missed batches. Overlapping blasts extend the global pause.
- Used switches glow orange, vent heat and display a 60-second cooldown measured from the blast. Other room switches remain usable. The initial 60-second room spawn lock is unchanged.

## v0.54.0 Reusable Zombies room gates

- Each Zombies room now has an electric lever. Approach and tap it (or press E) to prevent Fire spawns in that room for 60 seconds. The timed blast defeats all Fire inside that room, then keeps its spawns disabled for a seven-second escape window. The lever becomes reusable immediately afterward. Existing enemies can still enter; allies and corridors are unaffected.
- Room timers, electric boundary indicators and a visible blast show the gate cycle. Spawn selection respects locks at both the boss-room and whole-map spawn stages, without banking blocked waves.
- Removed Domination from game setup, Quick Match, tutorials and combat rules. Old mode requests fall back to Duel.
- CTF fighters can cross through each other freely. Only sustained overlaps trigger a brief, wall-aware separation; bots do not treat players as movement barriers. Tests check that crowded, mobile bots separate within one second while preserving human control and maze routes.

## v0.53.1 Capture the Flag crowd spacing

- CTF bots now apply spacing after choosing their maze route, yield behind a teammate in narrow corridors, and stop at striking distance rather than moving onto their target’s center.
- A bounded correction after movement separates residual overlaps for both teams while respecting tree walls, the human player’s position, and immobilized or off-field fighters. Fire can still reach contact-damage range.
- Tests cover coincident groups at both flag bases and in corridors, continued travel and combat, wall separation, control restrictions, and live browser controls.

## v0.53.0 Capture the Flag defenses and tactics

- Carrier detonation now happens only after damage passes Shadow Step and Rock Shield. Fully absorbed hits and successful dodges retain the flag. Shield overflow causes an immediate drop; an exact shield break exposes the carrier to the next hit. Shadow Step retains its normal one-hit dodge and Light counter.
- Both AI teams assign a runner, home defender and supporting attackers. Attackers pressure vulnerable flag defenders, switch to stealing when the flag is exposed, and screen nearby threats for allied carriers. Stolen home flags still take recovery priority. AI melee checks the actual friendly strike arc rather than refusing to fight because an unrelated ally is closer.
- Maze routes are committed between decisions, vary with weighted corridor choices, avoid recent approaches and teammates’ routes, and steer runners away from visible threats. They use the shared walkable graph and replan after displacement or a stall. Route history survives respawns.

## v0.52.2 Restore original Light and Dark

- Restored Light and Dark’s appearances and animation selection from before the v0.51.0 redesigns, including portraits, running, attacks, casting, recoil and victory. Their guide images again show the original designs.
- The newer redesign and stride assets remain saved in the repository, but are no longer loaded by the game.
- Gameplay changes remain intact, including Gridiron’s Invincible comeback evolution and forward passing.

## v0.52.1 Alternating Light and Dark strides

- Replaced Light’s sideways run and all three Dark running directions with corrected left-contact, left-support/right-pass, right-contact, right-support/left-pass poses. The opposing contacts use opposite legs, with four equal distance-driven intervals and fixed body roots. Leftward travel mirrors the rightward cycle.
- Dark’s sideways sprint holds both arms and blades behind its body, with the blades angled down and back. Its front/back support foot now visibly alternates rather than repeating one leg.
- Added rendered-foot regression coverage for Dark’s front/back cycles alongside the existing cadence, alignment and character-action checks.

## v0.52.0 Dark redesign

- Dark follows the supplied purple-and-gold masked ninja concept, retaining its bandana, violet hair and eyes, gold-trimmed clothing and twin daggers across 30 directional poses.
- Four evenly timed running keys per direction use the same distance-driven cadence as Ice and Light. Fixed body axes, floor baselines and one shared scale keep movement steady; left mirrors right. Running, strikes and hand-out casting lean into the action.
- Portraits, idle, recoil, death and two victory poses use the same new identity. Dark’s abilities are unchanged.

## v0.51.1 Light animation continuity

- Light now uses a dedicated twelve-frame running atlas: four sequential grounded stride keys in front, side and back, with left mirrored. It shares Ice's four-key, evenly timed distance-based cycle for running and guarded sidesteps. The hood, torso, spear grip and cloak remain steady while the legs alternate.
- Fixed per-direction body axes and floor baselines replace changing foot-based anchors throughout Light's core and movement atlases. One scale per running direction matches the standing design; no frame is stretched or resized during the cycle.
- Light's hood, cloak and tunic fabric is slightly brighter ivory-white across idle, movement, casting, attack, hurt, death and victory sprites, retaining its gold details and brown accessories.

## v0.51.0 Light redesign and Invincible comeback

- When a Gridiron team first trails by three or more points, its teammate with the fewest kills evolves into Invincible for the rest of the match. Ties choose randomly; the evolution persists through deaths and touchdown resets. Either team can earn it once. The selected player can be the existing Gravity owner, which upgrades that fighter without granting another Gravity evolution. Invincible AI uses Explosion when no teammate is in its blast radius.
- Light now follows the hooded white-and-gold spear-warrior concept, with chestnut hair, amber eyes, ivory armor, gold lining and sun motifs. One 36-frame atlas supplies front/right/back idle, six running steps, throwing/casting, spear strikes, hurt and victory poses; left-facing states mirror right. All frames share one scale and anatomically aligned foot anchors, preserving the same outfit and proportions during energetic forward-leaning actions. Portraits and death silhouettes use the same new identity.

## v0.50.0 Forward passing

- Gridiron allows forward, sideways and backward throws through teammate taps or Pass / P. The button selects the furthest eligible teammate in any direction. Shield, possession and match-state restrictions, interceptions and loose balls remain.
- Both teams' AI takes clear forward gains and passes to open receivers when surrounded. One supporting teammate runs an open forward route, while defenders divide pressure on the carrier and receiver coverage. During flight, the closest AI defender moves toward an interception point and others cover the receiver. Intended AI receivers hold their catch position.
- The Zombies Drain notice removal from v0.49.2 remains published.

## v0.49.2 Zombies ability space

Removed the Drain and collected-ability notice from the Zombies battle controls so Icicle Burst and the three acquired ability buttons can fill the available space.

## v0.49.1 AI escape passes and health-drop limits

- Gridiron AI carriers with at least two opponents within 130 units attempt a legal lateral to a teammate with no opponent within 170 units, requiring a clear passing lane. AI receivers stay at the receiving spot during the pass. Marked, shielded, trapped, unavailable and forward receivers are excluded.
- Zombies health drops are capped at 20 simultaneously and expire after 15 seconds of match time. Expired drops cannot heal and no longer occupy a drop slot. The normal random drop chance and healing strength remain.

## v0.49.0 Zombies pacing and Gridiron laterals

- Zombies spawns in batches every five seconds: one Fire initially, plus one per defeat, capped at 100 per batch. At 50 per batch, spawn locations expand to exposed, walkable room and corridor edges throughout the dungeon. Fire requires five hits and cannot use Fireball or Magma. Drain retains its one-second hit cadence.
- Ice allies and Fire enemies steer apart and resolve overlaps using a nearby-body grid, while respecting walls and the player's position. Spawn batches prefer free perimeter slots.
- Collected abilities stay on Ice, with three buttons beside Icicle Burst, independent cooldowns and L/U/I shortcuts. The element selector contains only Ice. Passive pickups show their status.
- Gridiron carriers can tap a sideways/backward teammate or use Pass / P to throw to the furthest eligible teammate. The ball travels in an arc; any unshielded fighter can intercept, and a missed catch leaves it loose. Forward passes and dead, off-field or shielded recipients are excluded. Opening possession, scoring handoffs and comeback evolutions are unchanged.

## v0.48.0 Zombies and objective-mode updates

- Capture the Flag ends at three captures or awards the lead at three minutes. A timed tie continues in sudden death until the next capture. The HUD shows the countdown and sudden-death state; existing eight-player, carrier explosion and respawn rules remain.
- Gridiron starts with eight Earth elementals. When a team first trails, one teammate with the most deaths becomes Gravity; ties choose randomly. Each team can receive this comeback evolution once per match. The chosen fighter stays Gravity through ties, leads, deaths and touchdown resets. After each touchdown, the team that conceded starts with possession, carried by its player with the most kills; ties choose randomly. The opening ball still starts at midfield.
- Zombies joins Team Battles: 2–8 Ice survivors on the fully open dungeon map. The run ends only when all allies are felled, with elapsed survival time recorded. Friendly fire, fusion, dungeon bosses and automatic respawns are disabled. Fallen users can pan the map and await Revival.
- Fire enemies spawn along the boss-room perimeter at one per second initially. Each defeat adds one spawn per second, with fractional timing preserved and no spawn-rate cap. Fire takes two damaging hits; continuous contact Drain has a one-second hit cadence. Full-health Fire uses normal movement speed despite its two-hit health scale. Fire enemies pursue the team, strike and cast Fireballs; 30% of defeats leave a fully charged healing drop.
- Seventeen unique runes occupy the four other rooms, excluding the start and boss rooms. Each survivor can hold three extras: Vog, Quicksand, Teleport, Lightning strikes, Flood, Portals, Explosion, Revival, Rebirth, Telekinesis, Rock shield, Speed burst, Invisibility, Healing, Chasm, Stone prison and Life spring. Top tabs select the native Ice ability or a collected ability. Pickups are permanent for the run, including through Revival; cooldowns are tracked per pickup. Rebirth is once per run, Invisibility is passive concealment without Divine immunity, and Life spring retains its once-per-run rule.
- Ice allies follow the team, collect nearby runes, use their abilities and continue fighting after the user falls. Large-horde updates avoid enemy-versus-enemy scans, share valid navigation waypoints, batch distant movement while retaining elapsed travel time, and cull off-camera sprites. Cached fusion recipes remove repeated allocation from passive checks while preserving caller-owned recipe arrays.

## v0.47.2 Racing Tailwind

Air racers controlled by AI now activate Tailwind as soon as racing begins and whenever its seven-second cooldown finishes, including when no opponent is nearby. Repeated racing Tailwinds are exempt from the three-action combat limit. The existing two-second speed boost and cooldown stay unchanged; countdown, prison escape, death and form requirements still apply. Blaze keeps using Speed burst.

## v0.47.1 Evergreen passages and Gridiron teamwork

- Opened the marked upper-left, top and right-hand tree-wall passages in the Evergreen Labyrinth. Maze drawing, collision and navigation use the same openings. The surrounding maze and Survive the Night layout stay intact.
- Gridiron bots use separate approach and escort positions, steer away from overlapping bodies, and prioritize an opposing ball carrier. Teammates engage nearby threats while supporting their carrier; one teammate pursues a loose ball while the others spread out.
- Gridiron melee safety checks the actual swing area, so a closer ally behind the attacker no longer prevents attacking. Allies inside the swing remain protected by AI restraint; friendly fire remains enabled. Bots reposition after repeated actions and resume attacking instead of becoming stuck at the three-action limit.

## v0.47.0 Gridiron, Turnpike Racing and Evergreen Capture the Flag

- Invincible gains an instant Explosion: the fusion knockback effect and 5 base damage in Gravity’s 150-unit radius. It can hit allies; walls and normal defenses still apply.
- Capture the Flag now always has eight fighters and uses the Evergreen Labyrinth, a dedicated pine-tree maze with a different connected layout from Survive the Night. Any attack on a carrier detonates them, drops the flag and starts their ten-second respawn, including attacks blocked by a shield. First to three captures, own-flag-at-home scoring and no fusion remain.
- Gridiron joins Team Battles: three minutes, four versus four, three Earth fighters and one randomly assigned Gravity per side, friendly fire on. The Emerald Stadium has turf, end zones, stands and full yard lines, without hash marks or goal posts. Touch the midfield ball with your shield down to collect it. Hits cause fumbles; a carrier’s intact Rock shield must break first. Respawns take five seconds at original positions. A ball reaching an end zone scores for the opposite team; touchdown resets return everyone and the ball to the start. Tied regulation continues until the next touchdown.
- Turnpike Racing joins Solo Battles: eight Air racers, three laps or three minutes, on a cloud-backed sky circuit with a long straight, two hairpins and connecting curves. Off-course flight, including Blaze bursts, slows greatly. Ordered directional checkpoints prevent shortcuts from counting as laps. Death becomes a slower, controllable guardian angel for five seconds, followed by revival at the current position.
- Racing Fire tokens appear ahead of last place and grant seven seconds of Blaze; healing drops appear ahead of the lowest-health living racer. Random ability drops replace Sonic boom: Gravity x2, Stone prison, Flash, Tornado, Telekinesis, Randomizer, Teleport, Lightning strikes, Fire ball, Laser beam, Water Burst, Portals and Explosion. Carry only one until used. Teleport requires a destination; Portals starts a pair of placements. Failed casts keep the pickup.
- Randomizer is a rainbow holographic question-mark floor: each entry demotes a fused form or changes a level-I form into another random origin. The race’s single-use ability rules continue across transformations. AI follows the circuit, uses pickups and breaks out of prisons; Gridiron AI pursues possession, protects carriers and advances toward the opposing end zone.
- Added guide images, mode instructions, fixed-eight setup controls, touchdown/sudden-death and lap/place HUDs, plus the two new mode IDs to the optional Supabase schema whitelist.

## v0.46.1 Safe maze recovery

Rebirth now uses the Umbral Labyrinth’s floor geometry instead of clamping to the original arena’s rectangle. Safe positions stay unchanged. Rebirth, Spirit Revival and Dark/Smoke respawns validate body clearance, relocating unsafe wall or boundary positions to nearby walkable floor. Recovery checks cover every maze wall and real move-stick input after all three recovery paths.

## v0.46.0 Survive the Night perks

- Survive the Night now always starts eight fighters. Setup offers only eight for this mode, and the combat constructor enforces the same rule. Its two-minute clock and five-second initial infection are unchanged.
- At three surviving Light-team fighters, those survivors gain the existing one-use Rebirth passive: a conversion or lethal hit is prevented once, restoring half health with the Rebirth animation. It is tracked per fighter for the match and cannot be refreshed by conversion, rescue or respawning.
- The last surviving Light evolves into Spirit, retaining its current hit-count health and Rebirth. Spirit’s Revival restores the earliest-converted eligible Dark to Light, whether alive or awaiting respawn. Ties follow conversion order; Smoke is never eligible. Rescued Light returns at full two-hit health. Spirit remains on the survivor team and can win at timeout.
- Three credited conversions evolve Dark into Smoke with its normal forms and skills. Smoke remains on the hunter team, uses the survivor-count health cap, and keeps its evolution and conversion total through ten-second respawns. Its lethal abilities convert survivors, respecting Rebirth first.
- All portals are disabled in this mode, including fixed maze shortcuts and Spirit’s Portals. The maze remains connected through corridors. AI uses Spirit rescue and Smoke abilities; crowd avoidance works across evolved forms. Battle controls show perk availability, Smoke progress and the rescue target rule.

## v0.45.0 Portal controls and Survive the Night spacing

- Spirit and Divine can tap Portals after opening a pair to close the oldest portal, then tap again to close the remaining one. The button indicates when it will close a portal; a subsequent tap starts placement again. Direct portal taps and existing traveller/closure rules still apply.
- Crowded Light AI reserves a different escape corridor when it can do so safely, checks every planned corridor for hunter interception, and abandons an escape route if it becomes unsafe. One fighter keeps its course while followers yield.
- Touching Dark AI reserves another connected pursuit route toward its Light target. Groups account for corridors already reserved by other nearby hunters. When there is no alternate route, fighters choose separate walkable lanes without crossing maze walls or sending Light toward nearby hunters.

## v0.44.0 Abyssal scale, victory poses and stronger abilities

- Abyssal now uses Terraformer’s 1.4× body scale consistently across its animation states.
- Ice and Abyssal have dedicated victory sprites: an opening celebration, a full triumph and a settling pose. They animate during the existing four-second win celebration, preserving the new outfits and body proportions.
- Void Mantle reaches 60 units instead of 30 and deals 10 base HP/s instead of 5. Its larger visual includes faster opposing water currents, brighter cyan-violet edges, twelve orbiting stones and a range ring. Shield HP and recharge are unchanged; Drain and venom still require contact within 30 units.
- Icicle Burst fires ten icicles per second instead of five, and projectiles travel at 860 units/s instead of 430. Total base damage doubles from 3 to 6 HP/s. Its original projectile reach is preserved, and tapping cannot bypass the firing cadence.

## v0.43.0 Ice and Abyssal visual redesign

Ice now follows the blue-haired hooded rogue concept, with a navy-and-gold outfit and twin crystalline daggers. Abyssal follows the dark armored monster concept, with a horned full-face helm, massive spiked shoulders, claws and cyan fissures. Both have complete, consistent directional idle, running, casting, attack and hurt sprites. Running uses a pronounced forward lean, driving knees and trailing cloth; stable row anchors and one scale per atlas preserve body proportions across the animation. Ice uses icy blade trails and slicing impacts; Abyssal uses cyan claw trails. Portraits and battle guide images show the new designs. Combat abilities and movement speed are unchanged.

## v0.42.0 Divine allies and battlefield awareness

- Allied Divine fighters retain a fully opaque health bar even while their bodies are invisible or fading. Enemy Divine concealment remains unchanged; health bars use the viewer’s team relationship.
- Battle and labyrinth minimaps show living allies in green and visible enemies in orange. The player has a pale outline; allied flags and War bases use the same team colors. Dead/off-field fighters and undiscovered dungeon enemies do not appear. Concealed enemy Divine fighters remain hidden.
- Divine can tap to close any player-created portal, including allies’ and enemies’, from any inherited skill tab. Closure uses the existing animation and crossing/trapped-traveller rules, with kills credited to the Divine who closes it. Other fighters still close only their own portals; fixed labyrinth portals remain open.

## v0.41.0 Ice and Abyssal

- Ice is a level-II Water + Dark fusion. Abyssal is level III: Ice + Earth or Mud + Dark. Both appear in their tier’s practice menu and normal token fusion/reward pools.
- Hold Icicle Burst to fire five directional icicles per second (0.6 base damage each, 3 HP/s before defenses). Release stops the stream immediately; there is no charge, ammo limit, or cooldown. Always uses hold/release, including with tap charging enabled. Damage reactions pause fire; shields, imprisonment, changing forms, death and battle completion cancel it.
- Abyssal’s held Void Mantle has 65 shield HP, absorbs damage like Rock shield and deals 5 base contact damage per second. It ends on release or break, then shares the five-second shield cooldown. It cannot fire icicles while shielding.
- Passive Drain transfers 3 base HP/s on contact, capped to actual health lost and the drainer’s maximum health. It follows friendly-fire and defense rules; blocked hits do not heal. Cyan-violet glow marks the drainer; a dark body tint marks the drained fighter. Contact ending clears both immediately. Existing inherited passives remain active.
- Each elemental has one consistent 24-frame atlas: front/right/back idle, four running poses, casting, punching and hurt poses. Left mirrors right; one scale per atlas keeps the outfit and proportions aligned across states. Added crystalline projectiles, swirling water/stone shielding, portraits and in-game guide images.

## v0.40.0 Speed burst versus Stone Prison

- Trapped Blaze, Phoenix and Demonic elementals can use Speed burst to deal its normal 22-point impact damage to their cage. Three bursts break a fresh 65-HP prison; the breaking burst carries the elemental out.
- An intact cage still prevents movement and burst collision damage to nearby fighters. A burst keeps its 300ms duration, so repeated taps during the same burst cannot repeatedly damage the cage. Shock and Sabotage still block activation.
- Cage impacts show stone fragments and play impact plus burst sounds. AI can use the same escape; the prison hint and ability guide explain it.

## v0.39.0 Multi-Dimensional teleport steps

- Added twelve dedicated teleport sprites: two entry and two exit steps for front, side and rear movement, with mirrored left-facing steps. The poses retain Multi-Dimensional's ivory hood, purple scarf and gold-trimmed outfit, and play inside a softly glowing dimensional opening.
- Entry follows the existing 200ms teleport preparation; arrival plays for 280ms without locking movement or adding invulnerability. Cancelled teleports, deaths and results clear the animation; repeated teleports immediately begin the next entry.
- A Win is a Win is another 10% quieter than v0.38.0 (57.375% of the original track gain). The player's music slider and other track levels are unchanged.

## v0.38.0 Combat sound timing

- A Win is a Win is 15% quieter than v0.37.0 (63.75% of the original track gain); Don't Let Up is 10% quieter. Ember Caldera's no smoke override and the music slider are preserved.
- Speed burst plays Fireball once when a new dash starts. Successful teleport, Telekinesis, Doppelgänger and Minions use Flash; a multi-minion summon has one cue.
- Battle sound effects stop as soon as the match is decided, including during the winner celebration. Pending effects are discarded and late combat cues cannot restart them; the result song continues normally.
- The supplied Laser Beam recording contained three separated bursts. Its asset now contains only the first burst with a faded tail, and each charged ability use emits one playback event.

## v0.37.0 Updated ability recordings

- Updated Heal (Healing and Radiance, also shared healing pickups), Revival, Lightning2 and Fireball recordings; every existing Fireball ability uses the new file. Rock Shield uses the new Rock formation recording, while Chasm and Stone Prison retain their existing one.
- Death, Gravity x2, Flood, Life spring placement and Laser Beam now have their supplied sound effects. Contested melee attacks use the supplied Contested Attack recording.
- Existing volume controls, spatial mixing, overlap limits, half-volume healing and the 25% quieter victory track remain in effect. Persistent abilities play once on activation rather than restarting their recording each frame.

## v0.36.0 Prison escape and audio balance

- Multi-Dimensional can teleport outside Stone Prison, retaining its normal 200ms wind-up and cancellation rules. The cage clears only on successful arrival. Its empty shell stays at the departure point for two seconds, then collapses into fading rubble and dust over 650ms. AI can use the same escape.
- Heal plays at half its previous effect level. A Win is a Win plays at 75% of its previous track level while retaining the user's music slider setting and looping behavior.

## v0.35.0 Recorded ability sounds

- The supplied Felled, Fireball, Flash, Heal, Lightning, Revival and Rock formation recordings now play for their requested token drops, abilities and healing pickups, including fused ability shortcuts.
- Recordings preload into the existing sound-effects mixer with SFX volume, spatial attenuation, subtle variation and limited overlap. Failed actions and full-health healing do not trigger a recording; Sanctuary healing spaces its sound cues. Pausing or leaving combat stops effects. Dungeon key pickup keeps its separate chime.

## v0.34.0 The Drowned Vault

- Dungeon joins Solo Battles: explore six flooded stone chambers and connecting bridges, with animated alligator, snake and wolf monsters. Defeated monsters leave 32-HP pickups collected on contact.
- Defeat Water to open the upper wing, then Apparition to obtain the vault key. Each mini-boss pauses the action for a compatible elemental-token choice; collect the selected token to fuse. Find the locked vault and defeat Terraformer to win. There is no time limit; being felled ends the run.
- Sealed wings block movement, teleport destinations and damage until unlocked. Enemies roam locally and pursue nearby players without abandoning their area. The minimap points toward the next objective.
- Multi-Dimensional's ability poses retain its original hood, scarf, tunic and trousers. Felled Team Waves players can pan with the move stick; the camera returns to their elemental on revival.
- Account schema accepts Dungeon results when account services are configured.

## v0.33.0 Combat audio and character polish

- Felled players in Boss can pan the field with the movement stick while allies continue fighting.
- Phoenix is 15% smaller than its previous size; Invincible and Gravity are 10% larger. Uniform transforms cover movement, abilities, reactions and death without changing collision sizes.
- Sanctuary has six alternating stepping frames in each direction. Mirror carries a reflective shield through idle, movement, attacks, casting, damage and celebration. Divine's concealed owner silhouette follows its body, excluding its aura, with a soft glow.
- Lightning retains 50% resistance to direct Lightning strikes and now receives the same resistance against reflected strikes. Flood discharges use the same protection.
- A Win is a Win and Downcast repeat until leaving the result screen. Battle-song selection and countdown starts remain unchanged.
- Original synthesized swings, weapon slices, blunt impacts, clashes and low electric token chimes use the SFX slider. Small pitch/gain variations, distance attenuation, per-effect rate limits, an eight-voice cap and compression moderate busy combat. Pausing, hiding the page or leaving battle stops combat effects.

## v0.32.0 Skybreak Keep and terrain deaths

- War always sends Air versus Earth or Fire to **Skybreak Keep**, a castle rooftop above the clouds. Eight scattered chasms leave navigable lanes and clear bases. Grounded fighters die within ten units of an opening; movement checks catch dashes and knockback across holes. Flyers cross safely. Grounded AI avoids chasms during combat and while returning for healing.
- Chasm ability and rooftop deaths shrink and drop the fighter into the opening. Lethal quicksand pulls the body beneath a rippling sand surface. Death records preserve terrain geometry after timed effects expire; normal death fades, scoring, respawns and existing immunities remain intact.
- Mud now has brown scales, a four-legged idle stance and matching directional runs at one shared sprite scale. Melee, casting, damage, death and victory sprites use the same brown identity, retaining its blue/gold clothing and muddy mane.

## v0.31.2 Movement identity corrections

- Water, Fire, Light and Multi-Dimensional use complete directional running cycles based on their current standing designs. Water retains its cyan palette and standing scale; Fire keeps its large flaming hands; Light keeps brown clothing and boots; Multi-Dimensional keeps its purple scarf, coat and original gold details through each footfall.
- Lightning flight retains its bright eyes, gold crown, golden hair and navy/gold armor from the revised standing design.
- Sanctuary, Terraformer and Phoenix are uniformly enlarged (1.3×, 1.4× and 1.5×) to bring their head sizes in line with Lightning. The same scale applies to movement, casts, damage, death and victory; status tint buffers and overhead indicators accommodate the larger artwork.
- Wind glides sideways with steady arms while retaining its hover and vertical flight animation.

## v0.31.1 New result music

Victory now plays **A Win is a Win** and defeat plays **Downcast**, replacing the previous result recordings. Both uploaded MP3s are used unchanged at native speed and play once. Team outcome selection, draws, pause/visibility behavior, volume controls and battle/menu music are unchanged.


## v0.31.0 Directional movement and casting

- Replace only the reported running directions with 36 coherent stride sprites: Smoke front, Light side/back, Water side, and Fire side/back. Supporting-foot poses alternate across the cycle; left-facing movement mirrors the side view. Sun's running artwork and cycle are unchanged.
- Earth uses the same body scale when running and standing instead of the smaller quadruped running scale.
- All ten flying elementals gain 60 directional travel sprites, with leaning flight poses, fluttering fabric/energy and Phoenix wingbeats distinct from stationary hovering. Existing Speed burst poses retain priority.
- All 23 elementals gain directional open-hand casting sprites. Successful active casts briefly extend a hand or claw; inherited skills use the current elemental's appearance. Placed Portals and Chasm animate upon placement, and holding Rock shield does not repeat the gesture. Passive abilities, Shadow step, Phase, Gust, Tailwind, Speed burst and Teleport do not trigger casting poses. Damage, melee, dash and death keep their animation priority.
- Vog erupts from a small burst and expands into its full smoke cloud over 0.55 seconds. Existing gameplay coverage, duration and immunities are unchanged; fire shortening its life does not replay the bloom.


## v0.30.0 War soundtrack and countdown music

- War uses **Don't Let Up**, unchanged at native speed (183.192 seconds), from the opening countdown through its three-minute round. Ember Caldera keeps **no smoke**; Survive the Night keeps **No Escape**.
- All battle modes silently preload their opening recording in setup. Shuffled battles reserve that exact song for Start, and War also preloads its volcanic-map exception. Music starts on the opening 3 and continues across Go without a restart. Practice still begins immediately with its music.
- Pause/resume, new-match restart, music volume, menu music and team outcome tracks retain their existing behavior. Don't Let Up plays once per War match, without looping or stretching.


## v0.29.0 Planted running steps

- Add 78 foot-contact sprites for all 13 grounded elementals: front, back and side views with alternating supporting feet or paws. Each running cycle now has six distinct poses across eight phases, including a brief planted-foot hold.
- Bring grounded soles down to their floor shadows and keep the vertical step motion small. Target-locked movement uses the same planted steps while preserving the fighter's facing. Air-based elementals retain their hover; Speed burst keeps its dedicated dash pose.
- Advance the gait by actual distance traveled, so slowing, low health and partial joystick input no longer jump between animation phases. Blocked movement and knockback alone cannot play running steps.


## v0.28.0 Smoother motion and expanded War

- Add 78 running in-between sprites, covering all 13 grounded elementals in front, side and back views. Four distinct stride poses replace idle/run alternation; quadrupeds stay on all fours. Sprite bounds prevent neighboring artwork from bleeding into frames, and uniform scale preserves proportions.
- Blaze, Demonic and Phoenix use 18 dedicated directional Speed burst sprites: one fist forward, head raised, body flying forward, feet trailing behind. The body is not sheared or stretched.
- Magma expires after 15 seconds; Water can still clear it sooner, and flyers still ignore it.
- War always runs for three minutes, including simultaneous team wipes. Highest team kill score wins, with draws on equal scores. Team Deathmatch retains its existing wipe rule.
- Each fighter's consecutive-death streak persists across respawns. Every pair of deaths without an enemy kill adds a random origin-compatible, team-only token at home base. Enemy kills reset the streak; respawn still resets all fusion upgrades to the starting elemental.
- Light versus Dark War uses Moonveil Temple, a moonlit stone courtyard with tiled temple roofs, pines, stone lanterns and vermilion gates. Ten mechanical spike traps deal 18 HP per contact, no more than once per second per fighter, to either army. Dark fighters know all traps; Light fighters individually discover traps by triggering them and remember those positions across respawns. AI respects the same knowledge restrictions. Fast dash crossings trigger traps; teleport paths do not.

## v0.27.0 Threefold Bastion and elemental updates

- War health drops arrive every seven seconds. Light remains excluded; healing strength is unchanged.
- Solo Waves and Team Waves use the Threefold Bastion: three stone chambers joined by corridors. After the seven-second advantage pick, walk to the next chamber. Allies follow and assemble; the next wave waits for the player and all living allies. Longer runs reverse direction through the chambers. Battle gates keep each wave inside its chamber; health, fusions and rewards carry forward without resetting the team's position.
- Divine's idle and attack sprites no longer have a reptile tail; its existing tailless hurt, movement and victory poses remain.
- Terraformer gains Telekinesis (including directional swipes); Lightning gains Flood. Extra skills use their existing main/utility cooldowns, and AI can use them with normal friendly-fire checks.

## v0.26.1 Flying AI and magma

Flying elementals ignore magma when steering, planning routes, and choosing teleport or portal destinations, including while using another skill tab. Grounded elementals still avoid harmful magma, and flight does not prevent Heatwave avoidance.

## v0.26.0 Battle playlists and outcome music

- Team/player victory starts **inner glow**; defeat starts **From the Ashes**. They play once through the celebration/results screen and stop when leaving or starting another battle. Draws play neither outcome song.
- Ember Caldera battles use **no smoke**, repeating if needed. Survive the Night retains **No Escape** from the start of its countdown.
- Other battles shuffle **MCV- Watch And Learn**, **MCV- KennebeccebenneK**, **none other** and **MCV- Sick**. Each new battle selects the next song; long battles advance when a song finishes. All four play before the playlist reshuffles, with no consecutive repeats.
- Uploaded audio stays unchanged at native speed. Music volume, pause/resume and app visibility apply to all tracks; Solace remains the seamless menu loop. A shared media element keeps result transitions on the player authorized by the battle's Start tap.


## v0.25.0 Solace menu music

The uploaded Solace MP3 now plays throughout Home, setup and the other menus. It is decoded once and looped by Web Audio directly at the buffer boundary, with no replay delay. The recording is unchanged, uses the Music volume setting, preserves its position between menu screens, and pauses when the app is hidden, muted, or enters a battle. Browsers unlock audio on the first interaction. Battle soundtracks, including No Escape starting with the Survive the Night countdown, retain their timing.


## v0.24.0 New No Escape recording

Survive the Night uses the new 123.048-second No Escape MP3 exactly as uploaded, at native 1× speed without stretching or re-encoding. It preloads silently in setup and starts with the three-second countdown, continuing through the two-minute match. Pause/resume, music volume, match exit and single-play behavior remain supported. The previous slowed AAC asset and its conversion script have been retired.


## v0.23.0 War and consistent landscape tabs

- Landscape element tabs remain in the top row across every mode and map, including modes with objective/score lines.
- War adds 3v3, 4v4 and 5v5 battles. Choose an origin: all allies share it, and every rival shares a different randomly chosen origin. Team Deathmatch scoring, friendly fire, three-minute rounds, ten-second respawns and early team-wipe wins apply.
- Each non-Light army receives a team-owned base health drop every ten seconds. Contact restores up to 59.8 HP (fully charged Healing); full-health fighters leave drops for allies. Drops accumulate until used, and injured AI returns for supplies.
- Water versus Fire always fights on the Ember Caldera, a basalt arena surrounded by lava and volcanic crags. Water loses exactly 1 HP per second while alive in the arena. Other War matchups keep the existing three-map shuffle.


## v0.22.1 Rigid Blaze dash poses

- Replace dash skewing and stretching with a small rigid lean. Elementals keep their original proportions and face their travel direction.


## v0.22.0 Clearer combat feedback and landscape controls

- Keep felled elementals upright in their hurt pose as they fade, and fade Flash back to normal within 180ms of death, including during respawn and match results.
- Crossfade Divine's visibility and owner outline over 120ms without changing combat targeting. Blaze users face their dash direction and lean forward during the burst.
- Move landscape match information to the upper right, element tabs to the top center, and abilities into one bottom row between Move and Strike. Narrow tab rows remain scrollable; portrait controls retain their layout.


## v0.21.0 Smoother high-density rendering

- Render gameplay at up to 2× screen resolution per axis on high-density displays, with smoother map and character scaling and 2× cached map artwork.
- Keep camera, touch placement, respawn panning and gravity distortion aligned at every display density.
- Remove the Fullscreen button; battles still expand automatically and Leave returns to setup.


## v0.20.0 Visible terrain, three-map shuffle and fallen fighters

- Magma, Flood and Quicksand now draw above the active arena floor using its actual outline and world coordinates. They remain visible throughout the Garden and Tower and stop at floor edges; their combat rules are unchanged.
- The original **Sunken Colosseum** returns alongside **Crosswater Garden** and **Astral Tower**, each with an equal chance for non-survival matches. Survive the Night retains its maze. Resuming a match and advancing Waves keep the current map.
- While felled with a pending respawn, the **move stick / WASD** pans an independent camera across the map. The stick reads **LOOK**, the HUD explains the control, and the minimap marks the camera separately. Respawning restores player-following immediately. Bodies, tokens and spawn positions never move with the camera; Angel guard still controls the ghost. The smaller Colosseum zooms in during landscape spectating to allow panning.
- All **23 elementals** now collapse and fade into colored motes over 1.5 seconds, using their own directional artwork. Flying forms descend first. Death snapshots survive removal and the victory transition, pause with the game and clear on revival/respawn. Damage, scoring, tokens and the ten-second respawn timing still occur immediately. Phoenix keeps its immediate first Rebirth; its subsequent fall uses the death animation.
- Regression coverage includes visible terrain pixels and edge clipping on all three arenas, actual joystick camera movement in both phone orientations, every elemental's rendered death frames, respawn reset, ghost control and victory/intermission animation cleanup.

## v0.19.0 Survive the Night and rotating battle maps

- **Corruption is now Survive the Night** in menus, setup, guides and the battle HUD. Its `corruption` mode ID, existing links, maze, rules and soundtrack remain compatible.
- Every new match in the other Play and Practice modes randomly selects **The Crosswater Garden** or **The Astral Tower** with equal probability. A resumed match and Waves rounds retain their map. The original rectangle is retained only as an explicit `mapId: "classic"` engine fixture for coordinate-based regression tests.
- **Crosswater Garden:** a plus-shaped grassy floor with scattered flowers, surrounded by water and weathered stone pillars.
- **Astral Tower:** a large marble circle connected by a narrow marble bridge to a smaller circle at the right, suspended over an abyss inside tall masonry walls. Floating golden lamps occupy the gap beyond the floor. The marble uses softly blended mineral clouds, faint slab shading and continuous veins, with smooth background scaling.
- Both use the maze's **2048 × 1360 world**, with approximately the same walkable area. Following cameras and minimaps work in both orientations. Feet, dashes and knockback stop at floor edges, including flying fighters; scenery is not a new environmental damage mechanic.
- AI routes around the plus corners and across the bridge. Team/solo spawns, CTF bases, Domination flags, Rush shards, wave resets, respawns, revival, Rebirth, summons, Chasm placement and portals use map-aware positions. Teleport validates its actual range-limited destination.
- Validation: `npm test`, `npm run build`, and `npx playwright test test/browser/battle-maps.spec.js test/browser/maze17.spec.js`. New map tests exercise every non-survival mode on both maps; older combat fixtures keep their original rectangle so balance assertions remain deterministic.

## v0.18.3 Pre-rendered Corruption music

The Corruption soundtrack is now a locally rendered, two-minute AAC file played at native **1× speed**, with browser pitch preservation disabled. The approximately 2.5% slower speed and slightly lower pitch are baked in using sample-rate conversion, avoiding the browser's live pitch-preserving stretch processing as a possible source of clicks. One dB of headroom avoids clipping from codec/resampling peaks; a 5ms end fade prevents a cut-edge transient. The original uploaded MP3 is kept unchanged. `bash scripts/render-corruption-music.sh` reproduces the asset with FFmpeg and the SoX resampler. Playback still begins at Go, does not loop, and follows pause/resume, volume and match exit.

## v0.18.2 Corruption soundtrack timing

**No Escape** now plays once at approximately **0.9754× speed (2.46% slower)** with pitch preserved, stretching the 117.048-second original to the two-minute match length. Audible playback starts at **Go!** and pauses with the match. The song never loops or restarts after finishing; a new match resets it to the beginning. Leaving or an early match result still stops the music.

## v0.18.1 Corruption soundtrack

Corruption now plays the user-provided **No Escape** MP3 (117 seconds), looping for longer battles. It replaces the synthesized ambient music only during Corruption, starts fresh for each new match, pauses/resumes with the battle or app visibility, and stops on leaving or match end. The Music slider controls it through Web Audio so volume also works on iOS; SFX remains independent. The file is bundled locally, with no external streaming service.

## v0.18 elemental interactions and Team Battles order

- Water-bearing fighters gain **25% movement speed** while inside an active Flood and ignore Flood’s slow. This follows inherited Water through fusion and skill switching; overlapping Floods do not stack the bonus. Other movement penalties still apply.
- A real, living Fire-bearing fighter **entering Vog halves its remaining lifetime**, once per fighter per field, with an amber particle cue. Standing inside or re-entering does not repeat the reduction. Casting Vog around Fire already inside does not trigger it (including Smoke’s caster). Smoke’s radius and seven-second cooldown are unchanged.
- Earth and Earth-bearing fusions are immune to Quicksand damage, slowing and foot burial. AI no longer treats it as a dangerous destination for these fighters.
- Flash’s gameplay radius and visible ring now both use **85% of Vog’s radius** (about 117.8 world units). It hits in every direction, including allies when friendly fire is enabled; the caster, Divine and Aurora-protected fighters retain their exemptions. The whiteout now renders above the battle screen (it was previously hidden behind it). The affected user sees full-screen white for one second followed by a two-second fade. The start countdown also renders above the arena. Corruption still disables Flash.
- Team Battles order: **Team Death Match → Fusion Rush → Boss → Domination → Team Waves → Capture the Flag**. Quick Match retains all team and solo modes.

## v0.17 match rules, Corruption maze and fusion artwork

- **Elemental Roulette** now always runs for three minutes with unlimited ten-second respawns. One surviving fighter or a full wipe no longer ends it early. Most kills wins when the timer expires, even if the leader is waiting to respawn; tied leaders draw.
- **Solo Waves / Team Waves** give seven active seconds for an advantage choice. Clicking selects without advancing the wave; you can change it until zero. At zero the selected reward applies, or the first listed option applies automatically. The countdown is visible, pauses with the game, and does not advance the match clock. It resets for each cleared wave.
- **Phoenix, Terraformer and Sanctuary** now use detailed generated sprite atlases matching the established roster instead of procedural block figures. Front/right/back identities, direction-specific attacks, paired movement/guarded sidesteps, hurt frames and victory poses share the existing sprite renderer. Phoenix has sweeping flame wings; Terraformer is a jagged stone reptilian guardian with a violet scarf; Sanctuary has emerald scaled armor, white cloth and a water-crystal spear. Combat ranges are unchanged by the new silhouettes.
- **Vog** diameter is another **20% smaller** than v0.16 (radius about 138.6, diameter 277.1 world units). Tap activation, eight-second duration and seven-second cooldown remain. AI that cannot see through it prioritizes a reachable exit and strikes while escaping, avoids blindly swinging through teammates, and does not track concealed enemies. Dark-bearing and Aurora-protected AI keep their normal tactics.

- **Free for All** now has ten-second respawns and a three-minute limit. Exactly one standing fighter wins immediately before pending respawns; a full wipe continues. At timeout the most kills wins, including a felled leader; ties draw.
- **Death** opens with a dark half-second sigil animation before it can demote entrants. **Venom** briefly coats the victim in purple on each damaging tick. Sanctuary retains Mud’s venomous contact through its Earth + Water origins; its own Aurora blocks incoming venom.
- **Corruption** takes place in **The Umbral Labyrinth**, a dark circular maze with four times the normal arena’s playable area (and a 2048 × 1360 world). Solid walls block movement, melee and target locks. Two permanent white escape portals link opposite sides; AI routes through corridors and can use those shortcuts. A following camera and a small map show your position and portal locations in either orientation. Other modes retain the original arena.

## v0.16 new fusions and battlefield control

- Vog radius is **40% smaller**: about 173.2 world units (60% of the previous radius). Blaze/Speed burst's collision reach is **30% wider**, 36.4 units instead of 28. Damage, speed and cooldown are unchanged.
- Divine's controller sees an outline only while it is fully concealed. Whenever other fighters get an action, movement or damage glimpse, the controller sees the full character at normal opacity; enemy visibility is unchanged.
- **Phoenix = Fire + Air + Light.** Laser beam and Speed burst have direct shortcuts. Passive **Rebirth** instantly restores 50% health on the first fall of the match, including a portal loss. The elimination is credited, carried flags drop, fusion stays intact, and no token or normal respawn is created for this first fall. The once-per-match charge is preserved across respawns, demotion and Roulette changes.
- **Terraformer = Earth + Air + Dark.** Tap the arena (or use Chasm's placement reminder first) within 400 units for **Chasm**: a radius-56 tear warns/animates for one second, then kills grounded entrants for eight seconds, with an eight-second cooldown. It follows each mode's friendly-fire rules and ignores flyers. **Stone Prison** instantly cages the nearest visible enemy within 245 units in 65 HP of stone on a seven-second cooldown. Strike damages the prison instead of enemies; escape takes normal melee strength into account. It blocks movement, knockback, dashes, teleport and portal entry until broken. **Rock shield** is a direct shortcut.
- **Sanctuary = Earth + Water + Light.** The character is primarily green. **Life spring** is a tap-only permanent radius-85 spring, healing any living fighter (including opponents) for 8 HP/sec. One placement per fighter per match, even across respawns; it survives its creator's death. **Rock shield** is a direct shortcut. Passive **Aurora** grants the living Sanctuary and its teammates an aesthetic shine and immunity to venom, contact burn, Heatwave, Vog, Flash, Sabotage, Blindness, Gravity x2, Flood and Death demotion. Protection works across skill tabs and anywhere in the arena while at least one living Sanctuary teammate is present. It does not block direct strikes/abilities, conductive Lightning, Magma, Quicksand, Chasm or Stone Prison.
- All three forms are available through fusion, Fused III practice, adaptive AI, Roulette, Waves rewards and the elemental chapter picker. Each has front/side/back artwork plus movement, attack, recoil and victory poses. The roster now has 23 forms and eight tier-III fusions.

## v0.15 ability rules and visibility

- Sabotage cancels only the nearest visible enemy’s current charge (or pending teleport), otherwise arms a one-use cancellation of their next valid ability attempt. It has no damage or Blindness. Dark’s separate Blindness button disables target lock for three seconds and darkens the character, with no screen overlay.
- Vog is a tap-activated smoke field, radius `500 / sqrt(3)` (one-third of Flood’s circular area), lasting eight seconds with a seven-second cooldown. Dark origins remain able to see through smoke across skill tabs. Other fighters cannot see or target anyone inside; the local fighter sees their own outline. Vog deals no damage.
- Divine’s controller sees only its luminous contour, without a filled body, shadow, glow or health bar. Opponents retain the existing brief action/movement/damage reveals.
- Every Play match displays **3 → 2 → 1 → Go!**, one second each. Fighters and the match clock freeze for 3/2/1 and unlock when Go appears in the fourth second. Practice starts immediately. Leaving/resuming pauses rather than restarts the countdown.
- Lightning strikes reach 450 units. Against Invincible they bypass Reflect and hard skin and deal 25% extra damage (32.5 base damage). While any Flood is active, doubled strikes hit every living fighter in the arena, including the caster, allies, flyers and concealed Divine; this environmental discharge overrides friendly-fire settings. Other Reflect-bearing fighters retain their normal reflection.
- Flash makes the affected screen fully white for one second and fades over two seconds. Blindness and Flash have separate timers. Base Light melee damage is reduced 10%; healing and fused forms are unchanged.
- Sabotage, Speed burst, Vog, Telekinesis, contact burn and venom join the existing terrain exclusions from Reflect. Mud has direct Water Burst and Rock shield shortcuts. Ready ability buttons have a brighter rim and icon.
- Charging increases Apparition copy health from 1 to 33 HP and Demonic minion health from 8 to 40 HP. Tornado deals 15% extra damage to flyers and renders as a moving funnel of wind and debris.

## v0.14 navigation, camera and lessons

- **Leave** is visible from the start of battle and always returns to that match’s setup. Unfinished matches can be resumed; completed matches offer a new battle.
- **Play → Team Battles:** Team Death Match, Team Waves, Domination, Capture the Flag, Fusion Rush, Boss. **Play → Solo Battles:** Free For All, Elemental Roulette, Solo Waves, Corruption. Each category uses a single, compact, full-width scrolling list. **Quick Match** randomly selects from both categories. Practice remains unranked.
- **Solo Waves / Team Waves** are the new display names for the Gauntlet modes. Existing URLs and saved mode IDs remain compatible.
- **Portrait battles** use a dedicated arena window above the movement/Strike row, with all active skills in a full-width row underneath. Fighters stay at least as large as the equivalent landscape view. The camera follows the player and clamps at map edges; screen gestures use the same camera transform. The victory sequence fits the arena so every survivor’s pose can be seen. Landscape keeps its whole-arena view.
- **Elemental selection cards** retain their 90×75 proportions in both orientations. The Home row uses the same six SVG symbols as the battle HUD.
- **Elements & Fusions** opens a 23-character chapter picker. Selecting one shows only that elemental’s swipeable chapter.
- **Controls** has nine illustrated lessons: movement direction, automatic lock and a connected strike, an active Sonic boom, origin/fused skill switching, before/after token absorption, portal placement, teleport preparation, enemy-swiping telekinesis, and current Settings/Leave behavior. The three tap/swipe techniques have separate screenshots for clarity. `node scripts/capture-controls.mjs` reproduces these real engine/input demonstrations with temporary teaching annotations.

## v0.13 mobile and battle update

- A prominent **Leave** button is available throughout the battle and returns to battle setup. All surviving winners display their own victory pose for four real seconds before results; all 23 elementals have a pose.
- The chosen **Landscape / Portrait** orientation applies to Home, setup, guides, account/settings and battles. The entire app rotates when needed, with matching touch coordinates. The viewport disables gesture zoom and form fields use a 16px minimum font to prevent iOS focus zoom. Fullscreen is optional; the web fallback keeps the same layout.
- **Gauntlet enemies have half their previous health**, including solo and team final bosses: first-wave enemies have 60 HP, wave two 69 HP; the solo final boss has 180 HP.
- **Divine owners see an outline** even at rest. Enemy visibility and AI targeting still use the existing concealment/reveal rules.
- **Lightning's Tailwind** replaces its personal Gust with a two-second movement boost for all living real teammates, including the caster, on a seven-second cooldown. It is available directly on the Lightning tab and replaces Gust on its inherited Air tab. In free-for-all, only the caster benefits. Ordinary Air keeps Gust.
- **Charging controls** in Settings offer hold/release or tap-to-start/tap-to-release, including fused shortcuts. Rock shield stays hold-based; Lightning strikes and telekinesis stay instant.
- Every mode guide and elemental tutorial includes actual game screenshots. Refresh the 35 images with `node scripts/capture-guides.mjs` while Vite is running.

## App navigation and new modes

The app opens with the configured logo video, then Home: **Play, Practice, Leaderboard, My Account, Settings**. No logo video was supplied for this release, so Home opens immediately. Add the video and set `introVideo` in `public/app-config.json` to activate the intro. Playback completion, Skip, and video failures all return to Home; blocked autoplay offers a Play button.

Screens fit the viewport without page scrolling. Mode lists and the elemental chapter library scroll within the screen; the character picker scrolls horizontally. Each mode has a swipeable How to Play slideshow. Practice includes controls and element/fusion ability tutorials, plus Duel, Fused II, Fused III and Team Brawl. Tutorial's Try Controls opens an unranked AI practice duel. Random chooses a Play mode, never Practice. `?mode=rush` (and other mode IDs) are supported setup deep links.

- **Fusion Rush:** 3v3 or 4v4, three minutes, 10-second respawns. Neutral compatible shards appear at distributed positions: six at start, up to two every eight seconds, capped at eight and expiring after 32 seconds. Either team can collect them. Eliminations give 1 point; first reaching tier II gives 3 and tier III gives 5, once per fighter per match (not farmable by respawning). Highest score wins; ties draw. Fusion resets on your respawn. Friendly fire is on, and ordinary ally-token fusion remains available.
- **Solo Waves:** start with an origin, clear escalating waves, then choose a compatible shard, full healing, or +25% damage / +15% speed for the next wave. Waves increase in number, health and elemental tier. Reaching tier III unlocks the final Invincible boss on the following wave. Beat the boss to win; dying ends the run. Rewards pause combat and the clock.
- **Team Waves:** two to four allies, currently one human and adaptive AI teammates. The same survival progression applies. Any surviving teammate keeps the run alive; felled allies return at half health between waves. Healing/upgrade rewards affect the team, and a shard choice also gives each AI ally a compatible evolution when possible. A full team wipe ends the run. Friendly fire remains on.
- **Elemental Roulette:** 2–8 independent fighters, random transformations every 25 seconds. The HUD reveals your next form five seconds before the change. Current HP, maximum HP, cooldowns and incoming status effects carry over; old forms, passives, charges, shields and dashes are replaced. No fusion. Respawns take 10 seconds, using the latest rolled form, and transformations also update waiting fighters without reviving them early. Respawns are unlimited. The match always ends at three minutes, with the most kills winning and ties drawing.

Settings independently control SFX and the procedural ambient soundtrack. Volumes, orientation and charging preferences persist on the device. The chosen orientation applies across the entire app, rotating the layout and input coordinates when necessary. This is a mobile web/PWA layout, not a packaged App Store binary.

## Account service setup

Sign-in, email/username/password registration, email password recovery, personal stats and the five leaderboard metrics are integrated with **Supabase Auth/Postgres**, but a hosted project has not been configured. The UI clearly marks these services unavailable until connected. Guest play works and neither guest nor Practice results are stored or queued. Completed, signed-in Play matches save kills, deaths, wins/losses and K/D (kills divided by at least one death); a unique match ID prevents duplicate credit.

See [backend/README.md](backend/README.md) and [backend/supabase.sql](backend/supabase.sql) for the schema, row-level access policies, Auth setup, email sender and redirect configuration. Only the public project URL and publishable key belong in `public/app-config.json`. Passwords are sent to the authentication provider over HTTPS, never stored by this app; Auth stores password hashes. Local storage contains only settings; sessionStorage contains Auth session tokens.

Online multiplayer remains future work. Its lobby requirements are recorded in the backend guide: a 60-second countdown, early start when everyone readies, and adaptive-AI takeover of players who leave after a match starts. There is no fake online lobby or fabricated leaderboard. Current saved results are client-submitted AI-match stats; authoritative server-side results are required before competitive online leaderboards.

### Modes and battle behavior

- **Corruption:** 2–8 fighters start as Light; a random fighter becomes Dark at 5 seconds. Dark melee converts Light after two hits. Light healing restores only the caster’s two-hit resistance; Flash is unavailable. Each Light strike removes one Dark health point. Fresh Dark fighters have one point per remaining living Light fighter (seven Lights means seven hits). The cap falls as Lights convert, without healing existing damage; respawns use the current cap. Corrupted AI relentlessly pursues the nearest visible Light and attacks at its normal maximum cadence. Dark has no abilities and respawns after 10 seconds. Light survival and Dark infection totals have separate winners, including ties. Ends when all are Dark or after 2 minutes. Friendly fire and fusion are disabled.
- **Boss:** choose a level-I origin among 4–8 fighters; one fighter becomes the Invincible boss at random. The other 3–7 retain their origins, and boss maximum health equals their combined maximum health. The AI boss relentlessly targets the nearest healer first, then the nearest remaining opponent, using melee and fire abilities. Last team standing wins, with no respawns, friendly fire or fusion.
- **Domination:** 2v2–4v4, four flags, two initially owned by each team. A capture takes 10 seconds; each additional attacker doubles speed. Defenders contest and pause capture. Unattended progress drains at one capture-second per second. Each owned flag scores one flag-second each second; highest total at 3 minutes wins, with ties drawing. Respawns take 10 seconds; team wipes do not end this mode. Friendly fire is disabled; AI can attack through allies. Allied-token fusion follows Deathmatch's respawn rules.
- **Lightning strikes:** cooldown reduced from 4.5 to **3 seconds**, with an instant strike; v0.15 extends its range to 450 units.

A single-player elemental combat game with concept-based pixel characters, AI battles, fusion and touch controls. Built with vanilla JavaScript, Canvas 2D and Vite. Guest play requires no server or account. Optional accounts and leaderboards use a configured hosted backend.

**Public site:** https://mcvbeatz.github.io/MCV-Beatz/

## Playing on an iPhone

Open the site in Safari. Choose Play or Practice, select a mode and elemental, then enter the battle. Phone play fills the viewport. Choose upright Portrait or the Landscape rotation fallback in Settings. The controls are:

- **Bottom left:** analog movement stick, in any direction. Movement and skill buttons support simultaneous touches.
- **Bottom right:** Strike. The nearest opponent is automatically targeted when within melee range.
- **Bottom middle:** active skills. Hold the main skill to charge, then release. Earth’s Rock shield stays up while its button is held, until it breaks.
- **Across the top:** available ability sets. A Mirror can choose Earth, Light or Mirror; switching skills does not change its fused identity, passives or cooldowns.
- **Top right:** pause, fullscreen and return to setup. The prominent Leave button always returns to the current battle’s setup.

The fullscreen button requests browser fullscreen where supported. On iOS versions that do not support element fullscreen, the game fills the available browser viewport. Safari’s **Share → Add to Home Screen** provides a standalone view without normal browser bars. A manifest and Apple standalone metadata are included; offline play is not implemented.

Keyboard controls remain available: **WASD/arrows** move, **J** strikes, **hold/release K** charges/casts, **L** uses the second skill, **U/I** use the added fused skills, **Tab** cycles skill sets, **Esc** pauses, **R** restarts. There are no manual lock or fusion buttons. Arena taps are reserved for portal placement/closure or passive teleportation, not movement.

## Origin character art

The six level-I elementals now use the supplied concepts, adapted into a consistent pixel-art style. Each has front, back and right-side idle and attack poses; left-facing poses mirror the right side. The setup panel previews all three views.

| Element | Character                                                 | Melee animation       |
| ------- | --------------------------------------------------------- | --------------------- |
| Water   | Blue armored knight with flowing cyan water hair          | Tidal palm and splash |
| Dark    | Masked navy ninja with twin silver daggers                | Crossing dagger slash |
| Fire    | Red flame body with a white-hot crown                     | Lunging flame fist    |
| Air     | Silver crown and armor with cyan accents                  | Sweeping wind chop    |
| Earth   | Brown reptilian brawler with green scales and ivory claws | Heavy clawed punch    |
| Light   | White hood and cape, tan armor and spear                  | Radiant spear thrust  |

Facing follows the actual target lock or movement direction. Each strike has recoil, contact and recovery synchronized to the existing **110ms windup / 220ms swing**. The same art is used for players and AI. All **14 fused forms** now have their own front, back, side and attack frames, combining the component concepts. Level II adds a shine; level III adds a glow. Divine remains fully concealed at rest in battle, while its selection previews show the design.

The **12 grounded elementals** (Water, Dark, Fire, Earth, Light, Mud, Mirror, Sun, Smoke, Gravity, Multi-Dimensional and Invincible) have alternating directional running frames with contact poses between strides. Earth and Mud use continuous all-fours strides without upright contact frames. Cadence follows movement speed; the cycle stops when movement stops or is blocked. Attacks and clashes take precedence. Air and the seven Air-based fusions retain hovering movement. Target-locked movement uses dedicated sidestep frames for every elemental, including flyers.

The transparent atlases ship as lossless WebP files with versioned asset URLs. Each atlas loads independently, with a procedural fallback if loading fails. No external image service is used at runtime. Frame rectangles and foot anchors are documented in `src/assets/README.md`.

The v0.9 revision gives Divine a featureless white-light face under its hood; Invincible has an uncovered Sun-like human head, muscular human arms and golden scales; Lightning has golden hair; Multi-Dimensional has a smooth hood without head spikes. Updated idle, directional attacks and applicable running frames all use the revised designs.

## Game modes

All modes are single-player with adaptive AI opponents. Team formats offer **2v2, 3v3 and 4v4**; friendly fire is enabled except in Boss, Corruption and Domination.

- **Capture the Flag:** carry the enemy flag to your home flag. Your own flag must be at base to score; touch a dropped friendly flag to return it. Death drops a carried flag. First to **3 captures** wins. Fighters respawn after **10 seconds**, even after a full-team defeat. Only level-I elements are available, and tokens and fusion are disabled. AI assigns attackers and defenders, intercepts flag carriers and returns dropped flags.
- **Team Deathmatch:** **3 minutes**, with **10-second respawns**. Most enemy kills wins; tied scores draw. A team immediately loses if all its real fighters are down together; surviving summons do not prevent this. Enemy kills by minions count for their summoner, while friendly kills and minion deaths score no points. A teammate's respawn preserves any fusion you acquired from their token. Your own respawn resets you to your starting element, full health and fresh cooldowns. Unclaimed tokens disappear when their owner respawns. Revival also resets the returned fighter without stripping other fighters' fusions.
- **Free for All:** choose **2–8 fighters**, each on their own side. Last living real fighter wins; there are no respawns. All rival tokens are visible and compatible ones fuse on touch. After falling, you can watch the remaining rivals finish the match.
- **Duel, Team Brawl, Fused II and Fused III** retain their existing elimination rules and allied-token fusion rules.

The HUD shows flag/kill scores, Deathmatch time remaining, respawn countdowns and the number of surviving Free for All fighters. Match results identify captures, timeout or elimination.

## v0.10 battle adjustments

- **AI repetition:** after three repetitions of the same action, an AI must reposition or choose another action. Three seconds without meaningful movement, damage or fusion also triggers a new plan. Fighters actively seek visible compatible tokens, flank hazards, and can escape an existing harmful floor instead of freezing at its edge. Friendly-fire restraint and hidden-Divine visibility rules still apply.
- **Death:** Demonic places a permanent **66-unit radius** floor sigil, the same size and forward placement as Magma. Each entry lowers a real fighter by one tier, including flyers, allies and the caster; level-I fighters are unaffected. Remaining within the sigil does not repeatedly demote, but leaving and re-entering can. Level III keeps the alphabetically first valid level-II form made from its current origins: **Demonic → Apparition; Divine → Mirror; Multi-Dimensional → Gravity; Lightning → Cloud; Invincible → Mirror**. Level II keeps its alphabetically first origin. Removed abilities and passives are stripped immediately. This neither restores fallen teammates nor drops replacement tokens. **Once per fighter per match**, including across respawns, revival and re-fusion. Death does not reflect.
- **Invincible:** movement speed is multiplied by **0.85**, including while using inherited ability tabs.
- **Character animation:** locked-on movement uses a guarded directional sidestep or sideways hover for every elemental. Unlocked grounded movement retains its running cycle. Directional hurt frames accompany the existing recoil wobble; attacks and other committed animations keep priority. Mud has sandy-tan hair and white eyes; Divine has a floating stance and its existing faceless white-light hood.
- **Portals:** bright-white interiors and rims, an expanding opening animation during the existing 500ms warning, and a collapsing closing animation. Closing immediately ends transport and resolves crossings as before; the remaining animation is visual only.

## Direct fused abilities

The fused tab now exposes these added buttons without switching origin tabs:

| Elemental         | Added abilities                                  |
| ----------------- | ------------------------------------------------ |
| Spirit            | Healing                                          |
| Divine            | Revival, Portals; Radiance heals the living team |
| Sun               | Healing                                          |
| Demonic           | Speed burst, Sonic boom                          |
| Mirror            | Rock shield, Healing                             |
| Smoke             | Shadow step, Flamethrower                        |
| Gravity           | Rock shield                                      |
| Apparition        | Sonic boom                                       |
| Multi-Dimensional | Healing, Shadow step                             |
| Lightning         | Healing (Tailwind is the main utility)           |

Buttons fit between the stick and Strike, using two rows on narrower screens. Added charge skills share the existing main-ability cooldown, and added utilities share the utility cooldown; Speed burst retains zero recharge. A held charge stays tied to the pressed ability. Passives remain automatic. The origin selector scrolls horizontally on phones, keeping Fire reachable.

Earth's Rock burst is removed; Rock shield remains. Doppelgängers pursue and strike enemies instead of retreating because of their low HP. Damage numbers are hidden. Idle and running fighters briefly recoil from hits; attacks, clashes, charging, shielding, dashes and teleport preparation take priority. Recoil is visual and does not add combat knockback.

## Swipe controls and ability visuals

- **Telekinesis:** swipe directly on a visible enemy to push in that direction, or tap the button / K to push the nearest visible rival away. Reach is **400 world units**, with a **520-unit knockback impulse** (twice the former distance before arena walls). It still deals **18 base damage** and has a **4.5-second cooldown**. Invalid targets, cancelled touches and out-of-range gestures consume nothing. It cannot be used while holding Rock shield.
- **Magma:** the affected floor shows glowing lava channels, drifting dark crust and bubbling highlights. Existing damage, cooling and flight rules remain unchanged.
- **Sonic boom:** fast curved wind fronts and directional streaks move through the existing fan-shaped strike area. Range, speed and damage are unchanged.
- **Gravity x2:** its circular gameplay area now softens and distorts the scene with a slight purple tint. The effect uses offset image copies for Safari compatibility and never draws hidden fighters.
- **Flood:** a moving water surface replaces the flat marker. Grounded characters are occluded up to their waist; flying characters remain above the water. Existing Flood damage and slowing rules still apply.
- **Mud:** immune to quicksand damage, slowing and sinking, regardless of which skill tab is selected.
- **Quicksand:** sand bands and particles spiral inward; grounded feet disappear beneath the surface. Flood suppresses the ground effect as before.
- **Reflect:** a translucent shield rotates around the recipient when reflection occurs. Reflection text is removed; the 40% return / 60% incoming split and normal defenses remain intact.
- **Contested strikes:** the fighters briefly hold opposing contact poses with their own spears, daggers, claws or elemental fists meeting in a shared spark. Normal swing animations are suppressed during this **300ms** clash. Existing quarter-damage rules still apply.

## Combat rules

- Duel, **Fused II**, **Fused III**, and 2v2 / 3v3 / 4v4 team brawls against AI. Rivals draw a random element from the selected tier each battle.
- Fused II offers the nine level-II elements. Fused III offers **Demonic, Divine, Multi-Dimensional, Lightning, Invincible, Phoenix, Terraformer and Sanctuary**, each with all of its origin ability tabs.
- Automatic lock faces the nearest rival within **69 world units** while allowing independent movement. Blindness disrupts locking.
- Melee has a **110ms windup**, **430ms cooldown**, and **14 base damage**. Facing attacks contested within **100ms** deal quarter damage to both fighters. Friendly fire remains on.
- Low health reduces speed. Air passively flies faster with slower direction changes. Stick magnitude controls movement speed.
- Main skills charge for up to **1.8 seconds** and scale to **2.6×** potency. Hits interrupt charge growth for **270ms** without deleting stored power; Dark sabotage cancels charging.
- Same-element abilities deal half damage. The supplied hierarchy gives a **1.2×** advantage.
- Water ability damage to any Fire-bearing elemental is multiplied by **0.7**, a 30% reduction from v0.1. Against base Fire, Water Burst’s combined multiplier is now **1.68×** (2 × 1.2 × 0.7). Flood deals **25% max-health base damage once per fighter per cast**, with normal defenses applied and no reflection, instead of instant death. Grounded fighters are still slowed; leaving and re-entering the same Flood does not repeat its damage.
- Rock shield has **65 durability**, blocks 360°, and renders a shell of rising rocks. It lasts as long as held, with no former 3-second timeout. Releasing or breaking it starts a 5-second cooldown.
- Sonic boom is an expanding fan-shaped wave, with damage falling off over distance. The Sun laser is a fast, piercing beam with swept collision, not a ball.

## Latest elemental changes and AI

- **Blaze:** Flame burst is removed. Speed burst is a directional **300ms dash at 650 world units/second**, with a fading flame trail and **zero recharge**. It follows current movement, or facing if stationary. A new dash can start as soon as the active dash ends, even if an origin utility is cooling down. Each dash hits every crossed fighter once for **22 base damage**, including teammates. Burn only applies during physical contact, with no lingering damage after the dash passes. Fire, Water and Divine resist the burn; shields and dodge still work on the impact; Reflect does not. The flame trail itself is decorative.
- **Lightning (Cloud + Light / Spirit + Water):** tap **Lightning strikes** for an instant hit on the nearest visible enemy within **450 world units**, with **26 base damage**, no charge, and a **3-second cooldown**. No valid target means no cooldown. Active Flood doubles strikes and discharges through every living arena fighter, including allies and the caster. **Shock** passively prevents movement, inertia, knockback, dashes and teleportation while another living fighter touches Lightning (under 30 units). It affects allies when friendly fire is enabled, ends immediately when contact breaks, and does not prevent attacks. Divine is immune. Both skills/passives follow the normal inherited-form rules.
- **Invincible (Sun + Earth / Mirror + Fire):** **2× melee damage** is passive; inherited abilities and contact burn keep normal strength. It remains active across ability sets. Reflected damage does not receive the melee bonus. Invincible has no active fused skill and still takes damage normally, with its inherited defenses.
- **Burn vs venom:** contact burn deals **5 base damage/second only while touching a Fire-bearing elemental**; it stops immediately on separation. A Blaze dash does impact damage and does not leave a burn timer. Mud contact refreshes **5 seconds of venom**, dealing **3 base damage/second** after separation. Immunities still apply. Magma, Heatwave and direct attacks keep their separate ability damage; Vog now only conceals.
- **Smoke:** Smoke veil is removed; Vog, Shadow step and Flamethrower are available on the fused tab.
- **Gravity:** purple across the avatar, selector, HUD and token.
- **Healing:** automatically heals the living, on-screen teammate with the **lowest current HP**, including the caster, without a range limit. Selection happens when the charge is released. Fallen allies, temporary minions and fighters trapped in another dimension are excluded; Spirit and Divine Revival handle fallen allies. **Radiance heals all living, on-screen teammates**, including Divine itself, by the same charged amount per recipient (23 × charge power, capped at max HP). It does not revive fallen allies.
- **Divine:** fully invisible to other fighters at rest, including its shadow, glow and health bar; its owner sees an outline. Actions reveal a **30% opaque silhouette** while charging/holding a shield and for **450ms** after a strike or cast. Continuous movement reveals **10% opacity for 150ms after each full second**; stopping resets the cadence. Taking actual health damage reveals **10% opacity for 150ms**, then hides again; action visibility takes priority. Damage labels do not leave a lingering position marker. These opponent-visibility rules remain active across origin skill sets; the owner’s silhouette stays visible. Hidden fighters cannot be locked or selected by the AI, but physical hits and area effects can still connect.
- **AI:** Fire closes to burn-contact distance against vulnerable enemies. Light prioritizes healing and a teammate-safe Flash, maintains distance while supporting, and still strikes any enemy within melee range whenever healing or support does not take priority. It closes in with a health advantage of at least 15 HP. Fighters prioritize nearby threats to wounded allies, separate from teammates, avoid harmful floor effects and dodge incoming projectiles. They decline attacks when an ally is closer than the nearest visible rival, also check melee arcs and ability paths, and cancel unsafe wind-ups. When otherwise idle, they move to and attack random spaces within 65 units of a Divine's last seen location. Search attacks still check friendly-fire risk and can physically hit a hidden fighter; they never read its hidden live coordinates. Friendly fire remains enabled; a teammate can still move into an attack already in flight.

Demonic minions have **8–40 HP** and Apparition copies **1–33 HP**, depending on charge. Count, lifetime and inherited contact burn are unchanged.

**Reflect:** Mirror and its descendants return **40% of incoming ability damage**, take the remaining **60%**, and then apply each recipient's normal defenses. The original elemental matchup is calculated once before the split. Reflections cannot bounce repeatedly. Melee is not reflected. **Quicksand, Gravity x2, Flood, Heatwave and Magma never trigger Reflect**; damaging terrain applies its full damage before the recipient's normal defenses. Vog, Sabotage, Speed burst, Telekinesis, contact burn and venom also never reflect. Other direct elemental abilities still reflect.

Spirit and Divine AI now open and traverse paired portals to close distance, retreat or reach wounded allies. They choose clear destinations, preserve player placement and never deliberately close a gate on a traveller. Multi-Dimensional AI uses bounded teleports with the same vulnerable preparation as the player, avoiding occupied and hazardous destinations. AI decisions never track an invisible enemy's live coordinates.

Combat feedback uses animations instead of floating event text: summons and revived fighters flash, tokens fall with a shining glint, and healing, shields, dodges, interruptions and dimensional losses use contextual effects. Hidden Divine fighters remain concealed by these cues. Persistent control instructions, scores and match results remain readable in the HUD.

## Automatic fusion and passives

In team elimination and Deathmatch, only allied tokens are rendered. Free for All exposes all rival tokens; Capture the Flag disables tokens and fusion. Touching a compatible token within **27 world units** fuses automatically, heals 30 HP, blends colors and creates a shockwave that briefly pushes all other on-field fighters away, including allies. Level II gains a shine; level III gains a glow.

Ability-set tabs expose all accumulated origins and fused forms. Passive abilities are inherited and never require a button: Reflect, hard skin, contact burn/resistance, flight, venomous contact, Angel guard, Divine invisibility/status immunity and Multi-Dimensional teleportation, Lightning Shock and Invincible strength. Mirror exposes Rock shield and Healing directly on its fused tab.

Multi-Dimensional can prepare a teleport by tapping, even while an inherited ability set is selected. Each jump is limited to **180 world units**; farther taps mark a destination 180 units in that direction. A visible marker warns opponents during a **200ms vulnerable preparation** at the departure point. Movement pauses during preparation; damage can still hit or kill the fighter. Shock, knockback, death or portal entry cancels the pending jump. Repeated taps cannot replace or bypass a pending jump, and another jump can start immediately after arrival without a cooldown. An active portal-placement operation or a tap on the player’s portal takes priority over teleportation.

Multi-Dimensional has no Rift. Its **Teleport** reminder button explains arena taps and preparation; pressing it does not teleport, activate a mode or spend a cooldown. Teleport remains available across inherited ability sets.

## Spirit abilities

### Portals

Activate **Portals**, then tap two positions inside the arena. Each portal shows a **500ms opening warning** before it accepts travellers. Placement within **40 units of a living fighter or ghost**, including the owner, is rejected. The first portal can function alone once its warning ends. A pair works in both directions for all current mobile combat entities: fighters, summoned minions, ghosts, projectiles (including lasers), sonic waves, tokens and lingering ground effects. Static arena architecture is decorative and not a movable entity.

- Paired crossings take **180ms**. Tap either of your portals at any time to close it. Closing an entrance or exit while a fighter is crossing kills them. Closing a warning marker or a portal beneath a fighter who has not entered it does not kill that fighter. A normal paired-crossing death leaves a token.
- Entering a lone portal takes the entrant off-screen into another dimension. Move against the entry direction with the stick to retreat back out. AI fighters also know how to retreat.
- Once a second exit finishes its opening warning, it releases anyone still held by the first portal.
- Closing a lone portal permanently loses its trapped fighters and their tokens, including absorbed souls. These losses cannot be revived.
- Off-screen travellers do not collide or take damage. Projectile and hazard lifetimes pause until they emerge. A brief exit cooldown prevents instant portal loops.
- A remaining portal can be paired with a replacement using the Portals skill again. Portal positions must be at least 85 world units apart. Cancel placement without closing portals using the on-screen cancel control.

### Revival

Revival restores the **nearest recoverable fallen ally**, without a range limit, at the caster’s position with 60–84 HP depending on charge. It does not substitute self-healing when there is no fallen ally and consumes no cooldown on that failed use. Permanently lost souls and temporary minions cannot be revived.

An already absorbed ally can be revived: their elemental contribution is removed from its bearer or bearer token, preventing the same soul from existing both as a fused component and a living ally.

### Angel guard

A felled Spirit, or a fighter that has inherited Spirit, becomes a controllable ghost while living allies remain. Position the ghost between a rival and an ally to block the rival’s melee attack. Ghosts cannot attack or take normal damage, can move and use portals, and stop being ghosts when revived. They do not count as surviving fighters for victory conditions. Ranged abilities bypass the ghost’s melee guard.

## Development

Node.js 22.12+ and npm are required; development uses Node.js 24.

```sh
cd /workspace/MCV-Beatz
npm ci --cache /workspace/.npm-cache
npm run dev -- --port 5173
npm test
npm run test:browser
npm run build
```

Browser tests use `/usr/bin/chromium`; set `CHROMIUM_PATH` for another installed Chromium. The suite starts Vite if necessary. Tests cover flag pickup/return/capture, objective AI, timed scores, respawn fusion retention/reset, team wipes, Free for All sizes and tokens, combat timing, automatic lock/fusion, hidden enemy tokens, passives, randomized formats, damage tuning, portal entity transport, dimensional losses, revival, Angel guard and teleportation. Browser checks exercise landscape and rotated-portrait layouts, real multi-touch stick-and-charge input, portal hit mapping, ability switching, shield holding returning to setup, zero-cooldown dashes, level-III controls Divine opponent concealment and owner silhouette, both charging styles, illustrated guides and victory timing. These are Chromium mobile emulation checks; real iPhone Safari validation remains useful.

- `src/combat.js`: combat, AI, abilities, fusion and revival.
- `src/portals.js`: shared portal transport and dimensional state for all mobile entities.
- `src/render.js`: original pixel art, rocks, waves, beams, ghosts and portals.
- `src/characters.js`, `src/assets/`: directional origin/fusion sprites, running and attack animation, portraits and atlas anchors.
- `src/battle-effects.js`: terrain surfaces, immersion, reflection shields, paired weapon clashes and gravity distortion.
- `src/main.js`: analog input, pointer ownership, fullscreen fallback and HUD.
- `src/style.css`, `src/icons.js`: responsive interface and original icons.
- `test/*.test.js`, `test/browser/*.spec.js`: simulation and browser regressions.

## Publish updates

The `main` branch stores source; `gh-pages` stores the production build. Deployment is manual:

```sh
npm run deploy:pages
```

This tests, builds, adds `.nojekyll` and pushes a new publishing commit. It preserves the working branch, normal index and publishing history and never force-pushes. Commit and push source changes to `main` separately. GitHub Pages must use **Deploy from a branch → gh-pages → / (root)**. No service worker caches an old release; refresh Safari after a new deployment.

## Remaining scope from the original design

This release implements the requested mobile/combat adjustments. Earlier features still awaiting their own iterations include online multiplayer, final art, physical scenery and doors, Light’s sacrifice, progressive quicksand/rescue, simulated flood flow and swimming, rainbow aesthetics, arbitrary-object telekinesis and Gravity’s separate held flight ability. Several other active fused skills retain their first-pass behavior.
