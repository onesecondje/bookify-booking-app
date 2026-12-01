'use server';

import { updateBusinessBooking } from './business-bookings.api';
import { getOwnerSession } from '@/shared/auth/owner-session';
import { revalidatePath } from 'next/cache';

export async function cancelBooking(bookingId: string): Promise<string | null> {
  if (!(await getOwnerSession())) {
    return 'Sign in again to cancel this booking.';
  }
  if ((await updateBusinessBooking(bookingId, 'cancel')) !== 204) {
    return 'Cancellation could not be confirmed. Refresh the page and try again.';
  }
  revalidatePath('/business');
  return null;
}
