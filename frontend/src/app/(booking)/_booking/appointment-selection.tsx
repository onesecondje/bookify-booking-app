import { DateField } from '@/shared/ui/date-field';
import { Button } from '@astryxdesign/core/Button';
import { isLocalDate } from '@/shared/validation/local-date';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import Form from 'next/form';
import { Suspense } from 'react';
import { AvailabilitySlots } from './availability-slots';
import styles from './booking-page.module.css';
import type { AppointmentSelectionProps } from './types/booking-selection.types';

export function AppointmentSelection({
  businessId,
  serviceId,
  specialistId,
  date,
  startsAt,
  bookingConflict,
}: AppointmentSelectionProps) {
  const validDate = isLocalDate(date) ? date : undefined;
  const invalidDate = date !== undefined && validDate === undefined;

  return (
    <section
      className={`${styles.state} ${styles.appointmentDate}`}
      aria-labelledby="appointment-title"
    >
      <h3 id="appointment-title">Choose a date and time</h3>
      {validDate && bookingConflict && (
        <p role="status">That time is no longer available. Please choose another time or date.</p>
      )}
      <Form action={publicBookingPath(businessId)} scroll={false} className={styles.dateForm}>
        <input type="hidden" name="serviceId" value={serviceId} />
        <input type="hidden" name="specialistId" value={specialistId} />
        <DateField
          key={validDate ?? ''}
          label="Appointment date"
          name="date"
          defaultValue={validDate}
          invalidMessageId={invalidDate ? 'appointment-date-error' : undefined}
        />
        <Button type="submit" variant="secondary" label="Show times" />
      </Form>
      {invalidDate && (
        <p id="appointment-date-error" role="status">
          Choose a valid calendar date.
        </p>
      )}
      {validDate && (
        <Suspense
          key={JSON.stringify([serviceId, specialistId, validDate, startsAt])}
          fallback={<p role="status">Loading available times…</p>}
        >
          <AvailabilitySlots
            businessId={businessId}
            serviceId={serviceId}
            specialistId={specialistId}
            date={validDate}
            startsAt={startsAt}
          />
        </Suspense>
      )}
    </section>
  );
}
