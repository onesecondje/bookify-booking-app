'use server';

import { parseAvailabilityResponse } from '@/lib/availability.schema';
import { businessApiRequest } from '@/lib/business-api-request';
import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { isLocalDate } from '@/lib/validation/local-date';
import { isUtcInstant } from '@/lib/validation/utc-instant';
import { isUuid } from '@/lib/validation/uuid';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

export async function loadRescheduleSlots(bookingId: string, date: string) {
  if (
    !canViewBusinessDashboard((await headers()).get('authorization')) ||
    !isUuid(bookingId) ||
    !isLocalDate(date)
  ) {
    return null;
  }
  try {
    const { url, options } = businessApiRequest('bookings');
    url.pathname += `/${bookingId}/reschedule`;
    url.searchParams.set('date', date);
    const response = await fetch(url, options);
    if (!response.ok) {
      return null;
    }
    const availability = parseAvailabilityResponse(await response.json());
    return availability.date === date ? availability : null;
  } catch {
    return null;
  }
}

export async function rescheduleBooking(
  bookingId: string,
  expectedStartsAt: string,
  date: string,
  startsAt: string,
) {
  if (
    !canViewBusinessDashboard((await headers()).get('authorization')) ||
    !isUuid(bookingId) ||
    !isLocalDate(date) ||
    !isUtcInstant(startsAt) ||
    !isUtcInstant(expectedStartsAt)
  ) {
    return null;
  }
  try {
    const { url, options } = businessApiRequest('bookings');
    url.pathname += `/${bookingId}/reschedule`;
    const response = await fetch(url, {
      ...options,
      method: 'PATCH',
      headers: { ...options.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, startsAt, expectedStartsAt }),
    });
    if (response.status === 204) {
      revalidatePath('/business');
    }
    if (
      response.status === 409 &&
      (await response.json()).error?.code === 'BOOKING_STATE_CONFLICT'
    ) {
      return 'changed';
    }
    return response.status;
  } catch {
    return null;
  }
}
