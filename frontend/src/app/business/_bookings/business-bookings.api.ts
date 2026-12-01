import 'server-only';
import { BookingFilter } from './enums/booking-filter.enum';
import { BookingPeriod } from './enums/booking-period.enum';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { parseBusinessBookings } from './business-bookings.schema';
import type {
  BusinessBookingAction,
  BusinessBookingQuery,
  BusinessBookingsPage,
} from './types/business-bookings.types';
import { isUuid } from '@/shared/validation/uuid';

export async function getBusinessBookings({
  filter,
  period,
  cursor,
  specialistId,
}: BusinessBookingQuery): Promise<BusinessBookingsPage | null> {
  try {
    const { url, options } = await businessApiRequest('bookings');
    if (period !== BookingPeriod.Upcoming) {
      url.searchParams.set('bookingPeriod', period);
    }
    if (filter !== BookingFilter.All) {
      url.searchParams.set('bookingStatus', filter);
    }
    if (cursor) {
      url.searchParams.set('cursor', cursor);
    }
    if (specialistId) {
      url.searchParams.set('specialistId', specialistId);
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
    const { url, options } = await businessApiRequest('bookings');
    url.pathname += `/${bookingId}/${action}`;
    const response = await fetch(url, { ...options, method: 'PATCH' });
    return response.status;
  } catch {
    return null;
  }
}
