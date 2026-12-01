import Link from 'next/link';
import styles from './_booking/booking-page.module.css';
import type { AppLayoutProps } from '../types/layout.types';

export default function BookingLayout({ children }: AppLayoutProps) {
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
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>Bookify · Service appointments, made simple.</footer>
    </div>
  );
}
