import 'server-only';
import { cache } from 'react';
import { STOTRA_LIST_COLUMNS, type Stotra, type StotraListItem } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/server';

/** Published stotras for the library (no long texts). Empty if the table is not reachable yet. */
export const getStotraList = cache(async (): Promise<StotraListItem[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('stotras')
    .select(STOTRA_LIST_COLUMNS)
    .eq('is_published', true)
    .order('category')
    .order('sort_order')
    .order('title');
  if (error) {
    console.error('Could not load stotras', error.message);
    return [];
  }
  return (data ?? []) as StotraListItem[];
});

export const getStotraBySlug = cache(async (slug: string): Promise<Stotra | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('stotras').select('*').eq('slug', slug).eq('is_published', true).maybeSingle();
  if (error) {
    console.error('Could not load stotra', error.message);
    return null;
  }
  return (data as Stotra | null) ?? null;
});
