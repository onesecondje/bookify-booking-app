import { Button } from '@astryxdesign/core/Button';
import { useState } from 'react';
import type {
  WorkingHoursEditorProps,
  WorkingTimeField,
  WorkingTimeUnit,
} from './types/schedule-forms.types';
import { hasIncompleteWorkingHours, serializeWorkingHours } from './working-hours';
import { WorkingHoursRow } from './working-hours-row';

export function WorkingHoursEditor({
  periods,
  onChange,
  disabled,
  error,
  emptyMessage,
}: WorkingHoursEditorProps) {
  const [activePicker, setActivePicker] = useState<{
    periodId: number;
    field: WorkingTimeField;
  } | null>(null);

  function updatePicker(periodId: number, field: WorkingTimeField, open: boolean) {
    setActivePicker((current) => {
      if (open) {
        return { periodId, field };
      }
      return current?.periodId === periodId && current.field === field ? null : current;
    });
  }

  function selectTime(
    periodId: number,
    field: WorkingTimeField,
    minute: number,
    unit: WorkingTimeUnit,
  ) {
    const key = field === 'start' ? 'startMinute' : 'endMinute';
    onChange(periods.map((row) => (row.id === periodId ? { ...row, [key]: minute } : row)));
    if (unit === 'minute') {
      setActivePicker(field === 'start' ? { periodId, field: 'end' } : null);
    }
  }

  return (
    <fieldset className="grid w-full min-w-0 max-w-md gap-2 border-0">
      <legend className="sr-only">Working hours</legend>
      <input type="hidden" name="hours" value={serializeWorkingHours(periods)} />
      {periods.length === 0 && emptyMessage && <p>{emptyMessage}</p>}
      {periods.map((period, index) => (
        <WorkingHoursRow
          key={period.id}
          period={period}
          intervalNumber={index + 1}
          disabled={disabled}
          openField={activePicker?.periodId === period.id ? activePicker.field : undefined}
          onOpenChange={(field, open) => updatePicker(period.id, field, open)}
          onSelect={(field, minute, unit) => selectTime(period.id, field, minute, unit)}
          onRemove={() => {
            setActivePicker(null);
            onChange(periods.filter(({ id }) => id !== period.id));
          }}
        />
      ))}
      {error && <p role="status">{error}</p>}
      <Button
        type="button"
        variant="secondary"
        label="Add interval"
        isDisabled={disabled || hasIncompleteWorkingHours(periods) || Boolean(error)}
        className="justify-self-start"
        onClick={() => {
          const id = periods.reduce((next, period) => Math.max(next, period.id + 1), 0);
          onChange([...periods, { id, startMinute: null, endMinute: null }]);
        }}
      />
    </fieldset>
  );
}
