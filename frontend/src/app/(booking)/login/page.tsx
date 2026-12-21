import { AuthMode } from '@/shared/auth/enums/auth-mode.enum';
import { redirect } from 'next/navigation';
import { getCustomer } from '@/shared/auth/customer-session';
import { CustomerAuthForm } from '../_customer/customer-auth-form';
import { returnPath } from '../_customer/return-path';
import type { AuthPageProps } from '../_customer/types/customer-auth.types';

export const metadata = { title: 'Sign in | Bookify' };

export default async function LoginPage({ searchParams }: AuthPageProps) {
  const returnTo = returnPath((await searchParams).returnTo);
  if (await getCustomer()) {
    redirect(returnTo);
  }
  return <CustomerAuthForm mode={AuthMode.Login} returnTo={returnTo} />;
}
