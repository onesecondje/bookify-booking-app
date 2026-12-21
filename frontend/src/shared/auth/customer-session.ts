import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getApiOrigin } from '@/shared/api-config';
import { isUuid } from '@/shared/validation/uuid';
import type { Customer } from './types/customer-session.types';

export const customerCookie = 'bookify_customer_session';

export function isCustomerToken(value: unknown): value is string {
  return typeof value === 'string' && /^customer_[a-f0-9]{64}$/.test(value);
}

export async function getCustomerToken() {
  const token = (await cookies()).get(customerCookie)?.value;
  return isCustomerToken(token) ? token : undefined;
}

export function customerApiRequest(path: 'login' | 'register' | 'session', options: RequestInit) {
  return fetch(new URL(`/api/customers/${path}`, getApiOrigin()), {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
}

export const getCustomer = cache(async (): Promise<Customer | null> => {
  const token = await getCustomerToken();
  if (!token) {
    return null;
  }
  const response = await customerApiRequest('session', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Unable to verify customer session.');
  }
  const { customer } = await response.json();
  if (
    !isUuid(customer?.id) ||
    typeof customer.name !== 'string' ||
    typeof customer.email !== 'string' ||
    typeof customer.phone !== 'string'
  ) {
    throw new Error('Invalid customer session response.');
  }
  return customer;
});
