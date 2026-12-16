-- =====================================================================================
-- Family dates: birthdays, Taddinam (yearly shraddha), wedding anniversaries… kept by the
-- lunar calendar. A row stores the lunar month (0 = Chaitra) and tithi (1..30, 15 = Purnima,
-- 30 = Amavasya); the apps work out the civil date each year (packages/shared/src/family-dates.ts).
-- `remind_days_before` / `reminders_on` drive the app-notification + email reminders.
-- =====================================================================================

create table public.family_dates (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 80),
  kind                text not null check (kind in ('BIRTHDAY', 'TADDINAM', 'ANNIVERSARY', 'OTHER')),
  lunar_month         smallint not null check (lunar_month between 0 and 11),
  tithi               smallint not null check (tithi between 1 and 30),
  -- The civil date it was taken from, if the user entered one (for reference only).
  original_date       date check (original_date >= date '1900-01-01'),
  note                text check (note is null or char_length(note) <= 200),
  remind_days_before  smallint not null default 1 check (remind_days_before between 0 and 7),
  reminders_on        boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index family_dates_user_idx on public.family_dates (user_id);

alter table public.family_dates enable row level security;
create policy family_dates_owner on public.family_dates for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.family_dates to authenticated;

-- At most 50 dates per person, and updated_at kept current.
create or replace function public.family_dates_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('family_dates:' || new.user_id::text));
    if (select count(*) from public.family_dates where user_id = new.user_id) >= 50 then
      raise exception 'FAMILY_DATES_FULL' using errcode = 'P0001';
    end if;
  else
    new.user_id := old.user_id;
  end if;
  new.name := btrim(new.name);
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.family_dates_guard() from public;

create trigger family_dates_guard
  before insert or update on public.family_dates
  for each row execute function public.family_dates_guard();
