import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { SpecialistsLoadStatus } from '@/shared/catalogue/enums/specialists-load-status.enum';
import { getServiceSpecialists } from './specialists.api';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import { isLocalDate } from '@/shared/validation/local-date';
import { isUuid } from '@/shared/validation/uuid';
import Link from 'next/link';
import { AppointmentSelection } from './appointment-selection';
import styles from './booking-page.module.css';
import type { SpecialistSelectionProps } from './types/booking-selection.types';

export async function Specialists({
  businessId,
  service,
  specialistId,
  date,
  month,
  startsAt,
  bookingConflict,
}: SpecialistSelectionProps) {
  const result = await getServiceSpecialists(service.id, businessId);
  const bookingPath = publicBookingPath(businessId);

  if (result.status === SpecialistsLoadStatus.Unavailable) {
    return (
      <div className={styles.state} role="status">
        <h3>Specialists are temporarily unavailable</h3>
        <p>We couldn’t load specialists for {service.name}. Please try again.</p>
        <form action={bookingPath} method="get">
          <input type="hidden" name="serviceId" value={service.id} />
          {isUuid(specialistId) && <input type="hidden" name="specialistId" value={specialistId} />}
          {isLocalDate(date) && <input type="hidden" name="date" value={date} />}
          {typeof month === 'string' && <input type="hidden" name="month" value={month} />}
          {isLocalDate(date) && typeof startsAt === 'string' && (
            <input type="hidden" name="startsAt" value={startsAt} />
          )}
          <Button type="submit" variant="secondary" label="Try again" />
        </form>
      </div>
    );
  }

  if (result.status === SpecialistsLoadStatus.BusinessNotFound) {
    return (
      <div className={styles.state} role="status">
        <h3>Business not found</h3>
        <p>This business is currently unavailable.</p>
      </div>
    );
  }

  if (result.status !== SpecialistsLoadStatus.Ready) {
    return (
      <div className={styles.state} role="status">
        <h3>Service unavailable</h3>
        <p>This service is no longer available. Please select another service.</p>
      </div>
    );
  }

  if (result.specialists.length === 0) {
    return (
      <div className={styles.state} role="status">
        <h3>No specialists available</h3>
        <p>
          No active specialists currently provide {service.name}. Please select another service.
        </p>
      </div>
    );
  }

  const validSpecialistId = isUuid(specialistId) ? specialistId.toLowerCase() : undefined;
  const selectedSpecialist = result.specialists.find(
    (specialist) => specialist.id.toLowerCase() === validSpecialistId,
  );

  return (
    <>
      <ul className={styles.specialistList}>
        {result.specialists.map((specialist) => {
          const isSelected = selectedSpecialist?.id === specialist.id;
          return (
            <li key={specialist.id}>
              <ClickableCard
                href={`${bookingPath}?serviceId=${service.id}&specialistId=${specialist.id}`}
                label={isSelected ? `${specialist.name}, selected` : specialist.name}
                className={`${styles.specialistCard} ${isSelected ? styles.selectedCard : ''}`}
                variant={isSelected ? 'muted' : 'default'}
                padding={3}
              >
                <h3>{specialist.name}</h3>
                {isSelected ? (
                  <span className={styles.selectionLabel}>Selected</span>
                ) : (
                  <span aria-hidden="true">→</span>
                )}
              </ClickableCard>
            </li>
          );
        })}
      </ul>
      {specialistId === undefined ? null : !validSpecialistId ? (
        <div className={styles.state} role="status">
          <h3>Invalid specialist selection</h3>
          <p>Please select a specialist from the list above.</p>
        </div>
      ) : !selectedSpecialist ? (
        <div className={styles.state} role="status">
          <h3>Specialist unavailable</h3>
          <p>This specialist is not currently available for this service. Please choose another.</p>
        </div>
      ) : (
        <>
          <Link
            className={styles.clearSpecialist}
            href={`${bookingPath}?serviceId=${service.id}`}
            scroll={false}
          >
            Clear specialist selection
          </Link>
          <AppointmentSelection
            businessId={businessId}
            serviceId={service.id}
            specialistId={selectedSpecialist.id}
            date={date}
            month={month}
            startsAt={startsAt}
            bookingConflict={bookingConflict}
          />
        </>
      )}
    </>
  );
}
