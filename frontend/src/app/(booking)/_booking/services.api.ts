import 'server-only';
import { CatalogueLoadStatus } from '@/shared/catalogue/enums/catalogue-load-status.enum';
import { getCatalogueConfig } from '@/shared/booking/catalogue-config';
import { parseServicesResponse } from '@/shared/catalogue/services.schema';
import type { CatalogueResult } from '@/shared/catalogue/types/services.types';

export async function getBusinessServices(publicBusinessId?: string): Promise<CatalogueResult> {
  try {
    const { apiOrigin, businessId } = getCatalogueConfig(publicBusinessId);
    const url = new URL(`/api/businesses/${businessId}/services`, apiOrigin);
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });

    if (response.status === 404) {
      return { status: CatalogueLoadStatus.NotFound };
    }
    if (!response.ok) {
      throw new Error('Service catalogue request failed.');
    }

    return {
      status: CatalogueLoadStatus.Ready,
      services: parseServicesResponse(await response.json()),
    };
  } catch {
    // Avoid logging backend URLs, response bodies, or internal error details.
    console.error('Unable to load the service catalogue.');
    return { status: CatalogueLoadStatus.Unavailable };
  }
}
