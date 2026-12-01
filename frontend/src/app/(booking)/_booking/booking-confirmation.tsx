'use client';

import { BookingConfirmationStatus } from '@/shared/booking/enums/booking-confirmation-status.enum';
import { useActionState, useId, useState } from 'react';
import { confirmBooking } from './booking.actions';
import styles from './booking-page.module.css';
import type { BookingConfirmationProps } from './types/booking-selection.types';

export function BookingConfirmation({ selection, timeLabel, timeZone }: BookingConfirmationProps) {
  const [state, action, pending] = useActionState(confirmBooking.bind(null, selection), {
    status: BookingConfirmationStatus.Idle,
  });
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const nameErrorId = useId();
  const phoneErrorId = useId();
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
        <label className={styles.dateField}>
          Name
          <input
            name="customerName"
            autoComplete="name"
            required
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            aria-invalid={invalidField === 'customerName' || undefined}
            aria-describedby={invalidField === 'customerName' ? nameErrorId : undefined}
          />
          {invalidField === 'customerName' && (
            <span id={nameErrorId} className={styles.fieldError} role="alert">
              Enter a name of up to 100 characters with at least one letter and no numbers.
            </span>
          )}
        </label>
        <label className={styles.dateField}>
          Phone
          <span id={`${phoneErrorId}-hint`}>
            The business will call this number to confirm your appointment.
          </span>
          <input
            type="tel"
            name="customerPhone"
            autoComplete="tel"
            required
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            aria-invalid={invalidField === 'customerPhone' || undefined}
            aria-describedby={
              invalidField === 'customerPhone'
                ? `${phoneErrorId}-hint ${phoneErrorId}`
                : `${phoneErrorId}-hint`
            }
          />
          {invalidField === 'customerPhone' && (
            <span id={phoneErrorId} className={styles.fieldError} role="alert">
              Enter a phone number with 7 to 15 digits and an optional leading plus.
            </span>
          )}
        </label>
      </div>
      <button className={styles.retry} disabled={pending} type="submit">
        {pending ? 'Sending…' : 'Request booking'}
      </button>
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
