'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import { ModalDialog } from '@/shared/ui/modal-dialog';
import { useActionState, useState } from 'react';
import styles from '../dashboard.module.css';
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
    <form className={styles.createForm} action={action}>
      {!specialist && (
        <p>Assign services and set working hours to make the new specialist bookable.</p>
      )}
      <fieldset disabled={pending}>
        <TextInput
          {...{ required: true, maxLength: 100 }}
          label="Name"
          htmlName="name"
          value={name}
          onChange={setName}
          isRequired
          width="100%"
        />
        <Button
          type="submit"
          variant="primary"
          isLoading={pending}
          label={specialist ? 'Save name' : 'Add specialist'}
        />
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
    <ModalDialog title={`Edit ${specialist.name}`} triggerLabel="Edit">
      {form}
    </ModalDialog>
  );
}
