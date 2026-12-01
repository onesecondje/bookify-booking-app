import 'server-only';
import { getCatalogueConfig } from '@/shared/booking/catalogue-config';
import type { BusinessProfile } from './types/business-profile.types';

export async function getBusinessProfile(
  publicBusinessId?: string,
): Promise<BusinessProfile | null> {
  try {
    const { apiOrigin, businessId } = getCatalogueConfig(publicBusinessId);
    const response = await fetch(new URL(`/api/businesses/${businessId}`, apiOrigin), {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return null;
    }
    const payload: unknown = await response.json();
    if (typeof payload !== 'object' || payload === null || !('business' in payload)) {
      return null;
    }
    const { business } = payload;
    if (
      typeof business !== 'object' ||
      business === null ||
      !('name' in business) ||
      typeof business.name !== 'string' ||
      !business.name.trim() ||
      !('publicPhone' in business) ||
      (business.publicPhone !== null &&
        (typeof business.publicPhone !== 'string' ||
          !/^\+[1-9][0-9]{6,14}$/.test(business.publicPhone)))
    ) {
      return null;
    }
    return { name: business.name, publicPhone: business.publicPhone };
  } catch {
    return null;
  }
}
