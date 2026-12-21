'use client';

import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { authenticateOwner } from './owner.actions';
import type { OwnerAuthFormProps } from './types/owner-forms.types';

export function OwnerAuthForm({ mode }: OwnerAuthFormProps) {
  const registering = mode === AuthMode.Register;
  const [message, action, pending] = useActionState(authenticateOwner.bind(null, mode), null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Astryx uses isRequired for its label. Native constraints reach the input via rest props.
  const emailConstraints = { required: true, maxLength: 254 };
  const passwordConstraints = {
    required: true,
    minLength: registering ? 12 : undefined,
    maxLength: 128,
  };

  return (
    <main className="min-h-dvh bg-body px-4 py-6 text-primary sm:px-8 sm:py-10 [font-family:var(--font-family-body)]">
      <Link className="text-sm font-semibold underline underline-offset-4" href="/">
        Bookify home
      </Link>
      <section
        aria-labelledby="owner-auth-title"
        className="mx-auto mt-8 grid w-full max-w-md gap-6 rounded-lg border border-solid border-border bg-surface p-6 shadow-sm sm:mt-14 sm:p-8"
      >
        <h1
          id="owner-auth-title"
          className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl"
        >
          {registering ? 'Create your owner account' : 'Sign in to your business'}
        </h1>
        <form className="grid gap-5" action={action} aria-busy={pending}>
          <TextInput
            {...emailConstraints}
            type="email"
            label="Email"
            htmlName="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            isRequired
            width="100%"
          />
          <TextInput
            {...passwordConstraints}
            type="password"
            label="Password"
            htmlName="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            description={registering ? 'Use at least 12 characters.' : undefined}
            value={password}
            onChange={setPassword}
            isRequired
            width="100%"
          />
          {message && <Banner status="error" title={message} role="alert" />}
          <Button
            type="submit"
            variant="primary"
            label={registering ? 'Create account' : 'Sign in'}
            isLoading={pending}
            width="100%"
          />
        </form>
        <p className="flex flex-wrap gap-x-1 text-sm text-secondary">
          {registering ? 'Already have an account?' : 'New to Bookify?'}
          <Link
            className="font-semibold text-primary underline underline-offset-4"
            href={registering ? '/business' : `/business?mode=${AuthMode.Register}`}
          >
            {registering ? 'Sign in' : 'Create an owner account'}
          </Link>
        </p>
      </section>
    </main>
  );
}
