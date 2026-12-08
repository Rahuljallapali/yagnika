import { PolicyPage, policyMetadata } from '@/components/legal/PolicyPage';

export const generateMetadata = () => policyMetadata('shipping');

export default function Page() {
  return <PolicyPage page="shipping" href="/shipping-policy" />;
}