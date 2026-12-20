'use client';

import { CheckCircleIcon, ReceiptIcon } from '@phosphor-icons/react';
import { oddsOf, type BetResponse } from '@betaway/contracts';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/button';
import { TextLink } from '@/components/text-link';
import { formatMoney } from '@/lib/money';
import { useSlip } from '../slip';
import { marketName, selectionName } from '../text';
import { BetSlip } from './bet-slip';

/** The slip belongs beside the odds, and would only take room from a game or the wallet. */
const isBetting = (pathname: string) => pathname === '/' || pathname.startsWith('/live/');

/**
 * The bet slip: always beside the odds on wide screens, and a sheet from the bottom on
 * smaller ones once something is chosen.
 */
export function SlipDock({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { selection, select } = useSlip();
  const [placed, setPlaced] = useState<BetResponse | null>(null);
  const panel = useRef<HTMLElement>(null);
  const chosen = selection && `${selection.marketId} ${selection.outcome}`;

  // Keyboard and screen reader users follow their choice into the slip.
  useEffect(() => {
    if (chosen) panel.current?.focus({ preventScroll: true });
  }, [chosen]);

  if (!isBetting(pathname)) return null;
  const isOpen = selection !== null || placed !== null;
  return (
    <aside
      ref={panel}
      tabIndex={-1}
      aria-label="Bet slip"
      className={`z-30 border-line bg-plate focus:outline-none xl:sticky xl:top-14 xl:max-h-[calc(100dvh-3.5rem)] xl:min-h-[calc(100dvh-3.5rem)] xl:w-80 xl:shrink-0 xl:overflow-y-auto xl:border-l max-xl:fixed max-xl:inset-x-0 max-xl:bottom-0 max-xl:max-h-[85dvh] max-xl:overflow-y-auto max-xl:rounded-t-md max-xl:border-t-4 max-xl:border-t-brand max-xl:pb-[env(safe-area-inset-bottom)] max-xl:shadow-[0_-1rem_3rem_var(--color-ground)] sm:max-xl:right-6 sm:max-xl:left-auto sm:max-xl:w-96 sm:max-xl:border-x ${isOpen ? 'max-xl:sheet-up' : 'max-xl:hidden'}`}
    >
      {selection ? (
        <BetSlip
          key={chosen}
          selection={selection}
          signedIn={signedIn}
          onClose={() => select(null)}
          onPlaced={(bet) => {
            select(null);
            setPlaced(bet);
            // Brings the balance in the header and the odds on the page up to date.
            router.refresh();
          }}
        />
      ) : placed ? (
        <Receipt bet={placed} onClose={() => setPlaced(null)} />
      ) : (
        <div className="px-5 py-6">
          <h2 className="plate-start inline-block bg-brand py-1 pr-6 pl-3 text-xl font-bold text-plate">
            Bet slip
          </h2>
          <div className="mt-10 text-center">
            <ReceiptIcon aria-hidden className="mx-auto size-12 text-control" />
            <p className="mt-4 font-bold">Your slip is empty</p>
            <p className="mx-auto mt-1 max-w-56 text-sm text-muted">
              Select odds to bet on them, or set your own and let another player take the other
              side.
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}

function Receipt({ bet, onClose }: { bet: BetResponse; onClose: () => void }) {
  return (
    <div className="p-5">
      <div role="status">
        <CheckCircleIcon aria-hidden weight="fill" className="size-10 text-positive" />
        <p className="mt-2 font-display text-3xl font-bold uppercase">
          {bet.matched > 0 ? 'Bet placed' : 'Offer placed'}
        </p>
        <p className="text-muted">
          {selectionName(bet, bet, bet.outcome)}
          {bet.kind === 'WINNER' && `, ${marketName(bet, bet)}`}
        </p>
      </div>
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm tabular-nums">
        {bet.matched > 0 && (
          <>
            <Row label="Matched, in escrow" value={formatMoney(bet.matched)} />
            <Row label="Pays if it wins" value={formatMoney(bet.pays)} />
          </>
        )}
        {bet.offered > 0 && (
          <Row
            label={`On offer at ${oddsOf(bet.price)}, in escrow`}
            value={formatMoney(bet.offered)}
          />
        )}
      </dl>
      <div className="mt-5 flex items-center justify-between gap-4">
        <TextLink href="/bets">View my bets</TextLink>
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
