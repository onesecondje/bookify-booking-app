'use server';

import { BookingConfirmationStatus } from '@/shared/booking/enums/booking-confirmation-status.enum';
import { createBooking } from '@/shared/booking/bookings.api';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import type {
  BookingConfirmationState,
  BookingSelection,
} from '@/shared/booking/types/booking-confirmation.types';
import { redirect, RedirectType } from 'next/navigation';

export async function confirmBooking(
  selection: BookingSelection,
  expectedCustomerId: string | null,
  ...[, formData]: [BookingConfirmationState, FormData]
): Promise<BookingConfirmationState> {
  const name = formData.get('customerName');
  const phone = formData.get('customerPhone');
  const result = await createBooking(
    selection,
    {
      customerName: typeof name === 'string' ? name : '',
      customerPhone: typeof phone === 'string' ? phone : '',
    },
    expectedCustomerId,
  );
  if (result.status === BookingConfirmationStatus.Conflict) {
    const { businessId, serviceId, specialistId, date } = selection;
    const query = new URLSearchParams({ serviceId, specialistId, date, bookingConflict: '1' });
    redirect(`${publicBookingPath(businessId)}?${query}`, RedirectType.replace);
  }
  return result;
}
