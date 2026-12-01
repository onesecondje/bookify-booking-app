import type { BusinessScheduleResponse, WorkingHours } from './business-schedule.types';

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
  initialHours: WorkingHours[];
  hasOverride: boolean;
}

export interface WorkingDayFormProps {
  specialistId: string;
  weekday: number;
  day: string;
  initialHours: WorkingHours[];
}

export interface WorkingHoursDraft {
  id: number;
  startMinute: number | null;
  endMinute: number | null;
}

export interface WorkingHoursEditorProps {
  periods: WorkingHoursDraft[];
  onChange: (periods: WorkingHoursDraft[]) => void;
  disabled: boolean;
  error?: string;
  emptyMessage?: string;
}

export type WorkingTimeField = 'start' | 'end';
export type WorkingTimeUnit = 'hour' | 'minute';

export interface WorkingHoursRowProps {
  period: WorkingHoursDraft;
  intervalNumber: number;
  disabled: boolean;
  openField?: WorkingTimeField;
  onOpenChange: (field: WorkingTimeField, open: boolean) => void;
  onSelect: (field: WorkingTimeField, minute: number, unit: WorkingTimeUnit) => void;
  onRemove: () => void;
}

export interface WorkingTimePickerProps {
  label: string;
  value: number | null;
  min: number;
  max: number;
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (minute: number, unit: WorkingTimeUnit) => void;
}

export interface WorkingTimeColumnProps {
  label: string;
  first: number;
  last: number;
  selected: number;
  onSelect: (value: number) => void;
  getOptionLabel?: (value: number) => string;
}

export interface WorkingDayState {
  saved: boolean;
  message: string;
}
