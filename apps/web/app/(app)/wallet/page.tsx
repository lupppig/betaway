import { TOP_UP_BELOW } from '@betaway/contracts';
import type { Metadata } from 'next';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { EntryList } from '@/features/wallet/components/entry-list';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { TopUpButton } from '@/features/wallet/components/top-up-button';
import { getWallet, getWalletEntries, readBefore } from '@/features/wallet/data';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Wallet' };

export default async function WalletPage({ searchParams }: PageProps<'/wallet'>) {
  await requireAccount();
  const before = readBefore(await searchParams);
  const [wallet, page] = await Promise.all([getWallet(), getWalletEntries(before)]);
  if (!wallet) throw new Error('The session ended while the wallet was loading');

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 sm:px-12 lg:py-14">
      <h1 className="mb-3 text-4xl font-bold tracking-tight sm:text-5xl">Wallet</h1>
      <TestMoneyNotice />
      <dl className="mt-8 grid gap-2 sm:grid-cols-[1.6fr_1fr] sm:gap-3">
        <div className="flex flex-col-reverse rounded-md bg-lime p-5 text-ground sm:p-6">
          <dt className="mt-2 font-medium">Available</dt>
          <dd className="font-display text-4xl leading-none font-bold tabular-nums sm:text-6xl">
            {formatMoney(wallet.available)}
          </dd>
        </div>
        <div className="flex flex-col-reverse rounded-md bg-surface p-5 sm:p-6">
          <dt className="mt-2 font-medium">Staked in open matches</dt>
          <dd className="font-display text-3xl leading-none font-bold tabular-nums">
            {formatMoney(wallet.staked)}
          </dd>
        </div>
      </dl>
      {wallet.available < TOP_UP_BELOW && (
        <div className="mt-6">
          <TopUpButton />
        </div>
      )}
      <h2 className="mt-12 mb-4 text-2xl font-semibold">Transactions</h2>
      {page.entries.length > 0 ? (
        <EntryList entries={page.entries} />
      ) : (
        <p className="text-muted">There are no older transactions.</p>
      )}
      {(before || page.next) && (
        <nav aria-label="Transaction pages" className="mt-6 flex justify-between gap-6">
          {before ? <TextLink href="/wallet">Newest</TextLink> : <span />}
          {page.next && <TextLink href={`/wallet?before=${page.next}`}>Older</TextLink>}
        </nav>
      )}
    </main>
  );
}
