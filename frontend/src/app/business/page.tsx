import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import styles from './business-bookings.module.css';
import { BusinessBookings } from './business-bookings';
import { BusinessSchedule } from './business-schedule';
import { BusinessServices } from './business-services';
import { BusinessSpecialists } from './business-specialists';
import { dashboardSections } from './constants/dashboard-sections';
import { DashboardSection } from './enums/dashboard-section.enum';
import type { BusinessDashboardProps } from './types/business-dashboard.types';

export default async function BusinessDashboard({ searchParams }: BusinessDashboardProps) {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    notFound();
  }

  const query = await searchParams;
  const section =
    dashboardSections.find(({ value }) => value === query.section)?.value ??
    DashboardSection.Bookings;

  function sectionHref(target: DashboardSection) {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      if (name !== 'section' && typeof value === 'string') {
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
      <Link className={styles.backLink} href="/">
        Back to booking
      </Link>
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
