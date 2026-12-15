import { AvailabilityMonth } from './availability-month';
import { getMonthlyAvailability } from './monthly-availability.api';
import type { AppointmentCalendarProps } from './types/booking-selection.types';

export async function AppointmentCalendar({
  businessId,
  month,
  ...selection
}: AppointmentCalendarProps) {
  const availability = await getMonthlyAvailability(
    selection.serviceId,
    selection.specialistId,
    month,
    businessId,
  );
  if (!availability) {
    return <p role="status">We couldn’t load available dates. Refresh the page to try again.</p>;
  }
  return <AvailabilityMonth {...selection} availability={availability} />;
}
