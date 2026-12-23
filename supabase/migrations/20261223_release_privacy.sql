-- Review against the existing production schema before running.
-- Install only after the new web bundle using bl_public_leaderboard is available.
-- No player records or existing XP are deleted or changed.
begin;

-- Keep the existing permissive policies, while ensuring a permissive policy
-- cannot expose a second player's private profile to authenticated/anonymous clients.
alter table public.profiles enable row level security;
drop policy if exists bl_release_owner_select on public.profiles;
create policy bl_release_owner_select on public.profiles
  as restrictive for select to authenticated, anon
  using ((select auth.uid()) = id);
drop policy if exists bl_release_owner_update on public.profiles;
create policy bl_release_owner_update on public.profiles
  as restrictive for update to authenticated, anon
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
drop policy if exists bl_release_owner_insert on public.profiles;
create policy bl_release_owner_insert on public.profiles
  as restrictive for insert to authenticated, anon
  with check ((select auth.uid()) = id);
drop policy if exists bl_release_owner_delete on public.profiles;
create policy bl_release_owner_delete on public.profiles
  as restrictive for delete to authenticated, anon
  using ((select auth.uid()) = id);

-- Only published leaderboard fields. Never expose email, private stats,
-- profile_state, preferences or task history through this endpoint.
create or replace function public.bl_public_leaderboard()
returns table(id uuid, username text, player_name text, display_name text, level double precision, xp double precision, role text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.username::text, p.player_name::text, p.display_name::text,
         p.level::double precision, p.xp::double precision, p.role::text
    from public.profiles p
    where (select auth.uid()) is not null
    order by p.level desc nulls last, p.xp desc nulls last, p.id
    limit 100;
$$;
revoke all on function public.bl_public_leaderboard() from public, anon, authenticated;
grant execute on function public.bl_public_leaderboard() to authenticated;

-- Keep premium/admin privileges under trusted server control rather than
-- permitting the authenticated browser to self-upgrade its database row.
create or replace function public.bl_protect_profile_entitlements()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.role := 'player';
      new.is_premium := false;
    else
      new.role := old.role;
      new.is_premium := old.is_premium;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.bl_protect_profile_entitlements() from public, anon, authenticated;
drop trigger if exists bl_release_protect_entitlements on public.profiles;
create trigger bl_release_protect_entitlements before insert or update on public.profiles
for each row execute function public.bl_protect_profile_entitlements();

commit;
