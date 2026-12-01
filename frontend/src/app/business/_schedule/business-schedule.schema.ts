import type {
  BusinessScheduleResponse,
  ScheduleSpecialist,
  ScheduleOverrideResponse,
  WorkingHours,
  WorkingPeriod,
} from './types/business-schedule.types';
import { isTimeZone } from '@/shared/validation/time-zone';
import { isUuid } from '@/shared/validation/uuid';
import { minutesPerDay } from './constants/working-time';

function isWorkingHours(value: unknown): value is WorkingHours {
  return (
    typeof value === 'object' &&
    value !== null &&
    'startMinute' in value &&
    typeof value.startMinute === 'number' &&
    Number.isInteger(value.startMinute) &&
    value.startMinute >= 0 &&
    'endMinute' in value &&
    typeof value.endMinute === 'number' &&
    Number.isInteger(value.endMinute) &&
    value.endMinute <= minutesPerDay &&
    value.endMinute > value.startMinute
  );
}

function isWorkingPeriod(value: unknown): value is WorkingPeriod {
  return (
    isWorkingHours(value) &&
    'weekday' in value &&
    typeof value.weekday === 'number' &&
    Number.isInteger(value.weekday) &&
    value.weekday >= 1 &&
    value.weekday <= 7
  );
}

export function parseScheduleOverride(payload: unknown, date: string): ScheduleOverrideResponse {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('date' in payload) ||
    payload.date !== date ||
    !('override' in payload)
  ) {
    throw new Error('Invalid schedule override response.');
  }
  const { override } = payload;
  if (override === null) {
    return { date, override };
  }
  if (
    typeof override !== 'object' ||
    !('periods' in override) ||
    !Array.isArray(override.periods) ||
    !override.periods.every(isWorkingHours)
  ) {
    throw new Error('Invalid schedule override hours.');
  }
  return { date, override: { periods: override.periods } };
}

export function parseBusinessSchedule(payload: unknown): BusinessScheduleResponse {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('schedule' in payload) ||
    !('specialists' in payload) ||
    !Array.isArray(payload.specialists) ||
    !payload.specialists.every(isScheduleSpecialist)
  ) {
    throw new Error('Invalid business schedule response.');
  }

  const { schedule, specialists } = payload;
  if (schedule === null) {
    return { specialists, schedule };
  }
  if (
    typeof schedule !== 'object' ||
    !('id' in schedule) ||
    !isUuid(schedule.id) ||
    !('name' in schedule) ||
    typeof schedule.name !== 'string' ||
    !schedule.name.trim() ||
    !('timeZone' in schedule) ||
    !isTimeZone(schedule.timeZone) ||
    !('workingPeriods' in schedule) ||
    !Array.isArray(schedule.workingPeriods) ||
    !schedule.workingPeriods.every(isWorkingPeriod)
  ) {
    throw new Error('Invalid business schedule response.');
  }

  const { id, name, timeZone, workingPeriods } = schedule;
  return { specialists, schedule: { id, name, timeZone, workingPeriods } };
}

function isScheduleSpecialist(value: unknown): value is ScheduleSpecialist {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    isUuid(value.id) &&
    'name' in value &&
    typeof value.name === 'string' &&
    !!value.name.trim() &&
    'isActive' in value &&
    typeof value.isActive === 'boolean'
  );
}
