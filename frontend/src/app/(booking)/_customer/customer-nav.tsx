'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useActionState, useRef } from 'react';
import { signOutCustomer } from './customer.actions';
import { returnPath } from './return-path';
import type { CustomerNavProps } from './types/customer-auth.types';

export function CustomerNav({ name }: CustomerNavProps) {
  const path = usePathname();
  const search = useSearchParams();
  const menu = useRef<HTMLDetailsElement>(null);
  const [message, action, pending] = useActionState(signOutCustomer, null);
  if (name) {
    return (
      <details
        ref={menu}
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            event.currentTarget.open = false;
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary className="max-w-48 cursor-pointer truncate font-semibold">
          {name} <span aria-hidden="true">▾</span>
        </summary>
        <div className="absolute right-0 z-20 mt-3 grid w-48 gap-4 rounded-lg border border-solid border-border bg-surface p-4 shadow-lg">
          <Link
            href="/account"
            onClick={() => {
              if (menu.current) {
                menu.current.open = false;
              }
            }}
          >
            My account
          </Link>
          <form action={action}>
            <button className="cursor-pointer" type="submit" disabled={pending}>
              {pending ? 'Signing out…' : 'Sign out'}
            </button>
          </form>
          {message && (
            <p role="alert" className="text-error">
              {message}
            </p>
          )}
        </div>
      </details>
    );
  }
  if (path === '/login' || path === '/register') {
    return null;
  }
  const query = path.startsWith('/book/')
    ? '?' + new URLSearchParams({ returnTo: returnPath(`${path}?${search}`) })
    : '';
  return (
    <>
      <Link className="font-semibold" href={`/login${query}`}>
        Sign in
      </Link>
      <Link
        className="rounded-lg border border-solid border-border bg-surface px-4 py-2 font-semibold"
        href={`/register${query}`}
      >
        Sign up
      </Link>
    </>
  );
}
