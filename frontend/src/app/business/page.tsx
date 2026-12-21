import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { Button } from '@astryxdesign/core/Button';
import Link from 'next/link';
import { publicBookingPath } from '@/shared/booking/public-booking-path';
import { signOutOwner } from './_account/owner.actions';
import { getOwnerSession } from '@/shared/auth/owner-session';
import { CreateBusinessForm } from './_account/create-business-form';
import { OwnerAuthForm } from './_account/owner-auth-form';
import { BusinessBookings } from './_bookings/business-bookings';
import { dashboardSections } from './constants/dashboard-sections';
import { DashboardSection } from './enums/dashboard-section.enum';
import { BusinessSchedule } from './_schedule/business-schedule';
import { BusinessServices } from './_services/business-services';
import { BusinessSpecialists } from './_specialists/business-specialists';
import styles from './dashboard.module.css';
import type { BusinessDashboardProps } from './types/business-dashboard.types';

export default async function BusinessDashboard({ searchParams }: BusinessDashboardProps) {
  const query = await searchParams;
  const session = await getOwnerSession();
  if (!session) {
    const mode = query.mode === AuthMode.Register ? AuthMode.Register : AuthMode.Login;
    return <OwnerAuthForm key={mode} mode={mode} />;
  }

  const { business } = session;
  if (!business) {
    return (
      <main className={styles.dashboard}>
        <div className={styles.toolbar}>
          <Link className={styles.backLink} href="/">
            Bookify home
          </Link>
          <form action={signOutOwner}>
            <Button type="submit" variant="secondary" label="Sign out" />
          </form>
        </div>
        {query.signOutFailed === '1' && <p role="alert">Could not sign out. Try again.</p>}
        <CreateBusinessForm />
      </main>
    );
  }
  const section =
    dashboardSections.find(({ value }) => value === query.section)?.value ??
    DashboardSection.Bookings;

  function sectionHref(target: DashboardSection) {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      if (name !== 'section' && name !== 'signOutFailed' && typeof value === 'string') {
        params.set(name, value);
      }
    }
    if (target !== DashboardSection.Bookings) {
      params.set('section', target);
    }
    return params.size ? `/business?${params}` : '/business';
  }

  return (
    <main className={styles.dashboard}>
      <div className={styles.toolbar}>
        <nav className="flex flex-wrap gap-x-4" aria-label="Public pages">
          <Link className={styles.backLink} href="/">
            Bookify home
          </Link>
          <Link className={styles.backLink} href={publicBookingPath(business.id)}>
            Public booking page
          </Link>
        </nav>
        <form action={signOutOwner}>
          <Button type="submit" variant="secondary" label="Sign out" />
        </form>
      </div>
      {query.signOutFailed === '1' && <p role="alert">Could not sign out. Try again.</p>}
      <h1>{business.name}</h1>
      <nav className={styles.dashboardNav} aria-label="Business dashboard">
        {dashboardSections.map(({ label, value }) => (
          <Link
            key={value}
            href={sectionHref(value)}
            prefetch={false}
            aria-current={section === value ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {section === DashboardSection.Bookings && <BusinessBookings {...query} />}
      {section === DashboardSection.Services && <BusinessServices />}
      {section === DashboardSection.Specialists && <BusinessSpecialists />}
      {section === DashboardSection.Schedule && <BusinessSchedule {...query} />}
    </main>
  );
}
