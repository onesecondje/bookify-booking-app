import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import type { CustomerAuthContent } from '../types/customer-auth.types';

export const customerAuthContent = {
  [AuthMode.Login]: {
    title: 'Sign in to your account',
    submitLabel: 'Sign in',
    prompt: 'New to Bookify?',
    linkLabel: 'Create account',
    linkHref: '/register',
  },
  [AuthMode.Register]: {
    title: 'Create your customer account',
    submitLabel: 'Create account',
    prompt: 'Already have an account?',
    linkLabel: 'Sign in',
    linkHref: '/login',
  },
} as const satisfies Record<AuthMode, CustomerAuthContent>;
