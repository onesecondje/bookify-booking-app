import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import { FormSelector } from '@/shared/ui/form-selector';
import { Button } from '@astryxdesign/core/Button';
import styles from '../dashboard.module.css';
import { weekdays } from './constants/weekdays';
import type { WeeklyScheduleProps } from './types/schedule-forms.types';
import { WorkingDayForm } from './working-day-form';
import { formatWorkingTime } from './working-hours';

export function WeeklySchedule({
  result,
  invalidSelection,
  navigationParams,
  overrideDate,
}: WeeklyScheduleProps) {
  const specialists = result?.specialists ?? [];
  const schedule = invalidSelection ? null : result?.schedule;

  return (
    <section className={styles.schedule} aria-labelledby="schedule-title">
      <h2 id="schedule-title">Weekly schedule</h2>
      {specialists.length > 0 && (
        <form className={styles.scheduleForm} action="/business" method="get">
          {Array.from(navigationParams, ([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {overrideDate && <input type="hidden" name="overrideDate" value={overrideDate} />}
          <FormSelector
            key={schedule?.id ?? ''}
            label="Specialist"
            htmlName="specialistId"
            defaultValue={schedule?.id}
            placeholder="Choose a specialist"
            options={specialists.map(({ id, name, isActive }) => ({
              value: id,
              label: isActive ? name : name + ' (inactive)',
            }))}
            isRequired
          />
          <Button type="submit" variant="secondary" label="Show schedule" />
        </form>
      )}
      {result === null ? (
        <p role="status">The weekly schedule is unavailable. Refresh the page to try again.</p>
      ) : schedule ? (
        <Table className={styles.table} aria-labelledby="schedule-title">
          <caption>
            {schedule.name} · {schedule.timeZone}
          </caption>
          <TableHeader>
            <TableRow>
              <TableHeaderCell scope="col">Day</TableHeaderCell>
              <TableHeaderCell scope="col">Working hours</TableHeaderCell>
              <TableHeaderCell scope="col">Actions</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {weekdays.map((day, index) => {
              const periods = schedule.workingPeriods.filter(
                ({ weekday }) => weekday === index + 1,
              );
              return (
                <TableRow key={day}>
                  <TableHeaderCell scope="row">{day}</TableHeaderCell>
                  <TableCell>
                    {periods.length
                      ? periods
                          .map(
                            ({ startMinute, endMinute }) =>
                              `${formatWorkingTime(startMinute)}–${formatWorkingTime(endMinute)}`,
                          )
                          .join(', ')
                      : 'Day off'}
                  </TableCell>
                  <TableCell>
                    <WorkingDayForm
                      key={schedule.id}
                      specialistId={schedule.id}
                      weekday={index + 1}
                      day={day}
                      initialHours={periods
                        .map(
                          ({ startMinute, endMinute }) =>
                            `${formatWorkingTime(startMinute)}-${formatWorkingTime(endMinute)}`,
                        )
                        .join('\n')}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : specialists.length > 0 ? (
        <p role="status">This specialist is unavailable. Choose a specialist from the list.</p>
      ) : (
        <p>No specialists.</p>
      )}
    </section>
  );
}
