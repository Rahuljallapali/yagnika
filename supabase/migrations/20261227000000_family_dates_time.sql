-- Family dates: keep the time of birth / passing (IST) that was entered with the English date,
-- so editing the entry shows it again. It only decides the tithi; reminders still go out in the
-- morning run.
alter table public.family_dates add column original_time time;
