import { BookingFilter } from '@/enums/booking-filter.enum';
import { BookingPeriod } from '@/enums/booking-period.enum';
import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { getBusinessBookings } from '@/lib/business-bookings';
import { getBusinessSchedule } from '@/lib/business-schedule';
import { getBusinessServices } from '@/lib/business-services';
import type { BusinessBooking } from '@/lib/types/business-bookings.types';
import { isLocalDate } from '@/lib/validation/local-date';
import { isUuid } from '@/lib/validation/uuid';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import styles from './business-bookings.module.css';
import { BusinessServices } from './business-services';
import { CancelBookingForm } from './cancel-booking-form';
import { bookingFilters } from './constants/booking-filters';
import { ReviewBookingForm } from './review-booking-form';
import { ScheduleOverrides } from './schedule-overrides';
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

  const { specialistId, bookingSpecialistId, bookingStatus, bookingPeriod, cursor, overrideDate } =
    await searchParams;
  const selectedId = isUuid(specialistId) ? specialistId : undefined;
  const bookingSpecialist = isUuid(bookingSpecialistId)
    ? bookingSpecialistId.toLowerCase()
    : undefined;
  const invalidSelection = specialistId !== undefined && selectedId === undefined;
  const activeFilter =
    bookingFilters.find(({ value }) => value === bookingStatus) ?? bookingFilters[0];
  const bookingCursor = isUuid(cursor) ? cursor : undefined;
  const selectedDate = isLocalDate(overrideDate) ? overrideDate : undefined;
  const period =
    Object.values(BookingPeriod).find((value) => value === bookingPeriod) ?? BookingPeriod.Upcoming;
  const history = period === BookingPeriod.History;
  const today = period === BookingPeriod.Today;
  const title = history ? 'Booking history' : today ? 'Today’s bookings' : 'Upcoming bookings';
  const [bookingPage, schedule, services] = await Promise.all([
    getBusinessBookings({
      filter: activeFilter.value,
      period,
      cursor: bookingCursor,
      specialistId: bookingSpecialist,
    }),
    getBusinessSchedule(selectedId),
    getBusinessServices(),
  ]);
  function bookingQuery(filter: BookingFilter, targetPeriod: BookingPeriod, after?: string) {
    const query = new URLSearchParams();
    if (filter !== BookingFilter.All) {
      query.set('bookingStatus', filter);
    }
    if (targetPeriod !== BookingPeriod.Upcoming) {
      query.set('bookingPeriod', targetPeriod);
    }
    if (after) {
      query.set('cursor', after);
    }
    if (bookingSpecialist) {
      query.set('bookingSpecialistId', bookingSpecialist);
    }
    return query;
  }
  function withScheduleSelection(query: URLSearchParams) {
    if (selectedId) {
      query.set('specialistId', selectedId);
    }
    if (selectedDate) {
      query.set('overrideDate', selectedDate);
    }
    return query;
  }
  function bookingPageHref(filter: BookingFilter, targetPeriod: BookingPeriod, after?: string) {
    const query = withScheduleSelection(bookingQuery(filter, targetPeriod, after));
    return query.size ? `/business?${query}` : '/business';
  }
  const specialistFilterParams = withScheduleSelection(bookingQuery(activeFilter.value, period));
  specialistFilterParams.delete('bookingSpecialistId');
  const bookingParams = bookingQuery(activeFilter.value, period, bookingCursor);
  const asOf = Date.parse(bookingPage?.asOf ?? '');
  const dateTime = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'shortOffset',
    timeZone: bookingPage?.timeZone,
  });

  return (
    <main className={styles.dashboard}>
      <Link className={styles.backLink} href="/">
        Back to booking
      </Link>
      <h1>{title}</h1>
      <nav className={styles.bookingFilters} aria-label="Booking period">
        <Link
          href={bookingPageHref(activeFilter.value, BookingPeriod.Today)}
          prefetch={false}
          aria-current={today ? 'page' : undefined}
        >
          Today
        </Link>
        <Link
          href={bookingPageHref(activeFilter.value, BookingPeriod.Upcoming)}
          prefetch={false}
          aria-current={period === BookingPeriod.Upcoming ? 'page' : undefined}
        >
          Upcoming
        </Link>
        <Link
          href={bookingPageHref(activeFilter.value, BookingPeriod.History)}
          prefetch={false}
          aria-current={history ? 'page' : undefined}
        >
          History
        </Link>
      </nav>
      {schedule && schedule.specialists.length > 0 && (
        <form className={styles.scheduleForm} action="/business" method="get">
          {Array.from(specialistFilterParams, ([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <label>
            Booking specialist
            <select
              key={bookingSpecialist ?? ''}
              name="bookingSpecialistId"
              defaultValue={bookingSpecialist ?? ''}
            >
              <option value="">All specialists</option>
              {bookingSpecialist &&
                !schedule.specialists.some(({ id }) => id === bookingSpecialist) && (
                  <option value={bookingSpecialist}>Unavailable specialist</option>
                )}
              {schedule.specialists.map(({ id, name, isActive }) => (
                <option key={id} value={id}>
                  {name}
                  {isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Apply specialist filter</button>
        </form>
      )}
      <nav className={styles.bookingFilters} aria-label="Booking status">
        {bookingFilters.map(({ value, label }) => (
          <Link
            key={value}
            href={bookingPageHref(value, period)}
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
        <p>
          {bookingCursor
            ? 'No more bookings.'
            : history
              ? 'No past bookings match this filter.'
              : today
                ? 'No bookings for today match this filter.'
                : bookingSpecialist
                  ? 'No upcoming bookings match this filter.'
                  : activeFilter.emptyMessage}
        </p>
      ) : (
        <div className={styles.tableScroll}>
          <table className={styles.table} aria-label={title}>
            <thead>
              <tr>
                <th scope="col">Time ({bookingPage.timeZone})</th>
                <th scope="col">Service</th>
                <th scope="col">Specialist</th>
                <th scope="col">Customer</th>
                <th scope="col">Phone</th>
                <th scope="col">Status</th>
                <th scope="col">Rejected or cancelled at</th>
                {!history && <th scope="col">Actions</th>}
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
                  {!history && (
                    <td>
                      {!booking.cancelledAt &&
                        (Date.parse(booking.startsAt) > asOf ? (
                          booking.approvedAt ? (
                            <CancelBookingForm bookingId={booking.id} />
                          ) : (
                            <ReviewBookingForm bookingId={booking.id} />
                          )
                        ) : (
                          !booking.approvedAt && 'Review closed. The appointment time has passed.'
                        ))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(bookingCursor || bookingPage?.nextCursor) && (
        <nav className={styles.bookingPagination} aria-label="Booking pages">
          {bookingCursor && (
            <Link href={bookingPageHref(activeFilter.value, period)} prefetch={false}>
              First page
            </Link>
          )}
          {bookingPage?.nextCursor && (
            <Link
              href={bookingPageHref(activeFilter.value, period, bookingPage.nextCursor)}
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
        bookingParams={bookingParams}
        overrideDate={selectedDate}
      />
      <ScheduleOverrides
        result={schedule}
        date={selectedDate}
        invalidSelection={invalidSelection}
        invalidDate={overrideDate !== undefined && selectedDate === undefined}
        bookingParams={bookingParams}
      />
    </main>
  );
}
