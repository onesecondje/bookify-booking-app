'use server';

import { getSpecialistAvailability } from '@/shared/booking/availability.api';
import { createManualBooking } from '@/shared/booking/bookings.api';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { getOwnerSession } from '@/shared/auth/owner-session';
import { BookingConfirmationStatus } from '@/shared/booking/enums/booking-confirmation-status.enum';
import type { BookingSelection } from '@/shared/booking/types/booking-confirmation.types';
import { revalidatePath } from 'next/cache';
import type { BookingAvailabilitySelection } from './types/booking-forms.types';

export async function loadManualBookingAvailability({
  serviceId,
  specialistId,
  date,
}: BookingAvailabilitySelection) {
  if (!(await getOwnerSession())) {
    return null;
  }
  try {
    const { businessId } = await businessApiRequest('bookings');
    return await getSpecialistAvailability(serviceId, specialistId, date, businessId);
  } catch {
    return null;
  }
}

export async function submitManualBooking(selection: BookingSelection, form: FormData) {
  if (!(await getOwnerSession())) {
    return { status: BookingConfirmationStatus.Unavailable } as const;
  }
  const name = form.get('customerName');
  const phone = form.get('customerPhone');
  const result = await createManualBooking(selection, {
    customerName: typeof name === 'string' ? name : '',
    customerPhone: typeof phone === 'string' ? phone : '',
  });
  if (result.status === BookingConfirmationStatus.Submitted) {
    revalidatePath('/business');
  }
  return result;
}
