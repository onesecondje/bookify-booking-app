import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCustomer } from '@/shared/auth/customer-session';

export default async function AccountPage() {
  const customer = await getCustomer();
  if (!customer) {
    redirect('/login?returnTo=/account');
  }
  return (
    <section className="mx-auto grid max-w-lg gap-6 rounded-xl border border-solid border-border bg-surface p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">My account</h1>
      <dl className="grid gap-4 [overflow-wrap:anywhere]">
        <div>
          <dt className="text-sm text-secondary">Full name</dt>
          <dd>{customer.name}</dd>
        </div>
        <div>
          <dt className="text-sm text-secondary">Email</dt>
          <dd>{customer.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-secondary">Phone number</dt>
          <dd>{customer.phone}</dd>
        </div>
      </dl>
      <Link className="font-semibold underline underline-offset-4" href="/">
        Explore businesses
      </Link>
    </section>
  );
}
