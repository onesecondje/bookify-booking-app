export interface BusinessDashboardQuery {
  mode?: string | string[];
  signOutFailed?: string | string[];
  section?: string | string[];
  specialistId?: string | string[];
  bookingSpecialistId?: string | string[];
  bookingStatus?: string | string[];
  bookingPeriod?: string | string[];
  cursor?: string | string[];
  overrideDate?: string | string[];
}

export interface BusinessDashboardProps {
  searchParams: Promise<BusinessDashboardQuery>;
}
