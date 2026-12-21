import type { TextInput } from '@astryxdesign/core/TextInput';
import type { ComponentProps } from 'react';
import type { AuthMode } from '@/shared/auth/enums/auth-mode.enum';

export interface CustomerAuthValues {
  name: string;
  phone: string;
  email: string;
  password: string;
  confirmation: string;
}

export type CustomerAuthFieldName = keyof CustomerAuthValues;

export type CustomerAuthField = Pick<
  ComponentProps<typeof TextInput>,
  'label' | 'type' | 'autoComplete' | 'description'
> & {
  htmlName: CustomerAuthFieldName;
  minLength?: number;
  maxLength: number;
};

export interface CustomerAuthContent {
  title: string;
  submitLabel: string;
  prompt: string;
  linkLabel: string;
  linkHref: string;
}

export interface AuthFormProps {
  mode: AuthMode;
  returnTo: string;
}

export interface AuthPageProps {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}

export interface CustomerNavProps {
  name?: string;
}
