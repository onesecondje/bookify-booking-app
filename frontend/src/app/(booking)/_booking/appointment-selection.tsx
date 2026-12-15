import { isLocalDate } from '@/shared/validation/local-date';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import { Suspense } from 'react';
import { AppointmentCalendar } from './appointment-calendar';
import { AvailabilitySlots } from './availability-slots';
import styles from './booking-page.module.css';
import type { AppointmentSelectionProps } from './types/booking-selection.types';

export function AppointmentSelection({
  businessId,
  serviceId,
  specialistId,
  date,
  month,
  startsAt,
  bookingConflict,
}: AppointmentSelectionProps) {
  const validDate = isLocalDate(date) ? date : undefined;
  const invalidDate = date !== undefined && validDate === undefined;
  const visibleMonth =
    validDate?.slice(0, 7) ??
    (typeof month === 'string' && isLocalDate(`${month}-01`) ? month : undefined);

  return (
    <section
      className={`${styles.state} ${styles.appointmentDate}`}
      aria-labelledby="appointment-title"
    >
      <h3 id="appointment-title">Choose a date and time</h3>
      {validDate && bookingConflict && (
        <p role="status">That time is no longer available. Please choose another time or date.</p>
      )}
      <Suspense fallback={<p role="status">Loading available dates…</p>}>
        <AppointmentCalendar
          bookingPath={publicBookingPath(businessId)}
          businessId={businessId}
          serviceId={serviceId}
          specialistId={specialistId}
          month={visibleMonth}
          selectedDate={validDate}
        />
      </Suspense>
      {invalidDate && <p role="status">Choose a valid calendar date.</p>}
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
