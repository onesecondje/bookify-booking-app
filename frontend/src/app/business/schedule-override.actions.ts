'use server';

import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { writeScheduleOverride } from '@/lib/business-schedule';
import type { WorkingHours } from '@/lib/types/business-schedule.types';
import { isLocalDate } from '@/lib/validation/local-date';
import { isUuid } from '@/lib/validation/uuid';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { WorkingDayState } from './types/working-day.types';
import { parseWorkingHours } from './working-hours';

export async function saveScheduleOverride(
  specialistId: string,
  date: string,
  form: FormData,
): Promise<WorkingDayState> {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    return { saved: false, message: 'Sign in again to change the schedule.' };
  }
  if (!isUuid(specialistId) || !isLocalDate(date)) {
    return { saved: false, message: 'Choose a valid specialist and date.' };
  }

  const intent = form.get('intent');
  let periods: WorkingHours[] | null;
  if (intent === 'weekly') {
    periods = null;
  } else if (intent === 'day-off') {
    periods = [];
  } else if (intent === 'hours') {
    const hours = form.get('hours');
    const parsed =
      typeof hours === 'string' && hours.length <= 20000 ? parseWorkingHours(hours) : null;
    if (!parsed) {
      return { saved: false, message: 'Use HH:MM-HH:MM on each line.' };
    }
    if (parsed.length === 0) {
      return { saved: false, message: 'Enter working hours or select Mark day off.' };
    }
    periods = parsed;
  } else {
    return { saved: false, message: 'Choose a schedule action.' };
  }

  const status = await writeScheduleOverride(specialistId, date, periods);
  if (status === 400) {
    return {
      saved: false,
      message: 'Enter non-overlapping intervals with the end after the start.',
    };
  }
  if (status === 404) {
    return { saved: false, message: 'This specialist is unavailable.' };
  }
  if (status === 409) {
    return { saved: false, message: 'The schedule changed. Refresh the page and try again.' };
  }
  if (status !== 204) {
    return {
      saved: false,
      message: 'The save could not be confirmed. Refresh to check the schedule.',
    };
  }

  revalidatePath('/business');
  return { saved: true, message: 'Schedule for this date saved.' };
}
