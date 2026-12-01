'use client';

import { NumberInput } from '@astryxdesign/core/NumberInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import { ModalDialog } from '@/shared/ui/modal-dialog';
import { useActionState, useState } from 'react';
import styles from '../dashboard.module.css';
import { createService } from './business-services.actions';
import { ServiceSpecialistChoices } from './service-specialist-choices';
import type { ServiceCreateFormProps, ServiceFormState } from './types/service-forms.types';

export function ServiceCreateForm({ specialists }: ServiceCreateFormProps) {
  const [name, setName] = useState('');
  const [duration, setDuration] = useState<number | null>(null);
  const [specialistIds, setSpecialistIds] = useState<string[]>([]);
  const [state, action, pending] = useActionState(
    async (_previous: ServiceFormState | null, form: FormData) => {
      const result = await createService(form);
      if (result.saved) {
        setName('');
        setDuration(null);
        setSpecialistIds([]);
      }
      return result;
    },
    null,
  );

  return (
    <div className={styles.createEntry}>
      <ModalDialog title="Add service">
        <form className={styles.createForm} action={action}>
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
            <NumberInput
              label="Duration (minutes)"
              htmlName="durationMinutes"
              min={1}
              max={2147483647}
              step={1}
              value={duration}
              onChange={setDuration}
              isIntegerOnly
              isRequired
              hasClear
              width="100%"
            />
            <ServiceSpecialistChoices
              specialists={specialists}
              selectedIds={specialistIds}
              onToggle={(id, checked) =>
                setSpecialistIds((previous) =>
                  checked ? [...previous, id] : previous.filter((selected) => selected !== id),
                )
              }
            />
            <Button
              type="submit"
              isDisabled={pending || duration === null}
              variant="primary"
              label={pending ? 'Creating…' : 'Create service'}
            />
          </fieldset>
          {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
        </form>
      </ModalDialog>
    </div>
  );
}
