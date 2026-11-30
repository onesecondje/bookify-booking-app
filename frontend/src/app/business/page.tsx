import { BookingFilter } from '@/enums/booking-filter.enum';
import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { getBusinessBookings } from '@/lib/business-bookings';
import { getBusinessSchedule } from '@/lib/business-schedule';
import { getBusinessServices } from '@/lib/business-services';
import type { BusinessBooking } from '@/lib/types/business-bookings.types';
import { isUuid } from '@/lib/validation/uuid';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import styles from './business-bookings.module.css';
import { BusinessServices } from './business-services';
import { CancelBookingForm } from './cancel-booking-form';
import { bookingFilters } from './constants/booking-filters';
import { ReviewBookingForm } from './review-booking-form';
import type { BusinessDashboardProps } from './types/business-dashboard.types';
import { WeeklySchedule } from './weekly-schedule';

function getBookingStatus({ approvedAt, cancelledAt }: BusinessBooking) {
  if (cancelledAt) {
    return approvedAt ? 'Cancelled' : 'Rejected';
  }
  return approvedAt ? 'Confirmed' : 'Pending confirmation';
}

export default async function BusinessDashboard({ searchParams }: BusinessDashboardProps) {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    notFound();
  }

  const { specialistId, bookingStatus, cursor } = await searchParams;
  const selectedId = isUuid(specialistId) ? specialistId : undefined;
  const invalidSelection = specialistId !== undefined && selectedId === undefined;
  const activeFilter =
    bookingFilters.find(({ value }) => value === bookingStatus) ?? bookingFilters[0];
  const bookingCursor = isUuid(cursor) ? cursor : undefined;
  const [bookingPage, schedule, services] = await Promise.all([
    getBusinessBookings(activeFilter.value, bookingCursor),
    getBusinessSchedule(selectedId),
    getBusinessServices(),
  ]);
  function bookingPageHref(filter: BookingFilter, after?: string) {
    const query = new URLSearchParams();
    if (selectedId) {
      query.set('specialistId', selectedId);
    }
    if (filter !== BookingFilter.All) {
      query.set('bookingStatus', filter);
    }
    if (after) {
      query.set('cursor', after);
    }
    return query.size ? `/business?${query}` : '/business';
  }
  const dateTime = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  });

  return (
    <main className={styles.dashboard}>
      <Link className={styles.backLink} href="/">
        Back to booking
      </Link>
      <h1>Upcoming bookings</h1>
      <nav className={styles.bookingFilters} aria-label="Booking status">
        {bookingFilters.map(({ value, label }) => (
          <Link
            key={value}
            href={bookingPageHref(value)}
            prefetch={false}
            aria-current={value === activeFilter.value ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {bookingPage === null ? (
        <p role="status">Bookings are unavailable. Refresh the page to try again.</p>
      ) : bookingPage.bookings.length === 0 ? (
        <p>{bookingCursor ? 'No more upcoming bookings.' : activeFilter.emptyMessage}</p>
      ) : (
        <div className={styles.tableScroll}>
          <table className={styles.table} aria-label="Upcoming bookings">
            <thead>
              <tr>
                <th scope="col">Time (UTC)</th>
                <th scope="col">Service</th>
                <th scope="col">Specialist</th>
                <th scope="col">Customer</th>
                <th scope="col">Phone</th>
                <th scope="col">Status</th>
                <th scope="col">Rejected or cancelled at (UTC)</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookingPage.bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>
                    <time dateTime={booking.startsAt}>
                      {dateTime.format(new Date(booking.startsAt))}
                    </time>
                    <br />
                    <time dateTime={booking.endsAt}>
                      {dateTime.format(new Date(booking.endsAt))}
                    </time>
                  </td>
                  <td>{booking.service.name}</td>
                  <td>{booking.specialist.name}</td>
                  <td>{booking.customerName ?? 'Not provided'}</td>
                  <td>{booking.customerPhone ?? 'Not provided'}</td>
                  <td>{getBookingStatus(booking)}</td>
                  <td>
                    {booking.cancelledAt ? (
                      <time dateTime={booking.cancelledAt}>
                        {dateTime.format(new Date(booking.cancelledAt))}
                      </time>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {!booking.cancelledAt &&
                      (booking.approvedAt ? (
                        <CancelBookingForm bookingId={booking.id} />
                      ) : (
                        <ReviewBookingForm bookingId={booking.id} />
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(bookingCursor || bookingPage?.nextCursor) && (
        <nav className={styles.bookingPagination} aria-label="Booking pages">
          {bookingCursor && (
            <Link href={bookingPageHref(activeFilter.value)} prefetch={false}>
              First page
            </Link>
          )}
          {bookingPage?.nextCursor && (
            <Link
              href={bookingPageHref(activeFilter.value, bookingPage.nextCursor)}
              prefetch={false}
            >
              Next page
            </Link>
          )}
        </nav>
      )}
      <BusinessServices
        services={services}
        specialists={schedule?.specialists.filter(({ isActive }) => isActive) ?? null}
      />
      <WeeklySchedule
        result={schedule}
        invalidSelection={invalidSelection}
        bookingFilter={activeFilter.value}
        bookingCursor={bookingCursor}
      />
    </main>
  );
}
