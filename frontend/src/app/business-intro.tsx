import { getBusinessProfile } from '@/lib/business-profile';
import { connection } from 'next/server';
import styles from './page.module.css';

export async function BusinessIntro() {
  await connection();
  const business = await getBusinessProfile();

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
