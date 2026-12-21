'use server';

import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  customerApiRequest,
  customerCookie,
  getCustomerToken,
  isCustomerToken,
} from '@/shared/auth/customer-session';
import { returnPath } from './return-path';

export async function authenticateCustomer(
  mode: AuthMode,
  returnTo: string,
  _message: string | null,
  form: FormData,
) {
  if (mode !== AuthMode.Login && mode !== AuthMode.Register) {
    return 'Invalid authentication mode.';
  }
  const registering = mode === AuthMode.Register;
  const password = form.get('password');
  if (registering && password !== form.get('confirmation')) {
    return 'Passwords do not match.';
  }
  try {
    const response = await customerApiRequest(registering ? 'register' : 'login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: form.get('email'),
        password,
        ...(registering && { name: form.get('name'), phone: form.get('phone') }),
      }),
    });
    if (response.status === 429) {
      return 'Too many attempts. Please try again later.';
    }
    const payload = await response.json();
    if (!response.ok) {
      return [400, 401, 409].includes(response.status) && typeof payload.error === 'string'
        ? payload.error
        : 'Please try again in a moment.';
    }
    const expires = new Date(payload.expiresAt);
    if (!isCustomerToken(payload.token) || !(expires.getTime() > Date.now())) {
      return 'Invalid sign-in response. Please try again.';
    }
    const host = (await headers()).get('host') ?? '';
    const localDev =
      process.env.NODE_ENV === 'development' && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    (await cookies()).set(customerCookie, payload.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: !localDev,
      expires,
      path: '/',
    });
  } catch {
    return 'Sign-in is temporarily unavailable. Try again in a moment.';
  }
  redirect(returnPath(returnTo));
}

export async function signOutCustomer(): Promise<string | null> {
  const token = await getCustomerToken();
  if (token) {
    const revoked = await customerApiRequest('session', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).then(
      (response) => response.ok,
      () => false,
    );
    if (!revoked) {
      return 'Could not sign out. Please try again.';
    }
  }
  (await cookies()).delete(customerCookie);
  redirect('/');
}
