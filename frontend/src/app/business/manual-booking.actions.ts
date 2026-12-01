'use server';

import { getSpecialistAvailability } from '@/lib/availability';
import { createManualBooking } from '@/lib/bookings';
import { businessApiRequest } from '@/lib/business-api-request';
import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { BookingConfirmationStatus } from '@/enums/booking-confirmation-status.enum';
import type { BookingSelection } from '@/lib/types/booking-confirmation.types';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { BookingAvailabilitySelection } from './types/manual-booking.types';

export async function loadManualBookingAvailability({
  serviceId,
  specialistId,
  date,
}: BookingAvailabilitySelection) {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    return null;
  }
  try {
    const { businessId } = businessApiRequest('bookings');
    return await getSpecialistAvailability(serviceId, specialistId, date, businessId);
  } catch {
    return null;
  }
}

export async function submitManualBooking(selection: BookingSelection, form: FormData) {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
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
