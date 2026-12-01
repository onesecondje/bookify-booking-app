import 'server-only';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { parseManagedSpecialists } from '@/shared/catalogue/specialists.schema';
import type {
  ManagedSpecialist,
  SpecialistUpdate,
} from '@/shared/catalogue/types/specialists.types';

export async function getBusinessSpecialists(): Promise<ManagedSpecialist[] | null> {
  try {
    const { url, options } = await businessApiRequest('manage/specialists');
    const response = await fetch(url, options);
    return response.ok ? parseManagedSpecialists(await response.json()) : null;
  } catch {
    return null;
  }
}

export async function writeBusinessSpecialist(
  update: SpecialistUpdate,
  specialistId: string | null,
): Promise<number | null> {
  try {
    const { url, options } = await businessApiRequest('manage/specialists');
    if (specialistId !== null) {
      url.pathname += `/${specialistId}`;
    }
    const response = await fetch(url, {
      ...options,
      method: specialistId === null ? 'POST' : 'PATCH',
      headers: { ...options.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
    return response.status;
  } catch {
    return null;
  }
}
