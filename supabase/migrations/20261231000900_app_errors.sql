-- =====================================================================================
-- Error log
--
-- The website (browser and server) and the app report unexpected errors here. Repeats of the
-- same error are grouped (count, last seen). Admins see them on Admin → Errors and mark them
-- fixed; a fixed error that happens again reopens. Kept for 30 days after it was last seen.
-- =====================================================================================

create table public.app_errors (
  id             uuid primary key default gen_random_uuid(),
  fingerprint    text not null unique,
  source         text not null check (source in ('web', 'app', 'server')),
  message        text not null,
  stack          text,
  url            text,
  user_id        uuid references public.profiles (id) on delete set null,
  release        text,
  user_agent     text,
  count          integer not null default 1,
  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  resolved_at    timestamptz
);
create index app_errors_last_idx on public.app_errors (last_seen_at desc);
alter table public.app_errors enable row level security;
create policy app_errors_admin_read on public.app_errors for select to authenticated using (public.is_admin());
grant select on public.app_errors to authenticated;

-- Anyone may report (errors happen before sign-in too). Grouped by source + message + the top
-- of the stack; at most 300 new groups an hour so a flood can't fill the table.
create or replace function public.log_app_error(
  p_source     text,
  p_message    text,
  p_stack      text default null,
  p_url        text default null,
  p_release    text default null,
  p_user_agent text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_src text := case when p_source in ('web', 'app', 'server') then p_source else 'web' end;
  v_msg text := left(trim(coalesce(p_message, '')), 500);
  v_fp text;
begin
  if v_msg = '' then return; end if;
  v_fp := md5(v_src || '|' || v_msg || '|' || coalesce(left(p_stack, 300), ''));
  update public.app_errors
     set count = count + 1, last_seen_at = now(), resolved_at = null,
         url = coalesce(left(p_url, 500), url), user_id = coalesce(auth.uid(), user_id),
         release = coalesce(left(p_release, 100), release)
   where fingerprint = v_fp;
  if found then return; end if;
  if (select count(*) from public.app_errors where first_seen_at > now() - interval '1 hour') >= 300 then return; end if;
  insert into public.app_errors (fingerprint, source, message, stack, url, user_id, release, user_agent)
  values (v_fp, v_src, v_msg, left(p_stack, 4000), left(p_url, 500), auth.uid(), left(p_release, 100), left(p_user_agent, 300))
  on conflict (fingerprint) do update set count = public.app_errors.count + 1, last_seen_at = now();
end $$;
grant execute on function public.log_app_error(text, text, text, text, text, text) to anon, authenticated, service_role;

create or replace function public.admin_set_error_resolved(p_id uuid, p_resolved boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.app_errors set resolved_at = case when p_resolved then now() end where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;
revoke execute on function public.admin_set_error_resolved(uuid, boolean) from anon;
grant execute on function public.admin_set_error_resolved(uuid, boolean) to authenticated;

select cron.schedule('yagnika-app-errors-cleanup', '20 21 * * *',
  $$ delete from public.app_errors where last_seen_at < now() - interval '30 days' $$);
