import { getBusinessSchedule } from './business-schedule.api';
import { isLocalDate } from '@/shared/validation/local-date';
import { isUuid } from '@/shared/validation/uuid';
import { DashboardSection } from '../enums/dashboard-section.enum';
import { ScheduleOverrides } from './schedule-overrides';
import type { BusinessDashboardQuery } from '../types/business-dashboard.types';
import { WeeklySchedule } from './weekly-schedule';

export async function BusinessSchedule({
  specialistId,
  overrideDate,
  bookingStatus,
  bookingPeriod,
  bookingSpecialistId,
  cursor,
}: BusinessDashboardQuery) {
  const selectedId = isUuid(specialistId) ? specialistId : undefined;
  const selectedDate = isLocalDate(overrideDate) ? overrideDate : undefined;
  const invalidSelection = specialistId !== undefined && selectedId === undefined;
  const schedule = await getBusinessSchedule(selectedId);
  const navigationParams = new URLSearchParams({ section: DashboardSection.Schedule });
  for (const [name, value] of Object.entries({
    bookingStatus,
    bookingPeriod,
    bookingSpecialistId,
    cursor,
  })) {
    if (typeof value === 'string') {
      navigationParams.set(name, value);
    }
  }

  return (
    <>
      <h1>Schedule</h1>
      <WeeklySchedule
        result={schedule}
        invalidSelection={invalidSelection}
        navigationParams={navigationParams}
        overrideDate={selectedDate}
      />
      <ScheduleOverrides
        result={schedule}
        date={selectedDate}
        invalidSelection={invalidSelection}
        invalidDate={overrideDate !== undefined && selectedDate === undefined}
        navigationParams={navigationParams}
      />
    </>
  );
}
