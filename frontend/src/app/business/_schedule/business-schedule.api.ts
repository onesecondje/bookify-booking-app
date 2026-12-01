import 'server-only';
import { businessApiRequest } from '@/shared/auth/business-api-request';
import { parseBusinessSchedule, parseScheduleOverride } from './business-schedule.schema';
import type {
  BusinessScheduleResponse,
  ScheduleOverrideResponse,
  WorkingHours,
} from './types/business-schedule.types';

export async function getBusinessSchedule(
  specialistId?: string,
): Promise<BusinessScheduleResponse | null> {
  try {
    const { url, options } = await businessApiRequest('schedule');
    if (specialistId !== undefined) {
      url.searchParams.set('specialistId', specialistId);
    }
    const response = await fetch(url, options);
    if (!response.ok) {
      return null;
    }
    return parseBusinessSchedule(await response.json());
  } catch {
    return null;
  }
}

export async function saveBusinessWorkingDay(
  specialistId: string,
  weekday: number,
  periods: WorkingHours[],
): Promise<number | null> {
  try {
    const { url, options } = await businessApiRequest('schedule');
    url.pathname += `/${specialistId}/${weekday}`;
    const response = await fetch(url, {
      ...options,
      method: 'PUT',
      headers: { ...options.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ periods }),
    });
    return response.status;
  } catch {
    return null;
  }
}

export async function getScheduleOverride(
  specialistId: string,
  date: string,
): Promise<ScheduleOverrideResponse | null> {
  try {
    const { url, options } = await businessApiRequest('schedule');
    url.pathname += `/${specialistId}/overrides/${date}`;
    const response = await fetch(url, options);
    return response.ok ? parseScheduleOverride(await response.json(), date) : null;
  } catch {
    return null;
  }
}

export async function writeScheduleOverride(
  specialistId: string,
  date: string,
  periods: WorkingHours[] | null,
): Promise<number | null> {
  try {
    const { url, options } = await businessApiRequest('schedule');
    url.pathname += `/${specialistId}/overrides/${date}`;
    const response = await fetch(
      url,
      periods === null
        ? { ...options, method: 'DELETE' }
        : {
            ...options,
            method: 'PUT',
            headers: { ...options.headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ periods }),
          },
    );
    return response.status;
  } catch {
    return null;
  }
}
