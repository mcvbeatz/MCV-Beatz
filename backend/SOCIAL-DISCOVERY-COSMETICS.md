# Friends, fusion discovery, visible cosmetics and verified rankings

This update is on the `social-discovery-rewards` working branch. Installing this
file does not deploy anything. The migration and application changes have **not**
been applied to the production Supabase project, Render service or GitHub Pages.

## What changes

- My Account opens Stats and offers Stats, Elemental Mastery, Achievements,
  Cosmetics and Friends. Account management and Favorite Elemental remain above
  the navigation. Overview is removed.
- Badges, frames, titles and decorations are retired from equipment and rendering.
  Their achievement and mastery unlock history remains in saved progression.
  Old equipped slots are ignored during save reconstruction. Existing halo IDs
  and ownership remain valid.
- New silver mastery halos (level 2), violet first-fusion and rose ten-win halos,
  and emerald/azure/violet melee-effect colors use existing progression. Every
  item lists its requirement and supports locked preview, equip and unequip.
- Profile, character-showcase and lobby previews draw the actual character atlas
  with the same `drawCosmeticAura` geometry, transparency and world scaling as
  battle. Existing halos are static ground ellipses; the preview does not invent
  a floating or animated effect. Melee previews show a representative frame of
  the real strike geometry, recolored using a reusable compositing canvas.
- Friends uses authenticated WebSockets plus durable Supabase relationships.
  Requests, acceptance, decline, cancellation and removal are authorized in SQL.
  Exact username search is case-insensitive. Emails and auth tokens are not sent
  to friends. Only an accepted friend can see presence or invite/join availability.
- Any human room participant can invite accepted friends through Players →
  Friends & Invitations. Selecting another signed-in human in the Players list
  offers player actions. Guests and AI do not have an account to befriend.
- Accepted invitations and Join Game use the existing room join/spectate path.
  Neither grants captain privileges nor overrides capacity, teams or match state.
- Mastery and Level II/III practice preselection hide undiscovered forms behind
  dark character silhouettes and `???`. Successful personal fusion events in
  completed eligible Play matches permanently discover forms. Practice starts,
  assigned forms and observing another fighter do not count. Start and selection
  handlers also validate discovery when disabled controls are manipulated.
- Public rankings add individual Gridiron touchdowns, fastest completed racing
  lap (seconds, lower first), and best completed Zombies run duration (seconds,
  higher first). Missing scores are excluded; ties use username then account ID.

## Artwork limitations

Outfit, skin, hair and weapon color groups are explicitly unavailable. The
approved Light sheets are flattened and contain similar gold/brown/white colors
in the weapon, hair, skin, embroidery and lighting. A whole-character hue filter
would change unrelated regions. No such filter or replacement atlas is used.

To enable these groups accurately, supply reviewed, aligned region masks for
every affected atlas frame: outfit fabric/armor, exposed skin, hair and weapon
surfaces as separate alpha masks. Masks must exclude eyes, outlines, transparency,
magical projectiles and highlights that should retain their original color. The
approved source sheets and animation metadata remain unchanged. The current
attack colors affect the separately drawn melee trail only; gold effects baked
into the approved sprite artwork retain their approved color. Spell/projectile
colors are unchanged.

## Persistence, history and trust

Fusion discovery is rebuilt from the existing immutable progression match journal:
`forms[form].fusions > 0`, emitted by `trackFusion` for the acting fighter. The old
`fusionForms` field tracked participation and is **not** treated as discovery.
Mastery XP, records and achievements are not reset. Accounts and guest saves stay
separate. No new progression schema or guest-to-account merge is introduced.
If older installations have lost the detailed journal, creation cannot be inferred
from mastery XP or `fusionForms`; the next valid creation discovers that form.

Private progression and cosmetic unlocks retain the game's existing client-side
trust model, including offline Play. They are not advertised as cheat-proof.
Normal combat, AI fusion and assigned enemy forms are never discovery-gated.
The practice gate protects application selections, not against someone modifying
and running their own copy of this JavaScript game.

