import type { SpecialistSummary } from '@/shared/catalogue/types/specialists.types';

export interface WorkingHours {
  startMinute: number;
  endMinute: number;
}

export interface WorkingPeriod extends WorkingHours {
  weekday: number;
}

export interface ScheduleOverrideResponse {
  date: string;
  override: { periods: WorkingHours[] } | null;
}

export interface BusinessSchedule extends SpecialistSummary {
  timeZone: string;
  workingPeriods: WorkingPeriod[];
}

export interface ScheduleSpecialist extends SpecialistSummary {
  isActive: boolean;
}

export interface BusinessScheduleResponse {
  specialists: ScheduleSpecialist[];
  schedule: BusinessSchedule | null;
}
