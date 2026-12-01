import type { BusinessScheduleResponse } from '@/lib/types/business-schedule.types';
import type { BookingFilter } from '@/enums/booking-filter.enum';
import type { BookingPeriod } from '@/enums/booking-period.enum';

export interface WeeklyScheduleProps {
  result: BusinessScheduleResponse | null;
  invalidSelection: boolean;
  bookingFilter: BookingFilter;
  bookingPeriod: BookingPeriod;
  bookingCursor?: string | undefined;
  overrideDate?: string | undefined;
}
