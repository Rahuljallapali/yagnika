import { PolicyPage, policyMetadata } from '@/components/legal/PolicyPage';

export const generateMetadata = () => policyMetadata('privacy');

export default function Page() {
  return <PolicyPage page="privacy" href="/privacy" />;
}