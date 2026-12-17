import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button-link';
import { RefreshEvery } from '@/components/refresh-every';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { RecentBets } from '@/features/esports/components/recent-bets';
import { getBets } from '@/features/esports/data';

export const metadata: Metadata = { title: 'My bets' };

export default async function BetsPage() {
  await requireAccount();
  const bets = await getBets();
  const isOpen = ({ status, offered }: (typeof bets)[number]) => status === 'OPEN' || offered > 0;
  const groups = [
    { title: 'Open', bets: bets.filter(isOpen) },
    { title: 'Settled', bets: bets.filter((bet) => !isOpen(bet)) },
  ];
  return (
    <main className="max-w-4xl space-y-7 px-4 py-5 sm:px-6">
      <RefreshEvery seconds={5} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight">My bets</h1>
        <TextLink href="/analysis">Profit and loss</TextLink>
      </div>
      {bets.length === 0 ? (
        <div className="rounded-lg bg-surface px-4 py-8">
          <p className="mb-4 text-muted">
            You have not bet on a match. Your bets and their results appear here.
          </p>
          <ButtonLink href="/">Find a match</ButtonLink>
        </div>
      ) : (
        groups
          .filter((group) => group.bets.length > 0)
          .map((group) => (
            <section key={group.title}>
              <h2 className="mb-2 text-lg font-bold">{group.title}</h2>
              <RecentBets bets={group.bets} />
            </section>
          ))
      )}
    </main>
  );
}
