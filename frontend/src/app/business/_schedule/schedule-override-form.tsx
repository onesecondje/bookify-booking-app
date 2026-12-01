'use client';

import { TextArea } from '@astryxdesign/core/TextArea';
import { Button } from '@astryxdesign/core/Button';
import { useActionState, useId, useState } from 'react';
import styles from '../dashboard.module.css';
import { saveScheduleOverride } from './schedule-override.actions';
import type { ScheduleOverrideFormProps, WorkingDayState } from './types/schedule-forms.types';

export function ScheduleOverrideForm({
  specialistId,
  date,
  initialHours,
  hasOverride,
}: ScheduleOverrideFormProps) {
  const [hours, setHours] = useState(initialHours);
  const hintId = useId();
  const [state, action, pending] = useActionState(
    async (_previous: WorkingDayState | null, form: FormData) => {
      const result = await saveScheduleOverride(specialistId, date, form);
      if (result.saved && form.get('intent') !== 'hours') {
        setHours('');
      }
      return result;
    },
    null,
  );

  return (
    <form className={styles.overrideForm} action={action}>
      <TextArea
        label={'Working hours for ' + date}
        htmlName="hours"
        rows={3}
        htmlMaxLength={20000}
        aria-describedby={hintId}
        value={hours}
        onChange={setHours}
        isDisabled={pending}
        width="100%"
      />
      <p id={hintId}>Enter one interval per line, for example 09:00-13:00.</p>
      <div className={styles.overrideActions}>
        <Button
          type="submit"
          name="intent"
          value="hours"
          isDisabled={pending}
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
      {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
    </form>
  );
}
