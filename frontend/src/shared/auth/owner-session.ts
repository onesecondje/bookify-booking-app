import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getApiOrigin } from '@/shared/api-config';
import type { OwnerSession } from './types/owner-session.types';
import { isUuid } from '@/shared/validation/uuid';

export const ownerSessionCookie = 'bookify_owner_session';

export async function ownerApiRequest(
  path: 'register' | 'login' | 'session' | 'business',
  options: RequestInit = {},
) {
  return fetch(new URL(`/api/owners/${path}`, getApiOrigin()), {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
}

export async function getOwnerToken() {
  const token = (await cookies()).get(ownerSessionCookie)?.value;
  return token && /^owner_[a-f0-9]{64}$/.test(token) ? token : undefined;
}

export const getOwnerSession = cache(async (): Promise<OwnerSession | null> => {
  const token = await getOwnerToken();
  if (!token) {
    return null;
  }
  const response = await ownerApiRequest('session', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Unable to verify owner session.');
  }
  const { business } = await response.json();
  if (
    business !== null &&
    (!isUuid(business?.id) ||
      typeof business.name !== 'string' ||
      typeof business.timeZone !== 'string')
  ) {
    throw new Error('Invalid owner session response.');
  }
  return { token, business };
});
