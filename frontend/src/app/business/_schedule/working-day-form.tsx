'use client';

import { Button } from '@astryxdesign/core/Button';
import { ModalDialog } from '@/shared/ui/modal-dialog';
import { useActionState, useState } from 'react';
import type { WorkingDayFormProps, WorkingDayState } from './types/schedule-forms.types';
import { saveWorkingDay } from './working-day.actions';
import { WorkingHoursEditor } from './working-hours-editor';
import {
  createWorkingHoursDraft,
  getWorkingHoursError,
  hasIncompleteWorkingHours,
} from './working-hours';

export function WorkingDayForm({ specialistId, weekday, day, initialHours }: WorkingDayFormProps) {
  const [hours, setHours] = useState(() => createWorkingHoursDraft(initialHours));
  const [edited, setEdited] = useState(false);
  const [state, action, pending] = useActionState(
    async (previous: WorkingDayState | null, form: FormData) => {
      const result = await saveWorkingDay(specialistId, weekday, previous, form);
      setEdited(false);
      return result;
    },
    null,
  );
  const error = getWorkingHoursError(hours);

  return (
    <ModalDialog title={`Edit ${day}`} triggerLabel="Edit">
      <form className="grid gap-3" action={action}>
        <WorkingHoursEditor
          periods={hours}
          onChange={(periods) => {
            setHours(periods);
            setEdited(true);
          }}
          disabled={pending}
          error={error}
          emptyMessage="Day off"
        />
        <Button
          className="justify-self-start"
          type="submit"
          isDisabled={pending || hasIncompleteWorkingHours(hours) || Boolean(error)}
          variant="secondary"
          label={pending ? 'Saving…' : 'Save hours'}
        />
        {!edited && !pending && state && (
          <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>
        )}
      </form>
    </ModalDialog>
  );
}
