import type { BusinessService } from '../../_services/types/business-services.types';
import type { BookingSelection } from '@/shared/booking/types/booking-confirmation.types';

export type BookingAvailabilitySelection = Omit<BookingSelection, 'startsAt'>;

export interface ManualBookingFormProps {
  services: BusinessService[] | null;
}

export type CancelBookingFormProps = { bookingId: string };

export interface ReviewBookingFormProps {
  bookingId: string;
}

export interface RescheduleBookingFormProps {
  bookingId: string;
  expectedStartsAt: string;
}
