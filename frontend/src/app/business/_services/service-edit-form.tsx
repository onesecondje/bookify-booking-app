'use client';

import { Selector } from '@astryxdesign/core/Selector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import { ModalDialog } from '@/shared/ui/modal-dialog';
import { useActionState, useState } from 'react';
import styles from '../dashboard.module.css';
import { saveService } from './business-services.actions';
import { ServiceSpecialistChoices } from './service-specialist-choices';
import type { ServiceEditFormProps } from './types/service-forms.types';

export function ServiceEditForm({ service, specialists }: ServiceEditFormProps) {
  const [state, action, pending] = useActionState(saveService.bind(null, service.id), null);
  const [name, setName] = useState(service.name);
  const [duration, setDuration] = useState<number | null>(service.durationMinutes);
  const [isActive, setIsActive] = useState(String(service.isActive));
  const [specialistIds, setSpecialistIds] = useState(() => service.specialists.map(({ id }) => id));
  const specialistChoices = specialists && [
    ...specialists,
    ...service.specialists.filter(
      ({ id }) => !specialists.some((specialist) => specialist.id === id),
    ),
  ];

  return (
    <ModalDialog title={`Edit ${service.name}`} triggerLabel="Edit">
      <form className={styles.createForm} action={action}>
        <fieldset disabled={pending}>
          <legend>Service details</legend>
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
          <Selector
            label="Status"
            htmlName="isActive"
            value={isActive}
            onChange={setIsActive}
            options={[
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ]}
            width="100%"
          />
          {specialistChoices === null ? (
            <p>Specialists are unavailable. Refresh the page to edit assignments.</p>
          ) : (
            <>
              <input type="hidden" name="editSpecialists" value="true" />
              <ServiceSpecialistChoices
                specialists={specialistChoices}
                selectedIds={specialistIds}
                onToggle={(id, checked) =>
                  setSpecialistIds((previous) =>
                    checked ? [...previous, id] : previous.filter((selected) => selected !== id),
                  )
                }
              />
            </>
          )}
          <Button
            type="submit"
            isDisabled={pending || duration === null}
            variant="secondary"
            label={pending ? 'Saving…' : 'Save service'}
          />
        </fieldset>
        {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
      </form>
    </ModalDialog>
  );
}
