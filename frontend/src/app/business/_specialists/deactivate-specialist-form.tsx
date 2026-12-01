'use client';

import { Button } from '@astryxdesign/core/Button';
import { useActionState } from 'react';
import { deactivateSpecialist } from './business-specialists.actions';
import type {
  DeactivateSpecialistFormProps,
  SpecialistFormState,
} from './types/business-specialists.types';

export function DeactivateSpecialistForm({ specialistId }: DeactivateSpecialistFormProps) {
  const [state, action, pending] = useActionState<SpecialistFormState | null>(
    () => deactivateSpecialist(specialistId),
    null,
  );

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (
          !window.confirm(
            'Deactivate this specialist? Clients will no longer be able to book them. Existing bookings will be kept.',
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <Button
        type="submit"
        isDisabled={pending}
        variant="destructive"
        label={pending ? 'Deactivating…' : 'Deactivate'}
      />
      {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
    </form>
  );
}
