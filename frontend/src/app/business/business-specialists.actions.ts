'use server';

import { canViewBusinessDashboard } from '@/lib/business-dashboard-auth';
import { writeBusinessSpecialist } from '@/lib/business-specialists';
import { isUuid } from '@/lib/validation/uuid';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { SpecialistFormState } from './types/business-specialists.types';

export async function saveSpecialistName(
  specialistId: string | null,
  form: FormData,
): Promise<SpecialistFormState> {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    return { saved: false, message: 'Sign in again to save the specialist.' };
  }
  if (specialistId !== null && !isUuid(specialistId)) {
    return { saved: false, message: 'This specialist is unavailable.' };
  }

  const input = form.get('name');
  const name = typeof input === 'string' ? input.trim() : '';
  if (!name || name.length > 100 || /\p{Cc}/u.test(name)) {
    return { saved: false, message: 'Enter a name from 1 to 100 characters.' };
  }

  const status = await writeBusinessSpecialist({ name }, specialistId);
  if (status !== (specialistId === null ? 201 : 204)) {
    return {
      saved: false,
      message: 'The save could not be confirmed. Refresh the specialist list before trying again.',
    };
  }

  revalidatePath('/business');
  return { saved: true, message: specialistId === null ? 'Specialist added.' : 'Name saved.' };
}

export async function deactivateSpecialist(specialistId: string): Promise<SpecialistFormState> {
  if (!canViewBusinessDashboard((await headers()).get('authorization'))) {
    return { saved: false, message: 'Sign in again to deactivate the specialist.' };
  }
  if (!isUuid(specialistId)) {
    return { saved: false, message: 'This specialist is unavailable.' };
  }
  if ((await writeBusinessSpecialist({ isActive: false }, specialistId)) !== 204) {
    return { saved: false, message: 'Deactivation could not be confirmed. Refresh and try again.' };
  }

  revalidatePath('/business');
  return { saved: true, message: 'Specialist deactivated.' };
}
