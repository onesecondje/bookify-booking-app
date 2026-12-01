import type { SelectorOptionData } from '@astryxdesign/core/Selector';

export type DateFieldProps = {
  label: string;
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (date: string) => void;
  invalidMessageId?: string;
};

export type FormSelectorProps = {
  label: string;
  htmlName: string;
  options: SelectorOptionData[];
  defaultValue?: string;
  placeholder?: string;
  isRequired?: boolean;
};
