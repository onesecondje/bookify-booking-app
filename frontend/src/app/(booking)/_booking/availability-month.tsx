'use client';

import { useCalendarDays } from '@astryxdesign/core/Calendar';
import Link from 'next/link';
import styles from './booking-page.module.css';
import type { AvailabilityMonthProps } from './types/booking-selection.types';

export function AvailabilityMonth({
  availability,
  bookingPath,
  serviceId,
  specialistId,
  selectedDate,
}: AvailabilityMonthProps) {
  const { month, today, days } = availability;
  const [year, monthNumber] = month.split('-').map(Number);
  const { weeks, dayNames } = useCalendarDays({
    year,
    month: monthNumber,
    weekStartsOn: 1,
    hasVariableRowCount: true,
  });
  const firstDay = new Date(`${month}-01T00:00:00Z`);
  const monthLabel = new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(firstDay);
  const dateLabel = new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' });
  const previous = new Date(firstDay);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  const next = new Date(firstDay);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const countByDate = new Map(days.map(({ date, count }) => [date, count]));
  const baseQuery = new URLSearchParams({ serviceId, specialistId });

  return (
    <div className={styles.calendar}>
      <div className={styles.calendarHeader}>
        {month > today.slice(0, 7) && (
          <Link
            href={`${bookingPath}?${baseQuery}&month=${previous.toISOString().slice(0, 7)}`}
            scroll={false}
            prefetch={false}
            aria-label="Previous month"
          >
            ‹
          </Link>
        )}
        <h4 id="availability-month" aria-live="polite">
          {monthLabel}
        </h4>
        {next.getUTCFullYear() <= 9999 && (
          <Link
            href={`${bookingPath}?${baseQuery}&month=${next.toISOString().slice(0, 7)}`}
            scroll={false}
            prefetch={false}
            aria-label="Next month"
          >
            ›
          </Link>
        )}
      </div>
      <table className={styles.calendarGrid} aria-labelledby="availability-month">
        <thead>
          <tr>
            {dayNames.map((name, index) => (
              <th key={index} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].iso}>
              {week.map((day) => {
                if (day.isOutside) {
                  return <td key={day.iso} />;
                }
                const count = countByDate.get(day.iso) ?? 0;
                const fullDate = dateLabel.format(new Date(`${day.iso}T00:00:00Z`));
                const isSelected = day.iso === selectedDate;
                return (
                  <td key={day.iso}>
                    {count === 0 ? (
                      <span
                        className={styles.calendarDay}
                        aria-disabled="true"
                        aria-label={`${fullDate}, no available times`}
                      >
                        {day.dayNumber}
                      </span>
                    ) : (
                      <Link
                        className={styles.calendarDay}
                        href={`${bookingPath}?${baseQuery}&date=${day.iso}`}
                        scroll={false}
                        prefetch={false}
                        aria-current={isSelected ? 'date' : undefined}
                        aria-label={`${fullDate}, ${count} available ${count === 1 ? 'time' : 'times'}`}
                        data-availability={count > 10 ? 'high' : count > 5 ? 'medium' : 'low'}
                      >
                        {day.dayNumber}
                      </Link>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {days.some(({ count }) => count > 0) ? (
        <div className={styles.calendarLegend}>
          <span id="availability-legend">Available start times</span>
          <ul aria-labelledby="availability-legend">
            <li data-availability="low">1–5</li>
            <li data-availability="medium">6–10</li>
            <li data-availability="high">11+</li>
          </ul>
        </div>
      ) : (
        <p role="status">No available times this month.</p>
      )}
    </div>
  );
}
