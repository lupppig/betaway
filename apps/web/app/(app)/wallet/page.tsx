import { LockKeyIcon, WalletIcon } from '@phosphor-icons/react/dist/ssr';
import type { Metadata } from 'next';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { CryptoDeposit } from '@/features/crypto/components/crypto-deposit';
import { CryptoDeposits } from '@/features/crypto/components/crypto-deposits';
import { getCryptoAssets, getCryptoDeposits } from '@/features/crypto/data';
import { PaymentForm } from '@/features/payments/components/payment-form';
import { PendingPayments } from '@/features/payments/components/pending-payments';
import { getPendingPayments } from '@/features/payments/data';
import { EntryList } from '@/features/wallet/components/entry-list';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { getWallet, getWalletEntries, readBefore } from '@/features/wallet/data';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Wallet' };

export default async function WalletPage({ searchParams }: PageProps<'/wallet'>) {
  await requireAccount();
  const before = readBefore(await searchParams);
  const [wallet, page, pending, crypto, cryptoDeposits] = await Promise.all([
    getWallet(),
    getWalletEntries(before),
    getPendingPayments(),
    getCryptoAssets(),
    getCryptoDeposits(),
  ]);
  if (!wallet) throw new Error('The session ended while the wallet was loading');

  return (
    <main className="max-w-6xl px-4 py-5 sm:px-6">
      <h1 className="text-2xl font-extrabold">Wallet</h1>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-6">
          <section aria-label="Balance" className="rounded-lg bg-surface p-5">
            <dl className="space-y-5">
              <div>
                <dt className="flex items-center gap-2 text-sm font-semibold text-muted">
                  <WalletIcon aria-hidden weight="fill" className="size-5" />
                  Available
                </dt>
                <dd className="mt-1 font-display text-4xl leading-none font-extrabold tabular-nums">
                  {formatMoney(wallet.available)}
                </dd>
              </div>
              <div className="border-t border-line pt-5">
                <dt className="flex items-center gap-2 text-sm font-semibold text-muted">
                  <LockKeyIcon aria-hidden weight="fill" className="size-5 text-brand" />
                  In escrow
                </dt>
                <dd className="mt-1 font-display text-2xl leading-none font-extrabold tabular-nums">
                  {formatMoney(wallet.staked)}
                </dd>
                <p className="mt-2 text-sm text-muted">
                  Stakes in open bets and games. Nobody can spend them until the result decides who
                  gets them.
                </p>
              </div>
            </dl>
          </section>
          <section className="rounded-lg bg-surface p-5">
            <h2 className="mb-4 text-lg font-bold">Deposit or withdraw</h2>
            <PaymentForm />
            <div className="mt-4">
              <TestMoneyNotice />
            </div>
          </section>
          {crypto.enabled && crypto.assets.length > 0 && (
            <section className="rounded-lg bg-surface p-5">
              <h2 className="mb-4 text-lg font-bold">Deposit crypto</h2>
              <CryptoDeposit assets={crypto.assets} simulated={crypto.simulated} />
            </section>
          )}
        </div>
        <div className="min-w-0 space-y-6">
          {pending.length > 0 && <PendingPayments payments={pending} />}
          {cryptoDeposits.length > 0 && <CryptoDeposits deposits={cryptoDeposits} />}
          <section>
            <h2 className="mb-2 text-lg font-bold">Transactions</h2>
            {page.entries.length > 0 ? (
              <EntryList entries={page.entries} />
            ) : (
              <p className="text-muted">There are no older transactions.</p>
            )}
            {(before || page.next) && (
              <nav aria-label="Transaction pages" className="mt-4 flex justify-between gap-6">
                {before ? <TextLink href="/wallet">Newest</TextLink> : <span />}
                {page.next && <TextLink href={`/wallet?before=${page.next}`}>Older</TextLink>}
              </nav>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
