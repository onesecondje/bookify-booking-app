import 'server-only';
import { getApiOrigin } from '@/shared/api-config';
import { isUuid } from '@/shared/validation/uuid';

export function getCatalogueConfig(
  businessId = process.env.BOOKIFY_BUSINESS_ID ?? '10000000-0000-4000-8000-000000000001',
) {
  if (!isUuid(businessId)) {
    throw new Error('Invalid business configuration.');
  }
  return { apiOrigin: getApiOrigin(), businessId };
}
