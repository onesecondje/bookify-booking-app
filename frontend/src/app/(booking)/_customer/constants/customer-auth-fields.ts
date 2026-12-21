import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import type { CustomerAuthField, CustomerAuthValues } from '../types/customer-auth.types';

export const initialCustomerAuthValues: CustomerAuthValues = {
  name: '',
  phone: '',
  email: '',
  password: '',
  confirmation: '',
};

// Astryx labels use isRequired, while the native input uses required.
export const requiredFieldProps = { required: true, isRequired: true, width: '100%' } as const;

const emailField = {
  htmlName: 'email',
  label: 'Email',
  type: 'email',
  autoComplete: 'email',
  maxLength: 254,
} as const;

const passwordField = {
  htmlName: 'password',
  label: 'Password',
  type: 'password',
  minLength: 12,
  maxLength: 128,
} as const;

export const customerAuthFields = {
  [AuthMode.Login]: [emailField, { ...passwordField, autoComplete: 'current-password' }],
  [AuthMode.Register]: [
    { htmlName: 'name', label: 'Full name', autoComplete: 'name', maxLength: 100 },
    { htmlName: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel', maxLength: 40 },
    emailField,
    { ...passwordField, autoComplete: 'new-password', description: 'Use 12 to 128 characters.' },
    {
      ...passwordField,
      htmlName: 'confirmation',
      label: 'Confirm password',
      autoComplete: 'new-password',
    },
  ],
} as const satisfies Record<AuthMode, readonly CustomerAuthField[]>;
