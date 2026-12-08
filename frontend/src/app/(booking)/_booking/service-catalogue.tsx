import { LinkProvider } from '@astryxdesign/core/Link';
import { Suspense } from 'react';
import { Services } from './services';
import { BookingSelectionLink } from './booking-selection-link';
import styles from './booking-page.module.css';
import type { ServiceCatalogueProps } from './types/booking-selection.types';

export function ServiceCatalogue({ searchParams, businessId }: ServiceCatalogueProps) {
  return (
    <Suspense
      fallback={
        <p className={styles.state} role="status">
          Loading services…
        </p>
      }
    >
      <LinkProvider component={BookingSelectionLink}>
        <Services searchParams={searchParams} businessId={businessId} />
      </LinkProvider>
    </Suspense>
  );
}
