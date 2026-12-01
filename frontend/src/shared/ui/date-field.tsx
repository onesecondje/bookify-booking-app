'use client';

import type { ISODateString } from '@astryxdesign/core/Calendar';
import { DateInput } from '@astryxdesign/core/DateInput';
import { useState } from 'react';
import { isLocalDate } from '@/shared/validation/local-date';
import type { DateFieldProps } from './types/form-fields.types';

export function DateField({
  label,
  name,
  defaultValue,
  value,
  onChange,
  invalidMessageId,
}: DateFieldProps) {
  const [selected, setSelected] = useState(defaultValue ?? '');
  const date = value ?? selected;

  return (
    <>
      <DateInput
        label={label}
        presentation="popover"
        controlClassName="[&_input]:cursor-pointer [&_input]:select-none"
        ref={(input) => {
          if (input) {
            // Keep the calendar interactive while making the text field read-only.
            input.readOnly = true;
          }
        }}
        isRequired
        aria-describedby={invalidMessageId}
        status={invalidMessageId ? { type: 'error' } : undefined}
        value={isLocalDate(date) ? (date as ISODateString) : undefined}
        onChange={(next) => {
          setSelected(next ?? '');
          onChange?.(next ?? '');
        }}
      />
      {name && <input type="hidden" name={name} value={date} />}
    </>
  );
}
