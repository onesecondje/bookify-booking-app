'use client';

import { ModalDialog } from '@/shared/ui/modal-dialog';
import { formatSlotTimes } from '@/shared/booking/format-slot-times';
import type { Availability } from '@/shared/booking/types/availability.types';
import { useState, useTransition } from 'react';
import styles from '../dashboard.module.css';
import { loadRescheduleSlots, rescheduleBooking } from './reschedule-booking.actions';
import type { RescheduleBookingFormProps } from './types/booking-forms.types';

export function RescheduleBookingForm({ bookingId, expectedStartsAt }: RescheduleBookingFormProps) {
  const [date, setDate] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const labels = availability ? formatSlotTimes(availability.slots, availability.timeZone) : [];

  function showTimes() {
    setStartsAt('');
    setAvailability(null);
    setError('');
    setSaved(false);
    startTransition(async () => {
      const slots = await loadRescheduleSlots(bookingId, date);
      setAvailability(slots);
      if (!slots) {
        setError('Available times could not be loaded. Check the booking and try again.');
      }
    });
  }

  function save() {
    setError('');
    startTransition(async () => {
      const status = await rescheduleBooking(bookingId, expectedStartsAt, date, startsAt);
      setStartsAt('');
      setAvailability(null);
      if (status === 204) {
        setSaved(true);
      } else if (status === 409) {
        setAvailability(await loadRescheduleSlots(bookingId, date));
        setError('That time is no longer available. Your original booking was kept.');
      } else if (status === 'changed') {
        setError('The booking has changed. Refresh the booking list before trying again.');
      } else {
        setError('The move could not be confirmed. Check the booking list before trying again.');
      }
    });
  }

  return (
    <ModalDialog title="Reschedule">
      <form
        className={styles.createForm}
        method="post"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending && startsAt) {
            save();
          }
        }}
      >
        <fieldset disabled={pending}>
          <label>
            New date
            <input
              type="date"
              value={date}
              required
              onChange={(event) => {
                setDate(event.target.value);
                setStartsAt('');
                setAvailability(null);
                setError('');
                setSaved(false);
              }}
            />
          </label>
          <button type="button" disabled={!date} onClick={showTimes}>
            Show available times
          </button>
          {availability &&
            (availability.slots.length ? (
              <label>
                New time ({availability.timeZone})
                <select
                  value={startsAt}
                  required
                  onChange={(event) => setStartsAt(event.target.value)}
                >
                  <option value="">Choose a time</option>
                  {availability.slots.map(({ startsAt: instant }, index) => (
                    <option key={instant} value={instant}>
                      {labels[index]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p role="status">No other available times on this date.</p>
            ))}
          <button type="submit" disabled={!startsAt}>
            Confirm new time
          </button>
        </fieldset>
        {pending && <p role="status">Please wait…</p>}
        {error && <p role="alert">{error}</p>}
        {saved && <p role="status">Booking rescheduled.</p>}
      </form>
    </ModalDialog>
  );
}
