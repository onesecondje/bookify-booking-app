'use client';

import { useActionState, useId, useState } from 'react';
import styles from './business-bookings.module.css';
import { saveScheduleOverride } from './schedule-override.actions';
import type { ScheduleOverrideFormProps } from './types/schedule-override.types';
import type { WorkingDayState } from './types/working-day.types';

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
      <label>
        Working hours for {date}
        <textarea
          name="hours"
          rows={3}
          maxLength={20000}
          aria-describedby={hintId}
          value={hours}
          onChange={(event) => setHours(event.target.value)}
          disabled={pending}
        />
      </label>
      <p id={hintId}>Enter one interval per line, for example 09:00-13:00.</p>
      <div className={styles.overrideActions}>
        <button type="submit" name="intent" value="hours" disabled={pending}>
          Save hours
        </button>
        <button type="submit" name="intent" value="day-off" disabled={pending}>
          Mark day off
        </button>
        {hasOverride && (
          <button type="submit" name="intent" value="weekly" disabled={pending}>
            Restore weekly hours
          </button>
        )}
      </div>
      {pending && <p role="status">Saving…</p>}
      {state && <p role={state.saved ? 'status' : 'alert'}>{state.message}</p>}
    </form>
  );
}