Public leaderboard writes are different: browsers no longer call `record_match`.
That RPC is revoked for public/anon/authenticated roles by the new migration.
Only the Render server's service-role credential may call `record_verified_match`.
The server constructs each receipt from its authoritative actor statistics at
match completion, never from a submitted client score. Guests, spectators and
players disconnected before completion (whose actor can be taken over by AI)
are excluded. Rejoining still works, but that interrupted run does not earn a
public ranking. The next uninterrupted run can qualify.

Offline Play still earns private stats/mastery, but cannot submit verified public
scores. Existing public totals are preserved as legacy data; they were previously
client-submitted and cannot retrospectively be certified. New ranking values start
empty: there is no fabricated backfill from unverified private journals. Overall
exclusions remain unchanged: Dungeon/Zombies eliminations are excluded; both wave
modes exclude all overall counters. Their dedicated mode records remain intact.

Receipts have stable per-player match IDs, an idempotent database primary key and
a disk-backed retry outbox. A successful database write followed by a lost HTTP
response is safe to retry. The server retries every five seconds. Disk write
failure retains the in-memory queue; process loss can then lose unsent receipts.
**Render Free has ephemeral storage**: process restart on the same filesystem can
recover pending receipts, but service replacement/redeployment can discard them.
A persistent disk is needed for a durable `RESULT_OUTBOX_PATH`. Do not claim
exactly-once durable delivery during infrastructure loss on the free tier.

Friends relationships survive server restarts. Invitations are intentionally
short-lived (two minutes) and expire on a server restart. Presence counts all
current authenticated social/game connections; closing one tab does not mark a
second tab offline. WebSocket ping/pong removes stale connections in roughly
20–40 seconds. Client presence lists refresh every 15 seconds. Expired credentials
reconnect using the refreshed account session. Multiple social tabs are supported;
the existing one-active-game-connection-per-account rule is unchanged.
SQL limits friend mutations to 15 per minute per account; the room service also
limits social mutations/invitations to 30 per minute and limits total social peers.

## Deployment order (after approval)

1. **Supabase first.** Open the Supabase dashboard → your project → **SQL Editor**
   → **New query**. Existing installations should already have
   `backend/update-v058.sql`. For a new project, run that file first. Then paste
   the entire `backend/social-rankings.sql` into a new query and click **Run**.
   It is transactional, non-destructive and safe to rerun. Do not rerun an older
   account migration afterward: it could re-enable the old browser score RPC.
2. In **Table Editor**, confirm `friend_requests`, `social_limits` and
   `verified_match_results` exist. Confirm `player_stats` includes `touchdowns`,
   `fastest_lap` and `zombie_survival`. The last two initially contain nulls.
   Anonymous clients must not be able to write these tables or invoke the ranked
   writer. No authentication redirect/Site URL changes are needed.
3. **Render second.** Dashboard → the multiplayer web service → **Environment**.
   Keep `SUPABASE_URL` as the project root (without `/rest/v1/`) and keep the
   existing `SUPABASE_PUBLISHABLE_KEY`. Add `SUPABASE_SERVICE_ROLE_KEY`, using
   the server-only service-role JWT from Supabase Project Settings → API Keys →
   Legacy API Keys. Never put it in GitHub, browser configuration, a Vite variable,
   screenshots or chat. Existing `ALLOWED_ORIGINS` stays unchanged.
4. Optionally set `RESULT_OUTBOX_PATH` to a path on an attached persistent disk.
   The default is `/tmp/fusion-verified-results.json`, with the Free-tier limitation
   above. Deploy the reviewed commit using Render → **Manual Deploy** →
   **Deploy latest commit** after it has been merged to the configured branch.
5. Open `https://mcv-beatz.onrender.com/health`. Expect `ok: true`,
   `protocolVersion: 4`, `snapshotCodec: "json-delta-v1"`,
   `socialFeatures: "friends-v1"`, and `verifiedRankings: true`.
   These fields confirm server configuration, not database migration health.
   Confirm a real request and a completed online match as described below.
6. **GitHub Pages last.** Publish the built client using the repository's existing
   Pages workflow (`npm run deploy:pages` runs checks/build and publishes the
   generated site). Both new client and new server are required for Friends.
   Gameplay protocol 4, delta snapshots, prediction and the lobby protocol remain
   compatible; older clients can still play but cannot use Friends or submit
   legacy browser totals. Old badge/frame/title equipment is ignored.

