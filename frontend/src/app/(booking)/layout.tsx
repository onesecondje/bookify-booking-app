import { getCustomer } from '@/shared/auth/customer-session';
import { CustomerNav } from './_customer/customer-nav';
import Link from 'next/link';
import styles from './_booking/booking-page.module.css';
import type { AppLayoutProps } from '../types/layout.types';

export default async function BookingLayout({ children }: AppLayoutProps) {
  const customer = await getCustomer().catch(() => undefined);
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Bookify home">
          bookify<span aria-hidden="true">.</span>
        </Link>
        <nav aria-label="Account" className="flex flex-wrap items-center justify-end gap-4 text-sm">
          {customer === undefined ? (
            <span role="status">Account unavailable</span>
          ) : (
            <CustomerNav name={customer?.name} />
          )}
          <a className={styles.dashboardLink} href="/business">
            Business dashboard
          </a>
        </nav>
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>Bookify · Service appointments, made simple.</footer>
    </div>
  );
}
