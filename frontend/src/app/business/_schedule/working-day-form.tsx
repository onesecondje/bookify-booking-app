'use client';

import { TextArea } from '@astryxdesign/core/TextArea';
import { Button } from '@astryxdesign/core/Button';
import { ModalDialog } from '@/shared/ui/modal-dialog';
import { useActionState, useId, useState } from 'react';
import type { WorkingDayFormProps } from './types/schedule-forms.types';
import { saveWorkingDay } from './working-day.actions';

export function WorkingDayForm({ specialistId, weekday, day, initialHours }: WorkingDayFormProps) {
  const [state, action, pending] = useActionState(
    saveWorkingDay.bind(null, specialistId, weekday),
    null,
  );
  const [hours, setHours] = useState(initialHours);
  const hintId = useId();

  return (
    <ModalDialog title={`Edit ${day}`} triggerLabel="Edit">
      <form className="grid gap-3" action={action}>
        <TextArea
          label={'Working hours for ' + day}
          htmlName="hours"
          rows={3}
          htmlMaxLength={20000}
          aria-describedby={hintId}
          value={hours}
          onChange={setHours}
          isDisabled={pending}
          width="100%"
        />
        <p id={hintId}>
          Enter one interval per line, for example 09:00-13:00. Leave blank for a day off.
        </p>
        <Button
          className="justify-self-start"
          type="submit"
          isDisabled={pending}
          variant="secondary"
          label={pending ? 'Saving…' : 'Save hours'}
        />
        {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
      </form>
    </ModalDialog>
  );
}
