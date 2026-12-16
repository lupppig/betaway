import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import { getWallet } from '../data';

/** The balance in the header, which opens the wallet. Nothing when nobody is signed in. */
export async function BalanceLink() {
  // The page itself reports a failure, so a missing balance must not take the header down.
  const wallet = await getWallet().catch(() => null);
  if (!wallet) return null;
  return (
    <Link
      href="/wallet"
      className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3 font-display font-semibold tabular-nums transition-colors duration-150 hover:border-lime hover:text-lime"
    >
      <span className="sr-only">Wallet: </span>
      {formatMoney(wallet.available)}
      <span className="font-sans text-sm font-normal text-muted">test</span>
    </Link>
  );
}
