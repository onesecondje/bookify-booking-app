import 'server-only';
import { getCustomer, getCustomerToken } from '@/shared/auth/customer-session';
import { BookingConfirmationStatus } from './enums/booking-confirmation-status.enum';
import { parseBookingContactError, parseBookingId } from './bookings.schema';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { getCatalogueConfig } from './catalogue-config';
import type {
  BookingConfirmationResult,
  BookingContact,
  BookingSelection,
} from './types/booking-confirmation.types';
import { isLocalDate } from '@/shared/validation/local-date';
import { isUtcInstant } from '@/shared/validation/utc-instant';
import { isUuid } from '@/shared/validation/uuid';

async function submitBooking(
  selection: BookingSelection,
  contact: BookingContact,
  managed: boolean,
  expectedCustomerId: string | null = null,
): Promise<BookingConfirmationResult> {
  const { serviceId, specialistId, date, startsAt } = selection;
  if (
    !isUuid(serviceId) ||
    !isUuid(specialistId) ||
    !isLocalDate(date) ||
    !isUtcInstant(startsAt)
  ) {
    return { status: BookingConfirmationStatus.Unavailable };
  }

  try {
    const { apiOrigin, businessId: catalogueBusinessId } = getCatalogueConfig(
      managed ? undefined : selection.businessId,
    );
    const business = managed ? await businessApiRequest('bookings') : undefined;
    const customer = managed ? null : await getCustomer();
    const token = customer ? await getCustomerToken() : undefined;
    if ((customer?.id ?? null) !== expectedCustomerId || (customer && !token)) {
      return { status: BookingConfirmationStatus.SessionChanged };
    }
    const businessId = business?.businessId ?? catalogueBusinessId;
    const url =
      business?.url ??
      new URL(
        `/api/businesses/${businessId}/services/${serviceId}/specialists/${specialistId}/bookings`,
        apiOrigin,
      );
    const response = await fetch(url, {
      ...business?.options,
      method: 'POST',
      redirect: 'error',
      headers: {
        ...business?.options.headers,
        ...(token && { Authorization: 'Bearer ' + token }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(managed ? { ...selection, ...contact } : { date, startsAt, ...contact }),
      cache: 'no-store',
      signal: business?.options.signal ?? AbortSignal.timeout(5000),
    });

    if (!managed && response.status === 401) {
      return { status: BookingConfirmationStatus.SessionChanged };
    }
    if (response.status === 409) {
      return { status: BookingConfirmationStatus.Conflict };
    }
    if (!managed && response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After'));
      return {
        status: BookingConfirmationStatus.RateLimited,
        retryAfterSeconds: Number.isSafeInteger(retryAfter) && retryAfter > 0 ? retryAfter : null,
      };
    }
    if (response.status === 400) {
      const field = parseBookingContactError(await response.json());
      if (field) {
        return { status: BookingConfirmationStatus.InvalidContact, field };
      }
    }
    if (response.status !== 201) {
      throw new Error('Booking request failed.');
    }

    return {
      status: BookingConfirmationStatus.Submitted,
      bookingId: parseBookingId(await response.json(), selection, businessId),
    };
  } catch {
    console.error('Unable to verify booking submission.');
    return { status: BookingConfirmationStatus.Unavailable };
  }
}

export function createBooking(
  selection: BookingSelection,
  contact: BookingContact,
  expectedCustomerId: string | null,
) {
  return submitBooking(selection, contact, false, expectedCustomerId);
}

export function createManualBooking(selection: BookingSelection, contact: BookingContact) {
  return submitBooking(selection, contact, true);
}
