'use client';

import type { WalletResponse } from '@betaway/contracts';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '@/lib/money';
import { loadWallet } from '../api';

/**
 * Shows the server's balance, and loads it again on each new page. Next.js keeps the header
 * between pages, so a stake returned in the meantime would not show otherwise.
 */
export function Balance({ wallet }: { wallet: WalletResponse }) {
  const pathname = usePathname();
  const loadedFor = useRef(pathname);
  const [shown, setShown] = useState({ wallet, from: wallet });
  // A refresh of the page brings a newer balance than the one loaded here.
  if (shown.from !== wallet) setShown({ wallet, from: wallet });

  useEffect(() => {
    if (loadedFor.current === pathname) return;
    loadedFor.current = pathname;
    let current = true;
    loadWallet().then(
      (latest) => current && setShown((old) => ({ ...old, wallet: latest })),
      // Keeps the last balance. The page itself reports a failure.
      () => undefined,
    );
    return () => {
      current = false;
    };
    // `wallet` is here so that a refresh cancels a slower request for an older balance.
  }, [pathname, wallet]);

  return (
    <Link
      href="/wallet"
      className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3 font-display font-semibold tabular-nums transition-colors duration-150 hover:border-lime hover:text-lime"
    >
      <span className="sr-only">Wallet: </span>
      {formatMoney(shown.wallet.available)}
      <span className="font-sans text-sm font-normal text-muted">test</span>
    </Link>
  );
}
