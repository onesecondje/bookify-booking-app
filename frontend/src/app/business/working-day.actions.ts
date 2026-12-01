'use server';

import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { saveBusinessWorkingDay } from '@/lib/business-schedule';
import { isUuid } from '@/lib/validation/uuid';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { WorkingDayState } from './types/working-day.types';
import { parseWorkingHours } from './working-hours';

export async function saveWorkingDay(
  specialistId: string,
  weekday: number,
  _previous: WorkingDayState | null,
  form: FormData,
): Promise<WorkingDayState> {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    return { saved: false, message: 'Sign in again to save working hours.' };
  }

  const hours = form.get('hours');
  if (
    !isUuid(specialistId) ||
    !Number.isInteger(weekday) ||
    weekday < 1 ||
    weekday > 7 ||
    typeof hours !== 'string' ||
    hours.length > 20000
  ) {
    return { saved: false, message: 'Invalid working day or working hours.' };
  }

  const periods = parseWorkingHours(hours);
  if (!periods) {
    return { saved: false, message: 'Use HH:MM-HH:MM on each line.' };
  }

  const status = await saveBusinessWorkingDay(specialistId, weekday, periods);
  if (status === 400) {
    return {
      saved: false,
      message: 'Enter non-overlapping intervals with the end after the start.',
    };
  }
  if (status === 409) {
    return { saved: false, message: 'The schedule changed. Refresh the page and try again.' };
  }
  if (status === 404) {
    return { saved: false, message: 'This specialist is unavailable.' };
  }
  if (status !== 204) {
    return {
      saved: false,
      message: 'The save could not be confirmed. Refresh to check the schedule.',
    };
  }

  revalidatePath('/business');
  return { saved: true, message: 'Working hours saved.' };
}
