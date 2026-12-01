import type { BusinessService } from '@/lib/types/business-services.types';
import type { BookingSelection } from '@/lib/types/booking-confirmation.types';

export type BookingAvailabilitySelection = Omit<BookingSelection, 'startsAt'>;

export interface ManualBookingFormProps {
  services: BusinessService[] | null;
}
