import { PolicyPage, policyMetadata } from '@/components/legal/PolicyPage';

export const generateMetadata = () => policyMetadata('terms');

export default function Page() {
  return <PolicyPage page="terms" href="/terms" />;
}