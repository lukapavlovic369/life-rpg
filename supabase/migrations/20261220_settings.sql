-- Beyond Leveling settings backend. Review and apply to the existing Supabase project.
-- No data is deleted when this migration runs. The FK change makes a future
-- intentional Auth account deletion remove that user's progress and feedback.
begin;
do $$
declare
  profile_id_attnum smallint;
  user_id_attnum smallint;
  fk record;
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected public.profiles; inspect the current database before applying.';
  end if;
  select attnum into profile_id_attnum from pg_attribute
    where attrelid='public.profiles'::regclass and attname='id' and not attisdropped;
  select attnum into user_id_attnum from pg_attribute
    where attrelid='auth.users'::regclass and attname='id' and not attisdropped;
  if profile_id_attnum is null or user_id_attnum is null then
    raise exception 'Missing profiles.id or auth.users.id.';
  end if;
  if exists (select 1 from public.profiles p where not exists (select 1 from auth.users u where u.id=p.id)) then
    raise exception 'Orphan profiles found. Review them manually; no rows have been removed.';
  end if;
  for fk in
    select conname, confdeltype from pg_constraint
    where contype='f' and conrelid='public.profiles'::regclass and confrelid='auth.users'::regclass
      and conkey=array[profile_id_attnum] and confkey=array[user_id_attnum]
  loop
    if fk.confdeltype <> 'c' then
      execute format('alter table public.profiles drop constraint %I',fk.conname);
    end if;
  end loop;
  if not exists (
    select 1 from pg_constraint where contype='f' and conrelid='public.profiles'::regclass and confrelid='auth.users'::regclass
      and conkey=array[profile_id_attnum] and confkey=array[user_id_attnum] and confdeltype='c'
  ) then
    alter table public.profiles add constraint bl_profiles_auth_user_fk foreign key(id) references auth.users(id) on delete cascade;
  end if;
end $$;

create table if not exists public.player_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bug','suggestion')),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  app_version text not null default '' check (char_length(app_version)<=80),
  created_at timestamptz not null default now()
);
create index if not exists player_feedback_user_date on public.player_feedback(user_id,created_at desc);
alter table public.player_feedback enable row level security;
revoke all on public.player_feedback from public, anon, authenticated;
grant select on public.player_feedback to service_role;
-- Tickets are visible to the project operator in the Supabase dashboard, not to other players.
-- SECURITY DEFINER owns this limited insert; the caller cannot supply another user's ID.
create or replace function public.submit_player_feedback(p_kind text,p_message text,p_app_version text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid := auth.uid(); ticket uuid;
begin
  if uid is null or not exists(select 1 from auth.users where id=uid) then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_kind is null or p_kind not in ('bug','suggestion') or p_message is null or char_length(btrim(p_message)) not between 1 and 2000 then
    raise exception 'Invalid feedback';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
  if (select count(*) from public.player_feedback where user_id=uid and created_at>=now()-interval '1 day')>=10 then
    raise exception 'Daily feedback limit reached';
  end if;
  insert into public.player_feedback(user_id,kind,message,app_version)
    values (uid,p_kind,btrim(p_message),left(coalesce(p_app_version,''),80)) returning id into ticket;
  return ticket;
end;
$$;
revoke all on function public.submit_player_feedback(text,text,text) from public,anon,authenticated;
grant execute on function public.submit_player_feedback(text,text,text) to authenticated;
-- Only the trusted deletion function can check this prerequisite.
create or replace function public.bl_account_deletion_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from pg_catalog.pg_constraint c 
    join pg_catalog.pg_attribute p on p.attrelid=c.conrelid and p.attname='id'
    join pg_catalog.pg_attribute a on a.attrelid=c.confrelid and a.attname='id'
    where c.contype='f' and c.conrelid='public.profiles'::regclass
      and c.confrelid='auth.users'::regclass and c.confdeltype='c'
      and c.conkey=array[p.attnum] and c.confkey=array[a.attnum]
  );
$$;
revoke all on function public.bl_account_deletion_ready() from public,anon,authenticated;
grant execute on function public.bl_account_deletion_ready() to service_role;
commit;
