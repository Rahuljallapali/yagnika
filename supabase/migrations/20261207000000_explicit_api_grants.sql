-- =====================================================================================
-- Explicit table grants for the Data API (PostgREST).
-- New Supabase projects no longer apply default table privileges to anon/authenticated, so
-- every table the apps read or write is granted explicitly here. Row Level Security still
-- decides WHICH rows each user can touch; these grants only decide which operations exist.
-- Writes to bookings, priests, payments, reviews, OTPs etc. remain RPC-only (no grants).
-- =====================================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Public catalog (also readable when signed out)
grant select on public.platform_settings, public.pooja_categories, public.poojas, public.samagri_items,
  public.pooja_samagri_map, public.reviews, public.priest_directory
  to anon, authenticated;

-- Signed-in reads (RLS limits rows to the owner / assigned priest / admin)
grant select on public.profiles, public.priests, public.addresses, public.bookings, public.booking_private,
  public.booking_otps, public.lead_pings, public.payments, public.messages
  to authenticated;

-- Signed-in writes allowed by RLS policies
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;
grant insert, update, delete on public.addresses to authenticated;
grant insert on public.messages to authenticated;

-- Admin-managed catalog (RLS policies restrict these to role = ADMIN)
grant insert, update, delete on public.pooja_categories, public.poojas, public.samagri_items, public.pooja_samagri_map
  to authenticated;
grant update on public.platform_settings to authenticated;

-- Service role (Edge Functions) needs full access
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
