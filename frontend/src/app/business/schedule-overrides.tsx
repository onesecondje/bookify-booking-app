import { getScheduleOverride } from '@/lib/business-schedule';
import styles from './business-bookings.module.css';
import { ScheduleOverrideForm } from './schedule-override-form';
import type { ScheduleOverridesProps } from './types/schedule-override.types';
import { formatWorkingTime } from './working-hours';

export async function ScheduleOverrides({
  result,
  date,
  invalidSelection,
  invalidDate,
  navigationParams,
}: ScheduleOverridesProps) {
  const specialists = result?.specialists ?? [];
  const specialist = invalidSelection ? null : result?.schedule;
  const selection = specialist && date ? await getScheduleOverride(specialist.id, date) : null;
  const override = selection?.override;

  return (
    <section className={styles.schedule} aria-labelledby="schedule-overrides-title">
      <h2 id="schedule-overrides-title">Schedule overrides</h2>
      {specialists.length > 0 ? (
        <form
          className={styles.scheduleForm}
          action="/business#schedule-overrides-title"
          method="get"
        >
          {Array.from(navigationParams, ([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <label>
            Specialist
            <select name="specialistId" defaultValue={specialist?.id ?? ''} required>
              <option value="" disabled>
                Choose a specialist
              </option>
              {specialists.map(({ id, name, isActive }) => (
                <option key={id} value={id}>
                  {name}
                  {isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input type="date" name="overrideDate" defaultValue={date} required />
          </label>
          <button type="submit">Show date</button>
        </form>
      ) : (
        <p role="status">{result ? 'No specialists.' : 'The specialist list is unavailable.'}</p>
      )}
      {invalidDate && <p role="alert">Choose a valid date.</p>}
      {date && !specialist && specialists.length > 0 && (
        <p role="alert">Choose an available specialist.</p>
      )}
      {date &&
        specialist &&
        (selection ? (
          <>
            <p>
              {specialist.name} · {specialist.timeZone}.{' '}
              {override
                ? override.periods.length
                  ? 'Custom hours'
                  : 'Day off'
                : 'Uses weekly hours'}
              .
            </p>
            <ScheduleOverrideForm
              key={`${specialist.id}:${date}`}
              specialistId={specialist.id}
              date={date}
              hasOverride={override !== null}
              initialHours={
                override?.periods
                  .map(
                    ({ startMinute, endMinute }) =>
                      `${formatWorkingTime(startMinute)}-${formatWorkingTime(endMinute)}`,
                  )
                  .join('\n') ?? ''
              }
            />
          </>
        ) : (
          <p role="alert">
            The schedule for this date is unavailable. Refresh the page to try again.
          </p>
        ))}
    </section>
  );
}
