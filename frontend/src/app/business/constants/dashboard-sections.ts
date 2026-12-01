import { DashboardSection } from '../enums/dashboard-section.enum';

export const dashboardSections = [
  { value: DashboardSection.Bookings, label: 'Bookings' },
  { value: DashboardSection.Services, label: 'Services' },
  { value: DashboardSection.Schedule, label: 'Schedule' },
] as const;
