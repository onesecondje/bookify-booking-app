import type { BusinessScheduleResponse } from './business-schedule.types';

export interface WeeklyScheduleProps {
  result: BusinessScheduleResponse | null;
  invalidSelection: boolean;
  navigationParams: URLSearchParams;
  overrideDate?: string | undefined;
}

export interface ScheduleOverridesProps {
  result: BusinessScheduleResponse | null;
  date: string | undefined;
  invalidSelection: boolean;
  invalidDate: boolean;
  navigationParams: URLSearchParams;
}

export interface ScheduleOverrideFormProps {
  specialistId: string;
  date: string;
  initialHours: string;
  hasOverride: boolean;
}

export interface WorkingDayFormProps {
  specialistId: string;
  weekday: number;
  day: string;
  initialHours: string;
}

export interface WorkingDayState {
  saved: boolean;
  message: string;
}
