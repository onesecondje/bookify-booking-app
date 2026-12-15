import 'server-only';
import { getCatalogueConfig } from '@/shared/booking/catalogue-config';
import { isLocalDate } from '@/shared/validation/local-date';
import type { MonthlyAvailability } from './types/booking-selection.types';

function isMonthlyAvailability(value: unknown): value is MonthlyAvailability {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('month' in value) ||
    typeof value.month !== 'string' ||
    !isLocalDate(`${value.month}-01`) ||
    !('today' in value) ||
    !isLocalDate(value.today) ||
    !('days' in value) ||
    !Array.isArray(value.days)
  ) {
    return false;
  }
  const month = value.month;
  return (
    value.days.every(
      (day: unknown, index: number) =>
        typeof day === 'object' &&
        day !== null &&
        'date' in day &&
        day.date === `${month}-${String(index + 1).padStart(2, '0')}` &&
        isLocalDate(day.date) &&
        'count' in day &&
        typeof day.count === 'number' &&
        Number.isSafeInteger(day.count) &&
        day.count >= 0,
    ) &&
    value.days.length >= 28 &&
    !isLocalDate(`${month}-${String(value.days.length + 1).padStart(2, '0')}`)
  );
}

export async function getMonthlyAvailability(
  serviceId: string,
  specialistId: string,
  month?: string,
  selectedBusinessId?: string,
): Promise<MonthlyAvailability | null> {
  try {
    const { apiOrigin, businessId } = getCatalogueConfig(selectedBusinessId);
    const url = new URL(
      `/api/businesses/${businessId}/services/${serviceId}/specialists/${specialistId}/availability`,
      apiOrigin,
    );
    url.searchParams.set('month', month ?? 'current');
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) {
      return null;
    }

    const availability: unknown = await response.json();
    return isMonthlyAvailability(availability) &&
      availability.month === (month ?? availability.today.slice(0, 7))
      ? availability
      : null;
  } catch {
    return null;
  }
}
