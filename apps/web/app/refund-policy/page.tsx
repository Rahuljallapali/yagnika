import { PolicyPage, policyMetadata } from '@/components/legal/PolicyPage';

export const generateMetadata = () => policyMetadata('refund');

export default function Page() {
  return <PolicyPage page="refund" href="/refund-policy" />;
}