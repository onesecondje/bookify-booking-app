import 'server-only';
import { getOwnerSession } from './owner-session';
import { getApiOrigin } from '@/shared/api-config';

export async function businessApiRequest(
  resource: 'bookings' | 'schedule' | 'manage/services' | 'manage/specialists',
) {
  const session = await getOwnerSession();
  if (!session?.business) {
    throw new Error('A signed-in business owner is required.');
  }
  const businessId = session.business.id;

  return {
    businessId,
    url: new URL(`/api/businesses/${businessId}/${resource}`, getApiOrigin()),
    options: {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    } satisfies RequestInit,
  };
}
