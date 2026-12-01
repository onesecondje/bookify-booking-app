'use client';

import { Button } from '@astryxdesign/core/Button';
import { useActionState, useState } from 'react';
import styles from '../dashboard.module.css';
import { saveScheduleOverride } from './schedule-override.actions';
import type { ScheduleOverrideFormProps, WorkingDayState } from './types/schedule-forms.types';
import { WorkingHoursEditor } from './working-hours-editor';
import {
  createWorkingHoursDraft,
  getWorkingHoursError,
  hasIncompleteWorkingHours,
} from './working-hours';

export function ScheduleOverrideForm({
  specialistId,
  date,
  initialHours,
  hasOverride,
}: ScheduleOverrideFormProps) {
  const [hours, setHours] = useState(() => createWorkingHoursDraft(initialHours));
  const [edited, setEdited] = useState(false);
  const error = getWorkingHoursError(hours);
  const [state, action, pending] = useActionState(
    async (_previous: WorkingDayState | null, form: FormData) => {
      const result = await saveScheduleOverride(specialistId, date, form);
      if (result.saved && form.get('intent') !== 'hours') {
        setHours([]);
      }
      setEdited(false);
      return result;
    },
    null,
  );

  return (
    <form className={styles.overrideForm} action={action}>
      <WorkingHoursEditor
        periods={hours}
        onChange={(periods) => {
          setHours(periods);
          setEdited(true);
        }}
        disabled={pending}
        error={error}
      />
      <div className={styles.overrideActions}>
        <Button
          type="submit"
          name="intent"
          value="hours"
          isDisabled={
            pending || hours.length === 0 || hasIncompleteWorkingHours(hours) || Boolean(error)
          }
          variant="secondary"
          label="Save hours"
        />
        <Button
          type="submit"
          name="intent"
          value="day-off"
          isDisabled={pending}
          variant="destructive"
          label="Mark day off"
        />
        {hasOverride && (
          <Button
            type="submit"
            name="intent"
            value="weekly"
            isDisabled={pending}
            variant="secondary"
            label="Restore weekly hours"
          />
        )}
      </div>
      {pending && <p role="status">Saving…</p>}
      {!edited && !pending && state && (
        <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>
      )}
    </form>
  );
}
