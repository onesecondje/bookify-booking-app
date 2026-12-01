import { Button } from '@astryxdesign/core/Button';
import { minutesPerDay } from './constants/working-time';
import type { WorkingHoursRowProps } from './types/schedule-forms.types';
import { WorkingTimePicker } from './working-time-picker';

export function WorkingHoursRow({
  period,
  intervalNumber,
  disabled,
  openField,
  onOpenChange,
  onSelect,
  onRemove,
}: WorkingHoursRowProps) {
  return (
    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <WorkingTimePicker
        label="Start time"
        value={period.startMinute}
        min={0}
        max={(period.endMinute ?? minutesPerDay) - 1}
        disabled={disabled}
        open={openField === 'start'}
        onOpenChange={(open) => onOpenChange('start', open)}
        onSelect={(minute, unit) => onSelect('start', minute, unit)}
      />
      <WorkingTimePicker
        label="End time"
        value={period.endMinute}
        min={(period.startMinute ?? 0) + 1}
        max={minutesPerDay}
        disabled={disabled}
        open={openField === 'end'}
        onOpenChange={(open) => onOpenChange('end', open)}
        onSelect={(minute, unit) => onSelect('end', minute, unit)}
      />
      <Button
        type="button"
        variant="ghost"
        label="Remove"
        aria-label={`Remove interval ${intervalNumber}`}
        isDisabled={disabled}
        className="justify-self-start"
        onClick={onRemove}
      />
    </div>
  );
}
