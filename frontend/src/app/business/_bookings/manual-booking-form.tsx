'use client';

import { ModalDialog } from '@/shared/ui/modal-dialog';
import { AvailabilityLoadStatus } from '@/shared/booking/enums/availability-load-status.enum';
import { BookingConfirmationStatus } from '@/shared/booking/enums/booking-confirmation-status.enum';
import { formatSlotTimes } from '@/shared/booking/format-slot-times';
import type { Availability } from '@/shared/booking/types/availability.types';
import type { FormEvent } from 'react';
import { useState, useTransition } from 'react';
import styles from '../dashboard.module.css';
import { loadManualBookingAvailability, submitManualBooking } from './manual-booking.actions';
import type {
  BookingAvailabilitySelection,
  ManualBookingFormProps,
} from './types/booking-forms.types';

export function ManualBookingForm({ services }: ManualBookingFormProps) {
  const [selection, setSelection] = useState<BookingAvailabilitySelection>({
    serviceId: '',
    specialistId: '',
    date: '',
  });
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [startsAt, setStartsAt] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const [pending, startTransition] = useTransition();

  const bookableServices = services?.filter(
    (service) => service.isActive && service.specialists.some((specialist) => specialist.isActive),
  );
  const specialists = bookableServices
    ?.find(({ id }) => id === selection.serviceId)
    ?.specialists.filter(({ isActive }) => isActive);

  function changeSelection(update: Partial<BookingAvailabilitySelection>) {
    setSelection({ ...selection, ...update });
    setAvailability(null);
    setStartsAt('');
    setError('');
    setReference('');
  }

  async function refreshTimes() {
    const result = await loadManualBookingAvailability(selection);
    const available = result?.status === AvailabilityLoadStatus.Ready ? result.availability : null;
    setAvailability(available);
    return available;
  }

  function showTimes() {
    setAvailability(null);
    setStartsAt('');
    setError('');
    setReference('');
    startTransition(async () => {
      if (!(await refreshTimes())) {
        setError('Available times could not be loaded. Check the selection and try again.');
      }
    });
  }

  function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !availability?.slots.some((slot) => slot.startsAt === startsAt)) {
      return;
    }

    const contact = new FormData(event.currentTarget);
    setError('');
    setReference('');
    startTransition(async () => {
      const result = await submitManualBooking({ ...selection, startsAt }, contact);
      switch (result.status) {
        case BookingConfirmationStatus.Submitted:
          setCustomerName('');
          setCustomerPhone('');
          setStartsAt('');
          setAvailability(null);
          setReference(result.bookingId);
          break;
        case BookingConfirmationStatus.Conflict:
          setStartsAt('');
          if (await refreshTimes()) {
            setError('That time is no longer available. Choose another time.');
          } else {
            setError('That time is no longer available. Try loading available times again.');
          }
          break;
        case BookingConfirmationStatus.InvalidContact:
          setError(
            result.field === 'customerName'
              ? 'Enter a name of up to 100 characters with at least one letter and no numbers.'
              : 'Enter a phone number with 7 to 15 digits and an optional leading plus.',
          );
          break;
        case BookingConfirmationStatus.Unavailable:
          setStartsAt('');
          setAvailability(null);
          setError(
            'The booking could not be confirmed. Check the booking list before trying again.',
          );
          break;
      }
    });
  }

  const timeLabels = availability ? formatSlotTimes(availability.slots, availability.timeZone) : [];

  return (
    <div className={styles.createEntry}>
      <ModalDialog title="Add booking">
        {bookableServices?.length ? (
          <form className={styles.createForm} method="post" onSubmit={book}>
            <fieldset disabled={pending}>
              <label>
                Service
                <select
                  value={selection.serviceId}
                  onChange={(event) =>
                    changeSelection({ serviceId: event.target.value, specialistId: '' })
                  }
                  required
                >
                  <option value="">Choose a service</option>
                  {bookableServices.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Specialist
                <select
                  value={selection.specialistId}
                  onChange={(event) => changeSelection({ specialistId: event.target.value })}
                  disabled={!specialists?.length}
                  required
                >
                  <option value="">Choose a specialist</option>
                  {specialists?.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={selection.date}
                  onChange={(event) => changeSelection({ date: event.target.value })}
                  required
                />
              </label>
              <button
                type="button"
                onClick={showTimes}
                disabled={!selection.specialistId || !selection.date}
              >
                Show available times
              </button>
              {availability &&
                (availability.slots.length ? (
                  <label>
                    Time ({availability.timeZone})
                    <select
                      value={startsAt}
                      onChange={(event) => setStartsAt(event.target.value)}
                      required
                    >
                      <option value="">Choose a time</option>
                      {availability.slots.map(({ startsAt: instant }, index) => (
                        <option key={instant} value={instant}>
                          {timeLabels[index]}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p role="status">No available times on this date.</p>
                ))}
              <label>
                Client name
                <input
                  name="customerName"
                  maxLength={100}
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  required
                />
              </label>
              <label>
                Client phone
                <input
                  type="tel"
                  name="customerPhone"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  required
                />
              </label>
              <button type="submit" disabled={!startsAt}>
                Confirm booking
              </button>
            </fieldset>
            {pending && <p role="status">Please wait…</p>}
            {error && <p role="alert">{error}</p>}
            {reference && <p role="status">Booking confirmed. Reference {reference}</p>}
          </form>
        ) : (
          <p role="status">
            {services === null
              ? 'Services could not be loaded. Refresh and try again.'
              : 'Add an active service and assign an active specialist to take bookings.'}
          </p>
        )}
      </ModalDialog>
    </div>
  );
}
