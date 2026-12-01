import type { BusinessScheduleResponse } from '@/lib/types/business-schedule.types';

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
