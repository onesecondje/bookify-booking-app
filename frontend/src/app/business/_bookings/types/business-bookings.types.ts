export type BusinessBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  approvedAt: string | null;
  cancelledAt: string | null;
  customerName: string | null;
  customerPhone: string | null;
  service: { id: string; name: string };
  specialist: { id: string; name: string };
};

export type BusinessBookingAction = 'approve' | 'reject' | 'cancel';

export type BusinessBookingsPage = {
  timeZone: string;
  asOf: string;
  bookings: BusinessBooking[];
  nextCursor: string | null;
};
import type { BookingFilter } from '../enums/booking-filter.enum';
import type { BookingPeriod } from '../enums/booking-period.enum';

export type BusinessBookingQuery = {
  filter: BookingFilter;
  period: BookingPeriod;
  cursor?: string | undefined;
  specialistId?: string | undefined;
};
