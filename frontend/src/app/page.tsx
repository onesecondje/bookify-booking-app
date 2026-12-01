import { Suspense } from 'react';
import Link from 'next/link';
import { BusinessIntro } from './business-intro';
import styles from './page.module.css';
import { Services } from './services';
import type { ServiceSelectionProps } from './types/booking-selection.types';

export default function Home({ searchParams }: ServiceSelectionProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Bookify home">
          bookify<span aria-hidden="true">.</span>
        </Link>
        <a className={styles.dashboardLink} href="/business">
          Business dashboard
        </a>
      </header>
      <main className={styles.main}>
        <Suspense
          fallback={
            <div className={styles.intro}>
              <h1>Book an appointment</h1>
            </div>
          }
        >
          <BusinessIntro />
        </Suspense>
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
            <Services searchParams={searchParams} />
          </Suspense>
        </section>
      </main>
      <footer className={styles.footer}>Bookify · Service appointments, made simple.</footer>
    </div>
  );
}
