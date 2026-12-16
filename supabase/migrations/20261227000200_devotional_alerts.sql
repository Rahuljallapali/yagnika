-- Vratam / tithi reminders: which days a devotee wants a note about the morning before
-- (see DEVOTIONAL_ALERTS in packages/shared/src/devotional-alerts.ts). Festivals stay on festival_push.
alter table public.profiles
  add column devotional_alerts text[] not null
    default '{EKADASHI,PURNIMA,AMAVASYA,SHIVARATRI,MAHALAYA,SPECIAL}'
    check (devotional_alerts <@ array['EKADASHI','PURNIMA','AMAVASYA','PRADOSHAM','SANKASHTI','SHIVARATRI','MAHALAYA','SPECIAL']::text[]);
grant update (devotional_alerts) on public.profiles to authenticated;
