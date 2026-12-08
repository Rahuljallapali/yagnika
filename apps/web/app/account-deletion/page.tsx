import { PolicyPage, policyMetadata } from '@/components/legal/PolicyPage';

/** Public: how to delete an account (the URL Google Play asks for). */
export const generateMetadata = () => policyMetadata('deletion');

export default function Page() {
  return <PolicyPage page="deletion" href="/account-deletion" />;
}