'use client';

import { useActionState } from 'react';
import { createOwnerBusiness } from './owner.actions';
import styles from './owner-forms.module.css';

export function CreateBusinessForm() {
  const [message, action, pending] = useActionState(createOwnerBusiness, null);
  return (
    <section className={styles.card}>
      <h1>Create your business</h1>
      <form className={styles.form} action={action}>
        <label>
          Business name
          <input name="name" autoComplete="organization" maxLength={100} required />
        </label>
        <label>
          Business time zone
          <input
            name="timeZone"
            list="owner-time-zones"
            placeholder="Europe/Warsaw"
            maxLength={100}
            required
          />
          <datalist id="owner-time-zones">
            <option value="Europe/Warsaw" />
            <option value="Europe/Kyiv" />
            <option value="Europe/London" />
            <option value="UTC" />
          </datalist>
          <small>Working hours and booking times use this time zone.</small>
        </label>
        {message && <p role="alert">{message}</p>}
        <button type="submit" disabled={pending}>
          Create business
        </button>
      </form>
    </section>
  );
}
