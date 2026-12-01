'use client';

import { Button } from '@astryxdesign/core/Button';
import { useActionState } from 'react';
import { cancelBooking } from './cancel-booking.actions';
import type { CancelBookingFormProps } from './types/booking-forms.types';

export function CancelBookingForm({ bookingId }: CancelBookingFormProps) {
  const [error, action, pending] = useActionState(cancelBooking.bind(null, bookingId), null);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm('Cancel this booking and release its time slot?')) {
          event.preventDefault();
        }
      }}
    >
      <Button
        type="submit"
        isDisabled={pending}
        variant="destructive"
        label={pending ? 'Cancelling…' : 'Cancel booking'}
      />
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
