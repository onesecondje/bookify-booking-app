import { getBusinessProfile } from './business-profile.api';
import { connection } from 'next/server';
import styles from './booking-page.module.css';
import type { PublicBusinessProps } from './types/booking-selection.types';

export async function BusinessIntro({ businessId }: PublicBusinessProps) {
  await connection();
  const business = await getBusinessProfile(businessId);

  return (
    <div className={styles.intro}>
      <h1>{business?.name ?? 'Book an appointment'}</h1>
      {business?.publicPhone && (
        <p className={styles.businessContact}>
          <a href={`tel:${business.publicPhone}`}>Call {business.publicPhone}</a>
        </p>
      )}
      <p className={styles.description}>
        Choose a service and request a time. The business will call the number you provide to
        confirm your appointment.
      </p>
    </div>
  );
}
