import { requireRole } from '@/lib/auth';

export default async function PriestLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['PRIEST'], '/priest');
  return <>{children}</>;
}
