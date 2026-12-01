'use client';

import { Button } from '@astryxdesign/core/Button';
import { useActionState } from 'react';
import { reviewBooking } from './review-booking.actions';
import type { ReviewBookingFormProps } from './types/booking-forms.types';

export function ReviewBookingForm({ bookingId }: ReviewBookingFormProps) {
  const [error, action, pending] = useActionState(reviewBooking.bind(null, bookingId), null);
  return (
    <form action={action}>
      <Button
        type="submit"
        name="decision"
        value="approve"
        isDisabled={pending}
        variant="primary"
        label="Approve"
      />
      <Button
        type="submit"
        name="decision"
        value="reject"
        isDisabled={pending}
        variant="destructive"
        label="Reject"
      />
      {pending && <p role="status">Saving decision…</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
