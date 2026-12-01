import { Suspense } from 'react';
import { Services } from './services';
import styles from './booking-page.module.css';
import type { ServiceCatalogueProps } from './types/booking-selection.types';

export function ServiceCatalogue({ searchParams, businessId }: ServiceCatalogueProps) {
  return (
    <section className={styles.catalogue} aria-labelledby="services-title">
      <div className={styles.sectionHeading}>
        <h2 id="services-title">Our services</h2>
      </div>
      <Suspense
        fallback={
          <p className={styles.state} role="status">
            Loading services…
          </p>
        }
      >
        <Services searchParams={searchParams} businessId={businessId} />
      </Suspense>
    </section>
  );
}
