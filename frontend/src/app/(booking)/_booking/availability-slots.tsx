import { getCustomer } from '@/shared/auth/customer-session';
import { Button } from '@astryxdesign/core/Button';
import { AvailabilityLoadStatus } from '@/shared/booking/enums/availability-load-status.enum';
import { getSpecialistAvailability } from '@/shared/booking/availability.api';
import { formatSlotTimes } from '@/shared/booking/format-slot-times';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import Link from 'next/link';
import { BookingConfirmation } from './booking-confirmation';
import styles from './booking-page.module.css';
import type { AvailabilitySlotsProps } from './types/booking-selection.types';

export async function AvailabilitySlots({
  businessId,
  serviceId,
  specialistId,
  date,
  startsAt,
}: AvailabilitySlotsProps) {
  const result = await getSpecialistAvailability(serviceId, specialistId, date, businessId);
  const dateQuery = new URLSearchParams({ serviceId, specialistId, date });
  const bookingPath = publicBookingPath(businessId);

  if (result.status === AvailabilityLoadStatus.Unavailable) {
    return (
      <div role="status">
        <p>We couldn’t load available times. Please try again.</p>
        <form action={bookingPath} method="get">
          <input type="hidden" name="serviceId" value={serviceId} />
          <input type="hidden" name="specialistId" value={specialistId} />
          <input type="hidden" name="date" value={date} />
          {typeof startsAt === 'string' && <input type="hidden" name="startsAt" value={startsAt} />}
          <Button type="submit" variant="secondary" label="Try again" />
        </form>
      </div>
    );
  }

  if (result.status !== AvailabilityLoadStatus.Ready) {
    return (
      <p role="status">
        This selection is no longer available. Please select a service and specialist again.
      </p>
    );
  }

  const { timeZone, slots, unresolvedPeriodCount } = result.availability;
  const selectedIndex = slots.findIndex((slot) => slot.startsAt === startsAt);
  const selectedSlot = slots[selectedIndex];
  const customer = selectedSlot ? await getCustomer().catch(() => undefined) : null;
  const labels = formatSlotTimes(slots, timeZone);

  return (
    <div className={styles.slotResults}>
      <p>Times shown in {timeZone}.</p>
      {startsAt !== undefined && !selectedSlot && (
        <p role="status">
          The selected time is no longer available. Please choose another time or date.
        </p>
      )}
      {slots.length === 0 ? (
        <p role="status">No available times for this date. Please choose another date.</p>
      ) : (
        <ul className={styles.slots} aria-label="Available times">
          {slots.map((slot, index) => {
            const isSelected = slot === selectedSlot;
            const slotQuery = new URLSearchParams(dateQuery);
            slotQuery.set('startsAt', slot.startsAt);
            return (
              <li key={slot.startsAt}>
                <Link
                  href={`${bookingPath}?${slotQuery}`}
                  className={`${styles.slot} ${isSelected ? styles.selectedService : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  prefetch={false}
                  scroll={false}
                >
                  <time dateTime={slot.startsAt}>{labels[index]}</time>
                  {isSelected && <span className={styles.selectionLabel}>Selected</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {selectedSlot && (
        <>
          <Link
            href={`${bookingPath}?${dateQuery}`}
            className={styles.clearTime}
            prefetch={false}
            scroll={false}
          >
            Clear time selection
          </Link>
          {customer === undefined ? (
            <p role="alert">We couldn?t verify your account. Refresh the page to try again.</p>
          ) : (
            <BookingConfirmation
              key={customer?.id ?? 'guest'}
              customer={customer && { id: customer.id, name: customer.name, phone: customer.phone }}
              selection={{
                businessId,
                serviceId,
                specialistId,
                date,
                startsAt: selectedSlot.startsAt,
              }}
              timeLabel={labels[selectedIndex]}
              timeZone={timeZone}
            />
          )}
        </>
      )}
      {unresolvedPeriodCount > 0 && <p>Some working hours could not be shown for this date.</p>}
    </div>
  );
}
