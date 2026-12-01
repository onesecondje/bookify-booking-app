'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { authenticateOwner } from './owner.actions';
import styles from './owner-forms.module.css';
import type { OwnerAuthFormProps } from './types/owner-forms.types';

export function OwnerAuthForm({ mode }: OwnerAuthFormProps) {
  const registering = mode === 'register';
  const [message, action, pending] = useActionState(authenticateOwner.bind(null, mode), null);
  return (
    <section className={styles.card}>
      <h1>{registering ? 'Create your owner account' : 'Sign in to your business'}</h1>
      <form className={styles.form} action={action}>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" maxLength={254} required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 12 : undefined}
            maxLength={128}
            aria-describedby={registering ? 'owner-password-hint' : undefined}
            required
          />
          {registering && <small id="owner-password-hint">Use at least 12 characters.</small>}
        </label>
        {message && <p role="alert">{message}</p>}
        <button type="submit" disabled={pending}>
          {registering ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {registering ? (
        <p>
          Already have an account? <Link href="/business">Sign in</Link>
        </p>
      ) : (
        <p>
          New to Bookify? <Link href="/business?mode=register">Create an owner account</Link>
        </p>
      )}
    </section>
  );
}
