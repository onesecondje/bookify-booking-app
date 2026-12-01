import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import styles from '../dashboard.module.css';
import type { ServiceSpecialistChoicesProps } from './types/service-forms.types';

export function ServiceSpecialistChoices({
  specialists,
  selectedIds,
  onToggle,
}: ServiceSpecialistChoicesProps) {
  return (
    <fieldset className={styles.specialistChoices}>
      <legend>Specialists</legend>
      {specialists.length === 0 && <p>No specialists available.</p>}
      {specialists.map(({ id, name, isActive }) => (
        <div key={id}>
          <CheckboxInput
            label={isActive ? name : name + ' (inactive)'}
            value={selectedIds.includes(id)}
            onChange={(checked) => onToggle(id, checked)}
          />
          {selectedIds.includes(id) && <input type="hidden" name="specialistIds" value={id} />}
        </div>
      ))}
    </fieldset>
  );
}
