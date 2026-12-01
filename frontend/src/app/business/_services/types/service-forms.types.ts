import type { BusinessService, BusinessServiceSpecialist } from './business-services.types';

export interface ServiceCreateFormProps {
  specialists: BusinessServiceSpecialist[];
}

export interface ServiceEditFormProps {
  service: BusinessService;
  specialists: BusinessServiceSpecialist[] | null;
}

export interface ServiceSpecialistChoicesProps {
  specialists: BusinessServiceSpecialist[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export interface ServiceFormState {
  saved: boolean;
  message: string;
}
