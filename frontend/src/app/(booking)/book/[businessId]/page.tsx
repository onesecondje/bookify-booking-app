import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import { isUuid } from '@/shared/validation/uuid';
import styles from '../../_booking/booking-page.module.css';
import { BusinessIntro } from '../../_booking/business-intro';
import { ServiceCatalogue } from '../../_booking/service-catalogue';
import type { PublicBookingPageProps } from '../../_booking/types/booking-selection.types';

export default async function PublicBookingPage({ params, searchParams }: PublicBookingPageProps) {
  const { businessId } = await params;
  if (!isUuid(businessId)) {
    notFound();
  }

  const selectedBusinessId = businessId.toLowerCase();
  return (
    <>
      <Link href="/" className={styles.directoryLink}>
        All businesses
      </Link>
      <Suspense
        fallback={
          <div className={styles.intro}>
            <h1>Book an appointment</h1>
          </div>
        }
      >
        <BusinessIntro businessId={selectedBusinessId} />
      </Suspense>
      <ServiceCatalogue businessId={selectedBusinessId} searchParams={searchParams} />
    </>
  );
}
