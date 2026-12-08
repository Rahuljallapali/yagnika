import 'server-only';
import { cache } from 'react';
import type { Locale, PlatformSettings, Pooja, PoojaCategory, PoojaSamagri, SamagriItem } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/server';
import { PUBLIC_OFFER_SELECT } from '@/lib/offers';
import type { PublicOffer } from '@/components/offers/OfferCards';
import type { HelplineInfo } from '@/components/layout/Helpline';

export type PoojaWithCategory = Pooja & { pooja_categories: Pick<PoojaCategory, 'id' | 'slug' | 'name' | 'translations'> | null };
export type SamagriRow = PoojaSamagri & { samagri_items: SamagriItem };

export const getCategories = cache(async (): Promise<PoojaCategory[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('pooja_categories').select('*').order('sort_order').order('name');
  if (error) throw new Error(`Could not load categories: ${error.message}`);
  return (data ?? []) as PoojaCategory[];
});

/** Active catalogue (RLS also hides inactive poojas from non-admins). */
export const getActivePoojas = cache(async (): Promise<PoojaWithCategory[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('poojas')
    .select('*, pooja_categories(id, slug, name, translations)')
    .eq('is_active', true)
    .order('sort_order')
    .order('name');
  if (error) throw new Error(`Could not load poojas: ${error.message}`);
  return (data ?? []) as PoojaWithCategory[];
});

export const getPoojaBySlug = cache(async (slug: string): Promise<PoojaWithCategory | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('poojas')
    .select('*, pooja_categories(id, slug, name, translations)')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error(`Could not load pooja: ${error.message}`);
  return (data as PoojaWithCategory | null) ?? null;
});

export const getPoojaSamagri = cache(async (poojaId: string): Promise<SamagriRow[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('pooja_samagri_map')
    .select('*, samagri_items(*)')
    .eq('pooja_id', poojaId)
    .order('sort_order');
  if (error) throw new Error(`Could not load samagri: ${error.message}`);
  return ((data ?? []) as SamagriRow[]).filter((r) => r.samagri_items);
});

/** Everything the shop sells right now (available and priced), in catalog order. */
export const getSamagriCatalog = cache(async (): Promise<SamagriItem[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('samagri_items')
    .select('*')
    .eq('is_available', true)
    .gt('price', 0)
    .order('category')
    .order('sort_order')
    .order('name');
  if (error) throw new Error(`Could not load the Samagri catalog: ${error.message}`);
  return (data ?? []) as SamagriItem[];
});

/**
 * Offers the site may list ("Offers for you"). RLS returns live public offers to everyone (Admin sees
 * all — callers filter with offersFor()). Never throws: offers are decoration, not essential.
 */
export const getPublicOffers = cache(async (): Promise<PublicOffer[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('offers').select(PUBLIC_OFFER_SELECT).eq('is_public', true).eq('is_active', true).order('created_at', { ascending: false }).limit(50);
  if (error) return [];
  return (data ?? []) as PublicOffer[];
});

/** Yagnika's helpline for the active language, or null when none is configured. */
export async function getHelpline(locale: Locale): Promise<HelplineInfo | null> {
  try {
    const s = await getPlatformSettings();
    if (!s.helpline_phone) return null;
    return { phone: s.helpline_phone, whatsapp: s.helpline_whatsapp, hours: s.helpline_hours?.[locale]?.trim() || s.helpline_hours?.en?.trim() || null };
  } catch {
    return null;
  }
}

export const getPlatformSettings = cache(async (): Promise<PlatformSettings> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('platform_settings').select('*').eq('id', 1).single();
  if (error || !data) throw new Error(`Could not load platform settings: ${error?.message ?? 'missing row'}`);
  return data as PlatformSettings;
});
