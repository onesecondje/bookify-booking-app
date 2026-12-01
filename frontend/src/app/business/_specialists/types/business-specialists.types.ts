import type { ManagedSpecialist } from '@/shared/catalogue/types/specialists.types';

export interface SpecialistFormProps {
  specialist?: ManagedSpecialist;
}

export interface DeactivateSpecialistFormProps {
  specialistId: string;
}

export interface SpecialistFormState {
  saved: boolean;
  message: string;
}
