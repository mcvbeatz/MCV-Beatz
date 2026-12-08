import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { PGlite } = await import(
  process.env.PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
const sql = (name) =>
  readFileSync(new URL(`../backend/${name}`, import.meta.url), "utf8");
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
await db.exec(sql("update-v058.sql"));
await db.exec(sql("social-rankings.sql"));
await db.exec(sql("social-rankings.sql"));
const ids = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
for (let i = 0; i < 3; i++)
  await db.query(`insert into auth.users values($1,$2)`, [
    ids[i],
    { username: ["Alice", "Bob", "Carol"][i] },
  ]);
async function user(i) {
  await db.exec(
    `reset role;set role authenticated;select set_config('request.jwt.claim.sub','${ids[i]}',false);`,
  );
}
async function action(a, name = null, id = null) {
  return (
    await db.query("select public.friend_action($1,$2,$3) as result", [
      a,
      name,
      id,
    ])
  ).rows[0].result;
}
await user(0);
await assert.rejects(() => action("request", "ALICE"), /yourself/);
let rows = await action("request", "bOB"),
  id = rows[0].id;
assert.equal(rows[0].status, "pending");
assert.equal((await action("request", "Bob")).length, 1);
await assert.rejects(() => action("accept", null, id), /recipient/);
await user(2);
await assert.rejects(() => action("accept", null, id), /unavailable/);
await assert.rejects(
  () =>
    db.query(
      `insert into public.friend_requests(requester,recipient,status) values($1,$2,'accepted')`,
      ids.slice(0, 2),
    ),
  /permission/,
);
await user(1);
assert.equal((await action("list"))[0].incoming, true);
await action("decline", null, id);
await user(0);
assert.equal((await action("list"))[0].status, "declined");
await assert.rejects(() => action("request", "Bob"), /wait/);
await db.exec(
  "reset role;update public.friend_requests set updated_at=now()-interval '2 minutes';",
);
await user(0);
await action("request", "Bob");
await action("cancel", null, id);
assert.equal((await action("list"))[0].status, "canceled");
await db.exec(
  "reset role;update public.friend_requests set updated_at=now()-interval '2 minutes';",
);
await user(1);
await action("request", "Alice");
await user(0);
await action("accept", null, id);
assert.equal((await action("list"))[0].status, "accepted");
await user(1);
await action("remove", null, id);
assert.equal((await action("list"))[0].status, "removed");
await assert.rejects(
  () =>
    db.query(
      "select public.record_match(gen_random_uuid(),'gridiron',999,0,'victory',180)",
    ),
  /permission/,
);
const match = (mode, n, obj = {}) => ({
  id: `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  mode,
  completed: true,
  practice: false,
  result: "victory",
  duration: 180,
  stats: { kills: 3, deaths: 1 },
  objectives: obj,
});
await assert.rejects(
  () =>
    db.query("select public.record_verified_match($1,$2)", [
      ids[1],
      match("gridiron", 1, { touchdowns: 2 }),
    ]),
  /permission/,
);
await db.exec(
  "reset role;grant usage on schema public to service_role;set role service_role;",
);
const send = (m) =>
  db.query("select public.record_verified_match($1,$2)", [ids[0], m]);
await send(match("gridiron", 1, { touchdowns: 2 }));
await send(match("gridiron", 1, { touchdowns: 200 }));
await send(match("turnpike", 2, { fastestLap: 40.123, laps: 3 }));
await send(match("turnpike", 3, { fastestLap: 45, laps: 3 }));
await send(match("zombies", 4));
await send({ ...match("zombies", 5), duration: 210 });
await send(match("gauntlet-team", 6));
await send(match("dungeon", 7));
await assert.rejects(
  () => send({ ...match("gridiron", 8), practice: true }),
  /Invalid/,
);
await assert.rejects(
  () => send(match("turnpike", 9, { fastestLap: 30, laps: 0 })),
  /lap/,
);
await db.query("select public.record_verified_match($1,$2)", [
  ids[1],
  match("turnpike", 10, { fastestLap: 35.456, laps: 1 }),
]);
await db.exec("reset role;set role anon;");
assert.deepEqual(
  (
    await db.query(
      "select username from public.leaderboard where fastest_lap>0 order by fastest_lap,username,user_id",
    )
  ).rows.map((r) => r.username),
  ["Bob", "Alice"],
);
const stats = (
  await db.query("select * from public.leaderboard where user_id=$1", [ids[0]])
).rows[0];
assert.equal(Number(stats.touchdowns), 2);
assert.equal(stats.fastest_lap, 40.123);
assert.equal(stats.zombie_survival, 210);
assert.equal(Number(stats.kills), 9);
assert.equal(Number(stats.deaths), 6);
assert.equal(Number(stats.wins), 6);
await assert.rejects(
  () => db.query("select * from public.friend_requests"),
  /permission/,
);
await assert.rejects(
  () => db.query("select * from public.verified_match_results"),
  /permission/,
);
await db.exec(
  "reset role;update public.social_limits set count=15,window_at=now() where user_id='" +
    ids[0] +
    "';",
);
await user(0);
await assert.rejects(() => action("request", "Bob"), /Too many requests/);
console.log(
  "PASS: migration rerun, request lifecycle, duplicates, self/outsider rejection, RLS, client-write revocation, authoritative idempotency, mode eligibility, personal-best ordering.",
);
await db.close();
