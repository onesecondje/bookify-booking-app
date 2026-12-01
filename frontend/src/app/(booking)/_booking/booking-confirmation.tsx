'use client';

import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { BookingConfirmationStatus } from '@/shared/booking/enums/booking-confirmation-status.enum';
import { useActionState, useState } from 'react';
import { confirmBooking } from './booking.actions';
import styles from './booking-page.module.css';
import type { BookingConfirmationProps } from './types/booking-selection.types';

export function BookingConfirmation({ selection, timeLabel, timeZone }: BookingConfirmationProps) {
  const [state, action, pending] = useActionState(confirmBooking.bind(null, selection), {
    status: BookingConfirmationStatus.Idle,
  });
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const required = { required: true };
  const invalidField =
    state.status === BookingConfirmationStatus.InvalidContact ? state.field : undefined;

  if (state.status === BookingConfirmationStatus.Submitted) {
    return (
      <div className={styles.slotResults} role="status">
        <strong>Booking request sent</strong>
        <p>
          Your request is pending. The business will call the number you provided to confirm it.
        </p>
        <p>
          {selection.date} at {timeLabel} ({timeZone})
        </p>
        <p className={styles.bookingReference}>Reference {state.bookingId}</p>
      </div>
    );
  }

  return (
    <form action={action}>
      <div className={styles.bookingContact}>
        <TextInput
          {...required}
          label="Name"
          htmlName="customerName"
          autoComplete="name"
          value={customerName}
          onChange={setCustomerName}
          width="100%"
          isRequired
          status={
            invalidField === 'customerName'
              ? {
                  type: 'error',
                  message:
                    'Enter a name of up to 100 characters with at least one letter and no numbers.',
                }
              : undefined
          }
        />
        <TextInput
          {...required}
          label="Phone"
          type="tel"
          htmlName="customerPhone"
          autoComplete="tel"
          description="The business will call this number to confirm your appointment."
          value={customerPhone}
          onChange={setCustomerPhone}
          width="100%"
          isRequired
          status={
            invalidField === 'customerPhone'
              ? {
                  type: 'error',
                  message: 'Enter a phone number with 7 to 15 digits and an optional leading plus.',
                }
              : undefined
          }
        />
      </div>
      <Button
        isDisabled={pending}
        type="submit"
        variant="primary"
        label={pending ? 'Sending…' : 'Request booking'}
      />
      {state.status === BookingConfirmationStatus.Unavailable && (
        <p role="status">
          We couldn’t verify your booking. Refresh available times before trying again.
        </p>
      )}
      {state.status === BookingConfirmationStatus.RateLimited && (
        <p role="status">
          Too many booking requests.{' '}
          {state.retryAfterSeconds === null
            ? 'Please try again later.'
            : `Please try again in about ${Math.ceil(state.retryAfterSeconds / 60)} min.`}
        </p>
      )}
    </form>
  );
}
