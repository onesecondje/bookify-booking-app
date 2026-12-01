import type { WorkingHours } from '@/lib/types/business-schedule.types';

function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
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
  const hours = String(Math.floor(minute / 60)).padStart(2, '0');
  const minutes = String(minute % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}
