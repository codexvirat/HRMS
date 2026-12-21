import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { BillingScreen } from '@/features/pos/components/billing-screen';

/**
 * Fast counter billing. Deliberately takes no server data: the screen reads
 * the menu and its bills from IndexedDB so that, once opened online, the
 * page (served from the service worker cache) keeps billing offline.
 */
export default async function BillingPage() {
  await requireActiveOrganizationId();
  return <BillingScreen />;
}
