import type { Booking } from '../../generated/prisma/client.js';
import type { parseLocalDate } from '../../validation/local-date.js';
import type { BookingPeriod } from '../enums/booking-period.enum.js';
import type { BusinessBookingFilter } from '../enums/business-booking-filter.enum.js';

export type BookingSelection = Pick<Booking, 'businessId' | 'serviceId' | 'specialistId'>;
export type BookingContact = { customerName: string; customerPhone: string };
export type BookingRequest = BookingSelection &
  BookingContact & {
    customerId: string | null;
    date: NonNullable<ReturnType<typeof parseLocalDate>>;
    startsAt: string;
  };
export type CreatedBooking = BookingSelection & Pick<Booking, 'id' | 'startsAt' | 'endsAt'>;

export type BusinessBookingQuery = {
  filter: BusinessBookingFilter;
  period: BookingPeriod;
  cursor?: string | undefined;
  specialistId?: string | undefined;
};
