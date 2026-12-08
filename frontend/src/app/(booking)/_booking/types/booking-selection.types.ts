import type { ServiceSummary } from '@/shared/catalogue/types/services.types';
import type { BookingSelection } from '@/shared/booking/types/booking-confirmation.types';

type SearchParams = Record<string, string | string[] | undefined>;
export type SearchableServiceGridProps = {
  services: ServiceSummary[];
  selectedServiceId?: string;
  bookingPath: string;
};

type BookingSearchProps = { searchParams: Promise<SearchParams> };
export type ServiceCatalogueProps = BookingSearchProps & PublicBusinessProps;
export type PublicBookingPageProps = BookingSearchProps & {
  params: Promise<{ businessId: string }>;
};
export type PublicBusinessProps = { businessId?: string };

export type AppointmentSearchParams = PublicBusinessProps & {
  date: SearchParams[string];
  startsAt: SearchParams[string];
  bookingConflict: boolean;
};

export type SpecialistSelectionProps = AppointmentSearchParams & {
  service: ServiceSummary;
  specialistId: SearchParams[string];
};

export type AppointmentSelectionProps = AppointmentSearchParams & {
  serviceId: string;
  specialistId: string;
};

export type AvailabilitySlotsProps = Omit<AppointmentSelectionProps, 'date' | 'bookingConflict'> & {
  date: string;
};

export type BookingConfirmationProps = {
  selection: BookingSelection;
  timeLabel: string;
  timeZone: string;
};
