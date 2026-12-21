'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { authenticateCustomer } from './customer.actions';
import type { AuthFormProps } from './types/customer-auth.types';

export function CustomerAuthForm({ mode, returnTo }: AuthFormProps) {
  const registering = mode === AuthMode.Register;
  const [message, action, pending] = useActionState(
    authenticateCustomer.bind(null, mode, returnTo),
    null,
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const field = { required: true, isRequired: true, width: '100%' };
  const passwordField = { ...field, minLength: 12, maxLength: 128, type: 'password' as const };
  const otherPage = registering ? '/login' : '/register';
  const query = new URLSearchParams({ returnTo });

  return (
    <section
      aria-labelledby="customer-auth-title"
      className="mx-auto grid max-w-md gap-6 rounded-xl border border-solid border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <h1 id="customer-auth-title" className="text-2xl font-semibold tracking-tight">
        {registering ? 'Create your customer account' : 'Sign in to your account'}
      </h1>
      <form className="grid gap-5" action={action} aria-busy={pending}>
        {registering && (
          <>
            <TextInput
              {...field}
              {...{ maxLength: 100 }}
              label="Full name"
              htmlName="name"
              autoComplete="name"
              value={name}
              onChange={setName}
            />
            <TextInput
              {...field}
              type="tel"
              {...{ maxLength: 40 }}
              label="Phone number"
              htmlName="phone"
              autoComplete="tel"
              value={phone}
              onChange={setPhone}
            />
          </>
        )}
        <TextInput
          {...field}
          type="email"
          {...{ maxLength: 254 }}
          label="Email"
          htmlName="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <TextInput
          {...passwordField}
          label="Password"
          htmlName="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          description={registering ? 'Use 12 to 128 characters.' : undefined}
          value={password}
          onChange={setPassword}
        />
        {registering && (
          <TextInput
            {...passwordField}
            label="Confirm password"
            htmlName="confirmation"
            autoComplete="new-password"
            value={confirmation}
            onChange={setConfirmation}
          />
        )}
        {message && <Banner status="error" title={message} role="alert" />}
        <Button
          type="submit"
          variant="primary"
          label={registering ? 'Create account' : 'Sign in'}
          isLoading={pending}
          width="100%"
        />
      </form>
      <p className="text-sm text-secondary">
        {registering ? 'Already have an account?' : 'New to Bookify?'}{' '}
        <Link
          className="font-semibold text-primary underline underline-offset-4"
          href={`${otherPage}?${query}`}
        >
          {registering ? 'Sign in' : 'Create account'}
        </Link>
      </p>
    </section>
  );
}
