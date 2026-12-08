import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import { getBusinessDirectory } from './_directory/business-directory.api';
import styles from './_booking/booking-page.module.css';

export default async function Home() {
  const businesses = await getBusinessDirectory();

  return (
    <>
      <div className={styles.intro}>
        <h1>Choose a business</h1>
      </div>
      {businesses === null ? (
        <div className={styles.state} role="alert">
          <p>We couldn’t load businesses. Refresh the page to try again.</p>
        </div>
      ) : businesses.length === 0 ? (
        <div className={styles.state}>
          <p>No businesses are listed yet.</p>
        </div>
      ) : (
        <ul className={styles.businessGrid}>
          {businesses.map(({ id, name }) => (
            <li key={id}>
              <ClickableCard
                className={styles.businessCard}
                href={publicBookingPath(id)}
                label={`View services at ${name}`}
                padding={6}
              >
                <h2>{name}</h2>
                <span>
                  View services <span aria-hidden="true">→</span>
                </span>
              </ClickableCard>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
