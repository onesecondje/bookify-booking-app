'use server';

import { parseAvailabilityResponse } from '@/shared/booking/availability.schema';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { getOwnerSession } from '@/shared/auth/owner-session';
import { isLocalDate } from '@/shared/validation/local-date';
import { isUtcInstant } from '@/shared/validation/utc-instant';
import { isUuid } from '@/shared/validation/uuid';
import { revalidatePath } from 'next/cache';

export async function loadRescheduleSlots(bookingId: string, date: string) {
  if (!(await getOwnerSession()) || !isUuid(bookingId) || !isLocalDate(date)) {
    return null;
  }
  try {
    const { url, options } = await businessApiRequest('bookings');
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
    !(await getOwnerSession()) ||
    !isUuid(bookingId) ||
    !isLocalDate(date) ||
    !isUtcInstant(startsAt) ||
    !isUtcInstant(expectedStartsAt)
  ) {
    return null;
  }
  try {
    const { url, options } = await businessApiRequest('bookings');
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