Do not expose the service-role key to the browser to fix a configuration error.
If the database is unavailable, Friends shows an error with refresh/retry; gameplay
and local private progression remain available. Public receipts retry server-side.
The existing public ranking tabs query only their original columns, so they keep
working during a staged database upgrade. New ranking tabs require the migration.

## Checking on iPhone

1. After publication, reopen Safari and reload Fusion Throwdown. Sign in and open
   **My Account**. Stats should open, with Friends available and no Overview tab.
2. Open Cosmetics → Auras & Halos. Preview a locked halo, then an owned halo.
   Compare the actual character with and without the effect; locked Equip stays
   disabled. Equip/unequip an owned effect and check the lobby and a battle.
   Repeat in portrait and landscape. Outfit/skin/hair/weapon groups should clearly
   explain that accurate masks are still needed.
3. With two different signed-in accounts, send an exact-username request, accept it
   on the other device and refresh Friends. Open a lobby, invite the friend through
   Players, and accept the invitation. Test an invite from a non-captain too.
   An active match should use existing spectator admission, not insert a fighter.
4. Create a previously undiscovered fusion in normal Play and finish the match.
   Its mastery entry and fused-practice selection should now reveal it. Reload and
   sign out/in to check persistence. An assigned/practice form alone must not unlock.
5. Complete an uninterrupted online Gridiron match with a personal touchdown, a
   racing match with a completed lap, and a Zombies run. Allow a few seconds for
   server persistence, then check the appropriate leaderboard tabs. Offline or
   practice results must not alter those public metrics.

## Verification and changed areas

Automated checks cover migration reruns and SQL authorization, friend lifecycle,
request duplication and limits, private-table RLS, revoked browser score writes,
authoritative receipt idempotency, ranking order, existing overall exclusions,
reconnection/multiple social sockets, invitation capacity races, discovery history,
retired unlock migration, equipment and actual shared halo geometry. Browser tests
exercise two signed-in clients plus a guest captain using real WebSockets; their
friend RPC uses a fixture, while the actual migration runs separately in PGlite's
PostgreSQL engine. This is not a claim of testing the production Supabase project.

Implementation files:

- `server/social.js`, `src/friends.js`: relationship transport, presence, invites/UI.
- `server/verified-results.js`, `server/index.js`, `src/lobby-room.js`: authoritative
  completion receipts, retry storage, authenticated social connections.
- `backend/social-rankings.sql`: schema, RLS, friend RPC, service-only ranking writer.
- `src/fusion-discovery.js`, `src/progression.js`, `src/progression-storage.js`:
  discovery reconstruction and safe reward migration.
- `src/rewards.js`, `src/cosmetic-effects.js`, `src/characters.js`, `src/render.js`:
  available rewards and shared effect rendering with the original sprite atlas.
- `src/progression-ui.js`, `src/progression.css`, `src/app-shell.js`, `src/account.js`,
  `src/main.js`, `src/lobby-ui.js`, `src/lobby-element-picker.js`: integrated account,
  practice, preview, lobby and leaderboard navigation.
- `scripts/test-social-database.mjs`, `test/social-update.test.js`,
  `test/browser/social-update.spec.js` and updated existing regression tests.

Run `npm test`, `npm run build`, and the relevant Playwright suites. To run the
standalone SQL check without adding a game dependency:

```sh
npm install --prefix /tmp/fusion-db-test @electric-sql/pglite
PGLITE_MODULE=/tmp/fusion-db-test/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-social-database.mjs
```

## Final local verification

On December 8, 2026, all 591 unit tests and the production build passed. The broad
47-test browser regression suite passed; affected UI suites were rerun after
preview and silhouette refinements (15, 10 and 2 tests, all passing; overlapping
coverage). The real PostgreSQL-engine migration checks also passed. Approved
Light artwork, multiplayer prediction and existing lobby/results behavior were
included in the regression runs. No live database or server was changed.

[Actual screenshots and verification details](../docs/review/social-update/README.md)
are committed with this update. Physical iPhone/Safari verification remains a
manual check after an approved preview or deployment. The server retry queue also
rotates rejected receipts so a deleted account cannot block other players' writes.
