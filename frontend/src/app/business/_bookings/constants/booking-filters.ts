import { BookingFilter } from '../enums/booking-filter.enum';

export const bookingFilters = [
  {
    value: BookingFilter.All,
    label: 'All bookings',
    emptyMessage: 'No upcoming bookings.',
  },
  {
    value: BookingFilter.Pending,
    label: 'Pending requests',
    emptyMessage: 'No upcoming pending requests.',
  },
  {
    value: BookingFilter.Confirmed,
    label: 'Confirmed bookings',
    emptyMessage: 'No upcoming confirmed bookings.',
  },
  {
    value: BookingFilter.Rejected,
    label: 'Rejected bookings',
    emptyMessage: 'No upcoming rejected bookings.',
  },
] as const;
