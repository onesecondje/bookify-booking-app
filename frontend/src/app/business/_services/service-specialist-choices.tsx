import { Tokenizer } from '@astryxdesign/core/Tokenizer';
import { createStaticSource } from '@astryxdesign/core/Typeahead';
import { useMemo } from 'react';
import type { ServiceSpecialistChoicesProps } from './types/service-forms.types';

export function ServiceSpecialistChoices({
  specialists,
  selectedIds,
  onChange,
}: ServiceSpecialistChoicesProps) {
  const items = useMemo(
    () =>
      specialists.map(({ id, name, isActive }) => ({
        id,
        label: isActive ? name : `${name} (inactive)`,
      })),
    [specialists],
  );
  const searchSource = useMemo(() => createStaticSource(items), [items]);
  const selected = useMemo(() => {
    const ids = new Set(selectedIds);
    return items.filter(({ id }) => ids.has(id));
  }, [items, selectedIds]);

  if (items.length === 0) {
    return <p>No specialists available.</p>;
  }

  return (
    <Tokenizer
      label="Specialists"
      htmlName="specialistIds"
      placeholder="Search specialists"
      searchSource={searchSource}
      value={selected}
      onChange={(selected) => onChange(selected.map(({ id }) => id))}
      hasEntriesOnFocus
      controlClassName="[&_.astryx-token>button]:appearance-none [&_.astryx-token>button]:border-0 [&_.astryx-token>button]:bg-transparent"
      width="100%"
    />
  );
}
