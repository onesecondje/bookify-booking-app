import { DateField } from '@/shared/ui/date-field';
import { FormSelector } from '@/shared/ui/form-selector';
import { Button } from '@astryxdesign/core/Button';
import { getScheduleOverride } from './business-schedule.api';
import styles from '../dashboard.module.css';
import { ScheduleOverrideForm } from './schedule-override-form';
import type { ScheduleOverridesProps } from './types/schedule-forms.types';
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
          <FormSelector
            key={specialist?.id ?? ''}
            label="Specialist"
            htmlName="specialistId"
            defaultValue={specialist?.id}
            placeholder="Choose a specialist"
            options={specialists.map(({ id, name, isActive }) => ({
              value: id,
              label: isActive ? name : name + ' (inactive)',
            }))}
            isRequired
          />
          <DateField key={date ?? ''} label="Date" name="overrideDate" defaultValue={date} />
          <Button type="submit" variant="secondary" label="Show date" />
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
