'use client';

import { Selector } from '@astryxdesign/core/Selector';
import { useState } from 'react';
import type { FormSelectorProps } from './types/form-fields.types';

export function FormSelector({ defaultValue = '', ...props }: FormSelectorProps) {
  const [value, setValue] = useState(defaultValue);
  return <Selector {...props} value={value} onChange={setValue} />;
}
