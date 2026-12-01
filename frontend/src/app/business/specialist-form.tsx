'use client';

import { ModalDialog } from '@/components/modal-dialog';
import { useActionState, useState } from 'react';
import styles from './business-bookings.module.css';
import { saveSpecialistName } from './business-specialists.actions';
import type { SpecialistFormProps, SpecialistFormState } from './types/business-specialists.types';

export function SpecialistForm({ specialist }: SpecialistFormProps) {
  const [name, setName] = useState(specialist?.name ?? '');
  const [state, action, pending] = useActionState(
    async (_previous: SpecialistFormState | null, form: FormData) => {
      const result = await saveSpecialistName(specialist?.id ?? null, form);
      if (result.saved) {
        setName(specialist ? name.trim() : '');
      }
      return result;
    },
    null,
  );

  const form = (
    <form className={specialist ? undefined : styles.createForm} action={action}>
      {!specialist && (
        <p>Assign services and set working hours to make the new specialist bookable.</p>
      )}
      <fieldset disabled={pending}>
        <label>
          Name
          <input
            name="name"
            maxLength={100}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button type="submit">{specialist ? 'Save name' : 'Add specialist'}</button>
      </fieldset>
      {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
    </form>
  );

  if (!specialist) {
    return (
      <div className={styles.createEntry}>
        <ModalDialog title="Add specialist">{form}</ModalDialog>
      </div>
    );
  }

  return (
    <details className={styles.serviceEditor}>
      <summary>Edit {specialist.name}</summary>
      {form}
    </details>
  );
}
