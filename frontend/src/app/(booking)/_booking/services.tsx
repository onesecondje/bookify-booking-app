import { Button } from '@astryxdesign/core/Button';
import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { CatalogueLoadStatus } from '@/shared/catalogue/enums/catalogue-load-status.enum';
import { getBusinessServices } from './services.api';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import { isUuid } from '@/shared/validation/uuid';
import { Specialists } from './specialists';
import styles from './booking-page.module.css';
import type { ServiceCatalogueProps } from './types/booking-selection.types';

export async function Services({ searchParams, businessId }: ServiceCatalogueProps) {
  // Fetch at request time, so building the frontend does not require a running API.
  await connection();
  const result = await getBusinessServices(businessId);
  const { serviceId, specialistId, date, startsAt, bookingConflict } = await searchParams;
  const bookingPath = publicBookingPath(businessId);

  if (result.status === CatalogueLoadStatus.Unavailable) {
    return (
      <div className={styles.state} role="status">
        <h3>Services are temporarily unavailable</h3>
        <p>We couldn’t load the services. Please try again in a moment.</p>
        <form action={bookingPath} method="get">
          <Button type="submit" variant="secondary" label="Try again" />
        </form>
      </div>
    );
  }

  if (result.status === CatalogueLoadStatus.NotFound) {
    return (
      <div className={styles.state} role="status">
        <h3>Business not found</h3>
        <p>This business is currently unavailable.</p>
      </div>
    );
  }

  if (result.services.length === 0) {
    return (
      <div className={styles.state} role="status">
        <h3>No services available yet</h3>
        <p>Please check back later for available services.</p>
      </div>
    );
  }

  const validServiceId = isUuid(serviceId) ? serviceId.toLowerCase() : undefined;
  const selectedService = result.services.find((service) => service.id === validServiceId);

  return (
    <>
      <p className={styles.count}>{result.services.length} available services</p>
      <ul className={styles.list}>
        {result.services.map((service) => (
          <li key={service.id}>
            <Link
              className={`${styles.service} ${selectedService?.id === service.id ? styles.selectedService : ''}`}
              href={`${bookingPath}?serviceId=${service.id}`}
              scroll={false}
              aria-current={selectedService?.id === service.id ? 'true' : undefined}
            >
              <h3>{service.name}</h3>
              <p>
                <span className={styles.clock} aria-hidden="true">
                  ◷
                </span>{' '}
                {service.durationMinutes} min
              </p>
              <span className={styles.selectionLabel}>
                {selectedService?.id === service.id ? 'Selected' : 'Select service'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className={styles.specialists} aria-labelledby="specialists-title">
        <div className={styles.sectionHeading}>
          <h2 id="specialists-title">Specialists</h2>
          {serviceId !== undefined && (
            <Link href={bookingPath} scroll={false}>
              Clear selection
            </Link>
          )}
        </div>
        {serviceId === undefined ? (
          <p className={styles.state}>Select a service to see its specialists.</p>
        ) : !validServiceId ? (
          <div className={styles.state} role="status">
            <h3>Invalid service selection</h3>
            <p>Please select a service from the list above.</p>
          </div>
        ) : !selectedService ? (
          <div className={styles.state} role="status">
            <h3>Service unavailable</h3>
            <p>This service is no longer available. Please select another service.</p>
          </div>
        ) : (
          <Suspense
            key={`${selectedService.id}:${JSON.stringify(specialistId)}`}
            fallback={
              <p className={styles.state} role="status">
                Loading specialists…
              </p>
            }
          >
            <Specialists
              businessId={businessId}
              service={selectedService}
              specialistId={specialistId}
              date={date}
              startsAt={startsAt}
              bookingConflict={bookingConflict === '1'}
            />
          </Suspense>
        )}
      </section>
    </>
  );
}
