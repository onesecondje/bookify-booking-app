import type { ServiceSummary } from '@/shared/catalogue/types/services.types';
import type { SpecialistSummary } from '@/shared/catalogue/types/specialists.types';

export interface BusinessServiceSpecialist extends SpecialistSummary {
  isActive: boolean;
}

export interface BusinessService extends ServiceSummary {
  isActive: boolean;
  specialists: BusinessServiceSpecialist[];
}

export type BusinessServiceUpdate = Pick<
  BusinessService,
  'name' | 'durationMinutes' | 'isActive'
> & {
  specialistIds?: string[];
};

export type BusinessServiceCreation = Pick<BusinessServiceUpdate, 'name' | 'durationMinutes'> & {
  specialistIds: string[];
};
