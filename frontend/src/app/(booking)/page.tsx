import { Suspense } from 'react';
import styles from './_booking/booking-page.module.css';
import { BusinessIntro } from './_booking/business-intro';
import { ServiceCatalogue } from './_booking/service-catalogue';
import type { BookingHomeProps } from './_booking/types/booking-selection.types';

export default function Home({ searchParams }: BookingHomeProps) {
  return (
    <>
      <Suspense
        fallback={
          <div className={styles.intro}>
            <h1>Book an appointment</h1>
          </div>
        }
      >
        <BusinessIntro />
      </Suspense>
      <ServiceCatalogue searchParams={searchParams} />
    </>
  );
}
