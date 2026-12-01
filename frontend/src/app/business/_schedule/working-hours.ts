import { minutesPerHour } from './constants/working-time';
import type { WorkingHours } from './types/business-schedule.types';
import type { WorkingHoursDraft } from './types/schedule-forms.types';

function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * minutesPerHour + minutes;
}

export function createWorkingHoursDraft(periods: WorkingHours[]): WorkingHoursDraft[] {
  return periods.map((period, id) => ({ ...period, id }));
}

export function hasIncompleteWorkingHours(periods: WorkingHoursDraft[]): boolean {
  return periods.some(({ startMinute, endMinute }) => startMinute === null || endMinute === null);
}

export function getWorkingHoursError(periods: WorkingHoursDraft[]): string | undefined {
  const complete = periods.flatMap(({ startMinute, endMinute }) =>
    startMinute === null || endMinute === null ? [] : [{ startMinute, endMinute }],
  );
  if (complete.some(({ startMinute, endMinute }) => startMinute >= endMinute)) {
    return 'Each interval must end after it starts.';
  }
  complete.sort((a, b) => a.startMinute - b.startMinute);
  if (
    complete.some(({ startMinute }, index) => (complete[index - 1]?.endMinute ?? 0) > startMinute)
  ) {
    return 'Working intervals must not overlap.';
  }
}

export function parseWorkingHours(hours: string): WorkingHours[] | null {
  const periods: WorkingHours[] = [];
  for (const line of hours
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)) {
    const match = /^((?:[01]\d|2[0-3]):[0-5]\d)\s*-\s*((?:[01]\d|2[0-3]):[0-5]\d|24:00)$/.exec(
      line,
    );
    if (!match) {
      return null;
    }
    periods.push({ startMinute: minuteOfDay(match[1]), endMinute: minuteOfDay(match[2]) });
  }
  return periods;
}

export function formatWorkingTime(minute: number): string {
  const hours = String(Math.floor(minute / minutesPerHour)).padStart(2, '0');
  const minutes = String(minute % minutesPerHour).padStart(2, '0');
  return `${hours}:${minutes}`;
}
export function serializeWorkingHours(periods: WorkingHoursDraft[]): string {
  return periods
    .map(({ startMinute, endMinute }) => {
      const start = startMinute === null ? '' : formatWorkingTime(startMinute);
      const end = endMinute === null ? '' : formatWorkingTime(endMinute);
      return `${start}-${end}`;
    })
    .join('\n');
}
