import type { AuthMode } from '@/shared/auth/enums/auth-mode.enum';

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
