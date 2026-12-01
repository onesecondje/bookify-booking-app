export interface BusinessDashboardProps {
  searchParams: Promise<{
    specialistId?: string | string[];
    bookingSpecialistId?: string | string[];
    bookingStatus?: string | string[];
    bookingPeriod?: string | string[];
    cursor?: string | string[];
    overrideDate?: string | string[];
  }>;
}
