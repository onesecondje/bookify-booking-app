import 'server-only';
import { BookingFilter } from '@/enums/booking-filter.enum';
import { businessApiRequest } from './business-api-request';
import { parseBusinessBookings } from './business-bookings.schema';
import type { BusinessBookingAction, BusinessBookingsPage } from './types/business-bookings.types';
import { isUuid } from './validation/uuid';

export async function getBusinessBookings(
  filter: BookingFilter,
  cursor?: string,
): Promise<BusinessBookingsPage | null> {
  try {
    const { url, options } = businessApiRequest('bookings');
    if (filter !== BookingFilter.All) {
      url.searchParams.set('bookingStatus', filter);
    }
    if (cursor) {
      url.searchParams.set('cursor', cursor);
    }
    const response = await fetch(url, options);
    if (!response.ok) {
      return null;
    }
    return parseBusinessBookings(await response.json());
  } catch {
    return null;
  }
}

export async function updateBusinessBooking(
  bookingId: string,
  action: BusinessBookingAction,
): Promise<number | null> {
  if (!isUuid(bookingId)) {
    return null;
  }
  try {
    const { url, options } = businessApiRequest('bookings');
    url.pathname += `/${bookingId}/${action}`;
    const response = await fetch(url, { ...options, method: 'PATCH' });
    return response.status;
  } catch {
    return null;
  }
}
