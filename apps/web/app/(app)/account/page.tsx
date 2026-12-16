import type { Metadata } from 'next';
import { ProfileForm } from '@/features/accounts/components/profile-form';
import { SignOutButton } from '@/features/accounts/components/sign-out-button';
import { requireAccount } from '@/features/accounts/session';

export const metadata: Metadata = { title: 'Your account' };

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export default async function AccountPage() {
  const account = await requireAccount();
  const details = [
    ['Username', account.username],
    ['Email', account.email],
    ['Joined', dateFormat.format(new Date(account.createdAt))],
  ];

  return (
    <main className="mx-auto max-w-3xl px-6 py-12 sm:px-12">
      <h1 className="fade-up text-4xl font-semibold tracking-tight break-words">
        {account.displayName ?? account.username}
      </h1>
      <dl className="mt-8 divide-y divide-line border-y border-line">
        {details.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{label}</dt>
            <dd className="break-all tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-14 mb-5 text-xl font-semibold">Profile</h2>
      <ProfileForm account={account} />
      <div className="mt-14 border-t border-line pt-8">
        <SignOutButton />
      </div>
    </main>
  );
}
