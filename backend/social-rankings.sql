-- Run AFTER update-v058.sql. Non-destructive; safe to rerun.
begin;
create table if not exists public.friend_requests (
 id uuid primary key default gen_random_uuid(),
 requester uuid not null references public.profiles(id) on delete cascade,
 recipient uuid not null references public.profiles(id) on delete cascade,
 status text not null check(status in ('pending','accepted','declined','canceled','removed')),
 updated_at timestamptz not null default now(), check(requester<>recipient)
);
create unique index if not exists friend_pair on public.friend_requests(least(requester,recipient),greatest(requester,recipient));
create index if not exists friend_incoming on public.friend_requests(recipient,status);
create index if not exists friend_outgoing on public.friend_requests(requester,status);
create table if not exists public.social_limits(user_id uuid primary key references auth.users(id) on delete cascade, window_at timestamptz not null, count integer not null);
alter table public.friend_requests enable row level security;
alter table public.social_limits enable row level security;
revoke all on public.friend_requests,public.social_limits from public,anon,authenticated;
grant select on public.friend_requests to authenticated;
drop policy if exists "Own relationships" on public.friend_requests;
create policy "Own relationships" on public.friend_requests for select to authenticated using(auth.uid() in (requester,recipient));
create or replace function public.friend_action(p_action text,p_username text default null,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; row public.friend_requests; n integer;
begin
 if me is null then raise exception 'Sign in required'; end if;
 if p_action <> 'list' then
  insert into public.social_limits values(me,now(),1) on conflict(user_id) do update
  set count=case when public.social_limits.window_at<now()-interval '1 minute' then 1 else public.social_limits.count+1 end,
      window_at=case when public.social_limits.window_at<now()-interval '1 minute' then now() else public.social_limits.window_at end
  returning count into n;
  if n>15 then raise exception 'Too many requests. Try again in a minute.'; end if;
 end if;
 if p_action='request' then
  select id into target from public.profiles where lower(username)=lower(trim(p_username));
  if target is null then raise exception 'Username not found'; end if;
  if target=me then raise exception 'You cannot add yourself'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me,target)::text||greatest(me,target)::text,0));
  select * into row from public.friend_requests where least(requester,recipient)=least(me,target) and greatest(requester,recipient)=greatest(me,target) for update;
  if row.id is null then
   insert into public.friend_requests(requester,recipient,status) values(me,target,'pending');
  elsif row.status not in ('pending','accepted') then
   if row.updated_at>now()-interval '1 minute' then raise exception 'Please wait before requesting again'; end if;
   update public.friend_requests set requester=me,recipient=target,status='pending',updated_at=now() where id=row.id;
  end if;
 elsif p_action in ('accept','decline','cancel','remove') then
  select * into row from public.friend_requests where id=p_request and me in (requester,recipient) for update;
  if row.id is null then raise exception 'Request unavailable'; end if;
  if p_action in ('accept','decline') and (row.recipient<>me or row.status<>'pending') then raise exception 'Only the recipient may answer a pending request'; end if;
  if p_action='cancel' and (row.requester<>me or row.status<>'pending') then raise exception 'Only the sender may cancel'; end if;
  if p_action='remove' and row.status<>'accepted' then raise exception 'Not friends'; end if;
  update public.friend_requests set status=case p_action when 'accept' then 'accepted' when 'decline' then 'declined' when 'cancel' then 'canceled' else 'removed' end,updated_at=now() where id=row.id;
 elsif p_action<>'list' then raise exception 'Unknown friend action'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'userId',p.id,'username',p.username,'incoming',r.recipient=me,'status',r.status) order by lower(p.username),p.id)
  from public.friend_requests r join public.profiles p on p.id=case when r.requester=me then r.recipient else r.requester end where me in (r.requester,r.recipient)), '[]'::jsonb);
end; $$;
revoke all on function public.friend_action(text,text,uuid) from public,anon;
grant execute on function public.friend_action(text,text,uuid) to authenticated;

