import { Icon } from '@astryxdesign/core/Icon';
import { Popover } from '@astryxdesign/core/Popover';
import { useId } from 'react';
import { minutesPerHour } from './constants/working-time';
import type { WorkingTimePickerProps } from './types/schedule-forms.types';
import { formatWorkingTime } from './working-hours';
import { WorkingTimeColumn } from './working-time-column';

export function WorkingTimePicker({
  label,
  value,
  min,
  max,
  disabled,
  open,
  onOpenChange,
  onSelect,
}: WorkingTimePickerProps) {
  const labelId = useId();
  const valueId = useId();
  const firstHour = Math.floor(min / minutesPerHour);
  const lastHour = Math.floor(max / minutesPerHour);
  const minute = Math.min(max, Math.max(min, value ?? min));
  const hour = Math.floor(minute / minutesPerHour);
  const firstMinute = Math.max(min, hour * minutesPerHour);
  const lastMinute = Math.min(max, (hour + 1) * minutesPerHour - 1);

  return (
    <div className="grid min-w-0 gap-1">
      <span id={labelId} className="text-sm font-semibold">
        {label}
      </span>
      <Popover
        label={label}
        isOpen={open}
        isEnabled={!disabled}
        isModal={false}
        padding={2}
        width={148}
        onOpenChange={onOpenChange}
        content={
          open && (
            <div className="grid grid-cols-2 gap-2">
              <WorkingTimeColumn
                label="Hours"
                first={firstHour}
                last={lastHour}
                selected={hour}
                onSelect={(nextHour) => {
                  const nextMinute = nextHour * minutesPerHour + (minute % minutesPerHour);
                  onSelect(Math.min(max, Math.max(min, nextMinute)), 'hour');
                }}
              />
              <WorkingTimeColumn
                label="Minutes"
                first={firstMinute}
                last={lastMinute}
                selected={minute}
                getOptionLabel={formatWorkingTime}
                onSelect={(option) => onSelect(option, 'minute')}
              />
            </div>
          )
        }
      >
        {(trigger) => (
          <button
            {...trigger}
            type="button"
            disabled={disabled}
            aria-labelledby={`${labelId} ${valueId}`}
            className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-2 text-left text-sm text-primary disabled:cursor-default disabled:opacity-50"
          >
            <Icon icon="clock" size="sm" color="secondary" />
            <span id={valueId}>{value === null ? 'Select a time' : formatWorkingTime(value)}</span>
          </button>
        )}
      </Popover>
    </div>
  );
}
