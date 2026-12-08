import 'server-only';
import { getApiOrigin } from '@/shared/api-config';
import { isUuid } from '@/shared/validation/uuid';
import type { BusinessDirectoryEntry } from './types/business-directory.types';

function isDirectoryEntry(entry: unknown): entry is BusinessDirectoryEntry {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    'id' in entry &&
    typeof entry.id === 'string' &&
    isUuid(entry.id) &&
    'name' in entry &&
    typeof entry.name === 'string' &&
    entry.name.trim().length > 0
  );
}

export async function getBusinessDirectory(): Promise<BusinessDirectoryEntry[] | null> {
  try {
    const response = await fetch(new URL('/api/businesses', getApiOrigin()), {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('businesses' in payload) ||
      !Array.isArray(payload.businesses) ||
      !payload.businesses.every(isDirectoryEntry)
    ) {
      return null;
    }

    return payload.businesses;
  } catch {
    return null;
  }
}
