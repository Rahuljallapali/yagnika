import type { Metadata } from 'next';
import type { Stotra } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { StotraAdmin } from './StotraAdmin';

export const metadata: Metadata = { title: 'Manage stotras' };

export default async function AdminStotrasPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/stotras');
  const { data, error } = await supabase.from('stotras').select('*').order('category').order('sort_order').order('title');
  if (error) throw new Error(`Could not load stotras: ${error.message}`);
  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Stotras & mantras"
        subtitle="Slokas, Veda mantras, stotrams, kathas, ashtottarams, sahasranamams and moola mantras. Only published texts are shown in the app and website. Mark a text “Verified” once a Pandit has proof-read it."
      />
      <StotraAdmin stotras={(data ?? []) as Stotra[]} />
    </div>
  );
}
