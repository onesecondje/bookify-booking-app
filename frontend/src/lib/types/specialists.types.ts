import type { SpecialistsLoadStatus } from '../../enums/specialists-load-status.enum';

export type SpecialistSummary = {
  id: string;
  name: string;
};

export type ManagedSpecialist = SpecialistSummary & { isActive: boolean };
export type SpecialistUpdate = { name: string } | { isActive: false };

export type SpecialistsResult =
  | { status: SpecialistsLoadStatus.Ready; specialists: SpecialistSummary[] }
  | {
      status:
        | SpecialistsLoadStatus.InvalidServiceId
        | SpecialistsLoadStatus.BusinessNotFound
        | SpecialistsLoadStatus.ServiceNotFound
        | SpecialistsLoadStatus.Unavailable;
    };