alter table public.player_stats add column if not exists touchdowns bigint not null default 0;
alter table public.player_stats add column if not exists fastest_lap double precision;
alter table public.player_stats add column if not exists zombie_survival double precision;
create index if not exists rank_touchdowns on public.player_stats(touchdowns desc,user_id) where touchdowns>0;
create index if not exists rank_fastest_lap on public.player_stats(fastest_lap,user_id) where fastest_lap>0;
create index if not exists rank_zombie_survival on public.player_stats(zombie_survival desc,user_id) where zombie_survival>0;
create table if not exists public.verified_match_results (
 user_id uuid not null references public.profiles(id) on delete cascade,
 match_id uuid not null, payload jsonb not null, received_at timestamptz not null default now(), primary key(user_id,match_id)
);
alter table public.verified_match_results enable row level security;
revoke all on public.verified_match_results from public,anon,authenticated;
grant select on public.verified_match_results to authenticated;
drop policy if exists "Own verified matches" on public.verified_match_results;
create policy "Own verified matches" on public.verified_match_results for select to authenticated using(auth.uid()=user_id);
-- Retain previous public totals, but close the historical client-write endpoint.
revoke execute on function public.record_match(uuid,text,integer,integer,text,integer) from public,anon,authenticated;
create or replace function public.record_verified_match(p_user uuid,p_match jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare mode text:=p_match->>'mode'; result text:=p_match->>'result'; duration double precision:=(p_match->>'duration')::double precision;
 k integer:=(p_match#>>'{stats,kills}')::integer; d integer:=(p_match#>>'{stats,deaths}')::integer;
 td integer:=coalesce((p_match#>>'{objectives,touchdowns}')::integer,0); lap double precision:=(p_match#>>'{objectives,fastestLap}')::double precision;
 inserted integer; excluded boolean:=mode in ('dungeon','zombies','gauntlet','gauntlet-team');
 excluded_match boolean:=mode in ('gauntlet','gauntlet-team');
begin
 if (p_match->>'completed'='true' and p_match->>'practice'='false' and mode in ('gridiron','turnpike','zombies','dungeon','boss','ctf','gauntlet','gauntlet-team','roulette','ffa','tdm','war','rush','corruption') and result in ('victory','defeat','draw') and duration between 0 and 10800 and k between 0 and 100000 and d between 0 and 10000 and td between 0 and 1000) is not true then raise exception 'Invalid authoritative result'; end if;
 if lap is not null and (mode<>'turnpike' or lap<=0 or lap>duration or coalesce((p_match#>>'{objectives,laps}')::integer,0)<1) then raise exception 'Invalid completed lap'; end if;
 insert into public.verified_match_results(user_id,match_id,payload) values(p_user,(p_match->>'id')::uuid,p_match) on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 then return; end if;
 -- A match may already have reached the legacy endpoint during a rolling upgrade.
 insert into public.match_results(match_id,user_id,mode,kills,deaths,result,duration,overall_kills_excluded,overall_match_excluded)
 values((p_match->>'id')::uuid,p_user,mode,k,d,result,floor(duration)::integer,excluded,excluded_match) on conflict do nothing;
 get diagnostics inserted=row_count;
 update public.player_stats set
 kills=kills+case when inserted=1 and not excluded then k else 0 end,
 deaths=deaths+case when inserted=1 and not excluded_match then d else 0 end,
 wins=wins+case when inserted=1 and not excluded_match and result='victory' then 1 else 0 end,
 losses=losses+case when inserted=1 and not excluded_match and result='defeat' then 1 else 0 end,
 touchdowns=touchdowns+case when mode='gridiron' then td else 0 end,
 fastest_lap=case when mode='turnpike' and lap>0 then least(fastest_lap,lap) else fastest_lap end,
 zombie_survival=case when mode='zombies' then greatest(zombie_survival,duration) else zombie_survival end where user_id=p_user;
end; $$;
revoke all on function public.record_verified_match(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_verified_match(uuid,jsonb) to service_role;
create or replace view public.leaderboard with (security_invoker=true) as
 select p.id as user_id,p.username,s.kills,s.deaths,s.wins,s.losses,
 round(s.kills::numeric/greatest(s.deaths,1),2) as kd_ratio,s.touchdowns,s.fastest_lap,s.zombie_survival
 from public.profiles p join public.player_stats s on s.user_id=p.id;
grant select on public.leaderboard to anon,authenticated;
commit;
