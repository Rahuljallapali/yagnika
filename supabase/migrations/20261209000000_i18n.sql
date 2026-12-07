-- =====================================================================================
-- Multi-language content (English base + Telugu + Hindi)
--
-- English stays in the existing columns. Other languages live in a `translations` jsonb:
--   pooja_categories.translations = {"te": {"name": "...", "description": "..."}, "hi": {...}}
--   poojas.translations           = {"te": {"name", "deity", "short_description", "description",
--                                           "significance", "occasions": [..]}, "hi": {...}}
--   samagri_items.translations    = {"te": {"name": "...", "pack_label": "..."}, "hi": {...}}
-- Missing keys fall back to English (see packages/shared/src/i18n.ts → localized()).
-- =====================================================================================

alter table public.pooja_categories
  add column translations jsonb not null default '{}'::jsonb check (jsonb_typeof(translations) = 'object');

alter table public.poojas
  add column translations jsonb not null default '{}'::jsonb check (jsonb_typeof(translations) = 'object');

alter table public.samagri_items
  add column translations jsonb not null default '{}'::jsonb check (jsonb_typeof(translations) = 'object');

-- Remembered UI language (also used later for emails / SMS)
alter table public.profiles
  add column preferred_language text not null default 'en' check (preferred_language in ('en', 'te', 'hi'));

grant update (preferred_language) on public.profiles to authenticated;
