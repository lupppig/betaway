'use client';

import { oddsOf, type BetResponse } from '@betaway/contracts';
import Link from 'next/link';
import { Notice } from '@/components/notice';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { cancelOffer } from '../api';
import { marketName, selectionName } from '../text';

interface BetListProps {
  bets: BetResponse[];
  /** Names the event of each bet, for lists that cover several. */
  showEvent?: boolean;
  onChange: (bets: BetResponse[]) => void;
}

const RESULTS = {
  OPEN: { text: 'Open', className: 'text-muted' },
  WON: { text: 'Won', className: 'text-positive' },
  LOST: { text: 'Lost', className: 'text-muted' },
  VOID: { text: 'Void', className: 'text-muted' },
};

/** The player's own bets and offers, newest first. */
export function BetList({ bets, showEvent = false, onChange }: BetListProps) {
  const cancel = useAction(async (id: string) => onChange(await cancelOffer(id)));
  return (
    <div>
      {cancel.error && <Notice tone="error">{cancel.error.message}</Notice>}
      <ul
        aria-label="Your bets"
        className="divide-y divide-line overflow-hidden rounded-lg bg-surface"
      >
        {bets.map((bet) => (
          <li key={bet.id} className="space-y-1 px-4 py-3 tabular-nums">
            <p className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 font-semibold break-words">
                {selectionName(bet, bet, bet.outcome)}
                {bet.kind === 'WINNER' && (
                  <span className="font-normal text-muted">, {marketName(bet, bet)}</span>
                )}
              </span>
              <span className={`shrink-0 font-semibold ${RESULTS[bet.status].className}`}>
                {bet.matched > 0 ? RESULTS[bet.status].text : 'Offered'}
              </span>
            </p>
            {showEvent && (
              <p className="text-sm">
                <Link
                  href={`/live/${bet.eventId}`}
                  className="text-muted underline underline-offset-4 hover:text-brand"
                >
                  {bet.home} against {bet.away}
                </Link>
                {bet.simulated && <span className="text-amber"> Simulated</span>}
              </p>
            )}
            {bet.matched > 0 && <p className="text-sm text-muted">{describe(bet)}</p>}
            {bet.offered > 0 && (
              <p className="flex items-center justify-between gap-4 text-sm text-muted">
                <span>
                  {formatMoney(bet.offered)} in escrow, on offer at {oddsOf(bet.price)}
                </span>
                <button
                  type="button"
                  aria-disabled={cancel.pending}
                  onClick={() => !cancel.pending && cancel.run(bet.id)}
                  className="min-h-11 shrink-0 cursor-pointer px-2 font-semibold text-ink underline underline-offset-4 hover:text-brand"
                >
                  Cancel offer
                </button>
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function describe({ matched, pays, status }: BetResponse): string {
  // What was really paid, which can be better than what was asked for.
  const bet = `${formatMoney(matched)} at ${(pays / matched).toFixed(2)}`;
  switch (status) {
    case 'OPEN':
      return `${bet}, pays ${formatMoney(pays)}`;
    case 'WON':
      return `${bet}, paid ${formatMoney(pays)}`;
    case 'VOID':
      return `${bet}, stake returned`;
    case 'LOST':
      return bet;
  }
}
