'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { customerAuthContent } from './constants/customer-auth-content';
import {
  customerAuthFields,
  initialCustomerAuthValues,
  requiredFieldProps,
} from './constants/customer-auth-fields';
import { authenticateCustomer } from './customer.actions';
import type { AuthFormProps, CustomerAuthFieldName } from './types/customer-auth.types';

export function CustomerAuthForm({ mode, returnTo }: AuthFormProps) {
  const fields = customerAuthFields[mode];
  const content = customerAuthContent[mode];
  const [message, action, pending] = useActionState(
    authenticateCustomer.bind(null, mode, returnTo),
    null,
  );
  const [values, setValues] = useState(initialCustomerAuthValues);
  const query = new URLSearchParams({ returnTo });

  function handleChange(field: CustomerAuthFieldName, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <section
      aria-labelledby="customer-auth-title"
      className="mx-auto grid max-w-md gap-6 rounded-xl border border-solid border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <h1 id="customer-auth-title" className="text-2xl font-semibold tracking-tight">
        {content.title}
      </h1>
      <form className="grid gap-5" action={action} aria-busy={pending}>
        {fields.map((field) => (
          <TextInput
            key={field.htmlName}
            {...requiredFieldProps}
            {...field}
            value={values[field.htmlName]}
            onChange={(value) => handleChange(field.htmlName, value)}
          />
        ))}
        {message && <Banner status="error" title={message} role="alert" />}
        <Button
          type="submit"
          variant="primary"
          label={content.submitLabel}
          isLoading={pending}
          width="100%"
        />
      </form>
      <p className="text-sm text-secondary">
        {content.prompt}{' '}
        <Link
          className="font-semibold text-primary underline underline-offset-4"
          href={`${content.linkHref}?${query}`}
        >
          {content.linkLabel}
        </Link>
      </p>
    </section>
  );
}
