'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import { useActionState, useState } from 'react';
import { createOwnerBusiness } from './owner.actions';
import styles from './owner-forms.module.css';

export function CreateBusinessForm() {
  const [message, action, pending] = useActionState(createOwnerBusiness, null);
  const [name, setName] = useState('');
  const [timeZone, setTimeZone] = useState('');
  return (
    <section className={styles.card}>
      <h1>Create your business</h1>
      <form className={styles.form} action={action}>
        <TextInput
          {...{ required: true, maxLength: 100 }}
          label="Business name"
          htmlName="name"
          autoComplete="organization"
          value={name}
          onChange={setName}
          isRequired
          width="100%"
        />
        <TextInput
          {...{ required: true, maxLength: 100, list: 'owner-time-zones' }}
          label="Business time zone"
          htmlName="timeZone"
          description="Working hours and booking times use this time zone."
          value={timeZone}
          onChange={setTimeZone}
          placeholder="Europe/Warsaw"
          isRequired
          width="100%"
        />
        <datalist id="owner-time-zones">
          <option value="Europe/Warsaw" />
          <option value="Europe/Kyiv" />
          <option value="Europe/London" />
          <option value="UTC" />
        </datalist>
        {message && <p role="alert">{message}</p>}
        <Button type="submit" isDisabled={pending} variant="primary" label="Create business" />
      </form>
    </section>
  );
}
