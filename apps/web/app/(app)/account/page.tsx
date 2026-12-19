import type { Metadata } from 'next';
import { TextLink } from '@/components/text-link';
import { ProfileForm } from '@/features/accounts/components/profile-form';
import { SignOutButton } from '@/features/accounts/components/sign-out-button';
import { requireAccount } from '@/features/accounts/session';
import { BlockedPlayers } from '@/features/safety/components/blocked-players';
import { getBlockedPlayers } from '@/features/safety/data';

export const metadata: Metadata = { title: 'Your account' };

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export default async function AccountPage() {
  const [account, blocked] = await Promise.all([requireAccount(), getBlockedPlayers()]);
  const details = [
    ['Alias', account.alias],
    ['Username', account.username],
    ['Email', account.email],
    ['Joined', dateFormat.format(new Date(account.createdAt))],
  ];

  return (
    <main className="max-w-3xl px-4 py-5 sm:px-6">
      <h1 className="text-2xl font-extrabold tracking-tight break-words">
        {account.displayName ?? account.username}
      </h1>
      <dl className="mt-4 divide-y divide-line rounded-lg bg-surface px-4">
        {details.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{label}</dt>
            <dd className="break-all tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-prose text-sm text-muted">
        Other players see you as {account.alias}: in the lobby, in games, in chat and on records.
        Your username and display name stay private, except in a room where you choose to show your
        name.
      </p>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
        <TextLink href="/analysis">Profit and loss</TextLink>
        <TextLink href="/record">Your record</TextLink>
        <TextLink href="/wallet">Your wallet</TextLink>
      </p>
      <h2 className="mt-8 mb-4 text-lg font-bold">Profile</h2>
      <ProfileForm account={account} />
      <h2 className="mt-8 text-lg font-bold">Blocked players</h2>
      <p className="mt-1 mb-4 max-w-prose text-sm text-muted">
        You do not see their chat, and the lobby never pairs you with them.
      </p>
      <BlockedPlayers players={blocked} />
      <div className="mt-10 border-t border-line pt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
