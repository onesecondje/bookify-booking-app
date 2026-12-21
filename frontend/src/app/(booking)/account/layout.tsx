import { redirect } from 'next/navigation';
import { getCustomer } from '@/shared/auth/customer-session';
import type { AppLayoutProps } from '../../types/layout.types';

export const metadata = { title: 'My account | Bookify' };

export default async function AccountLayout({ children }: AppLayoutProps) {
  if (!(await getCustomer())) {
    redirect('/login?returnTo=/account');
  }
  return children;
}
