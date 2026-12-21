'use server';

import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { getOwnerToken, ownerApiRequest, ownerSessionCookie } from '@/shared/auth/owner-session';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function authenticateOwner(mode: AuthMode, _message: string | null, form: FormData) {
  if (mode !== AuthMode.Login && mode !== AuthMode.Register) {
    return 'Invalid authentication mode.';
  }
  try {
    const response = await ownerApiRequest(mode === AuthMode.Register ? 'register' : 'login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });
    const payload = await response.json();
    if (!response.ok) {
      return typeof payload.error === 'string' ? payload.error : 'Try again in a moment.';
    }

    const expires = new Date(payload.expiresAt);
    if (
      typeof payload.token !== 'string' ||
      !/^owner_[a-f0-9]{64}$/.test(payload.token) ||
      !Number.isFinite(expires.getTime())
    ) {
      throw new Error('Invalid sign-in response.');
    }
    // Secure cookies require HTTPS. Allow plain HTTP for the local development server.
    const host = (await headers()).get('host') ?? '';
    const localDev =
      process.env.NODE_ENV === 'development' && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    (await cookies()).set(ownerSessionCookie, payload.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: !localDev,
      expires,
      path: '/',
    });
  } catch {
    return 'Sign-in is temporarily unavailable. Try again in a moment.';
  }
  redirect('/business');
}

export async function createOwnerBusiness(_message: string | null, form: FormData) {
  const token = await getOwnerToken();
  if (!token) {
    redirect('/business');
  }
  try {
    const response = await ownerApiRequest('business', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.get('name'), timeZone: form.get('timeZone') }),
    });
    if (response.status !== 201 && ![401, 409].includes(response.status)) {
      const { error } = await response.json();
      return response.status === 400 && typeof error === 'string'
        ? error
        : 'Could not create your business. Try again in a moment.';
    }
  } catch {
    return 'Could not create your business. Try again in a moment.';
  }
  redirect('/business');
}

export async function signOutOwner() {
  const token = await getOwnerToken();
  if (token) {
    const revoked = await ownerApiRequest('session', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).then(
      (response) => response.ok,
      () => false,
    );
    if (!revoked) {
      redirect('/business?signOutFailed=1');
    }
  }
  (await cookies()).delete(ownerSessionCookie);
  redirect('/business');
}
