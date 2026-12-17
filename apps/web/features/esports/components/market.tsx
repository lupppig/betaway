'use client';

import {
  oddsOf,
  OUTCOMES,
  type BetResponse,
  type EsportsEventResponse,
  type MarketResponse,
  type Outcome,
} from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { marketName, teamOf } from '../text';
import { BetSlip } from './bet-slip';

interface MarketProps {
  event: EsportsEventResponse;
  market: MarketResponse;
  /** The outcome that the player is betting on here, if any. */
  chosen: Outcome | null;
  onChoose: (outcome: Outcome | null) => void;
  onPlaced: (bets: BetResponse[]) => void;
}

const STATUS_TEXT = {
  SUSPENDED: 'Suspended. No bets are accepted until it reopens.',
  SETTLED: '',
  VOID: 'Void. Every stake was returned.',
};

/** One question, its two answers with the best odds on offer, and the slip to bet on them. */
export function Market({ event, market, chosen, onChoose, onPlaced }: MarketProps) {
  const { status, available, matched, result } = market;
  const name = marketName(market.map);
  const isOpen = status === 'OPEN';
  const hasOffers = available.HOME.length > 0 || available.AWAY.length > 0;
  return (
    <section aria-label={name} className="rounded-md bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg font-semibold">{name}</h3>
        <p className="text-sm text-muted tabular-nums">
          {matched > 0 ? `${formatMoney(matched)} matched` : 'No bets yet'}
        </p>
      </div>
      {!isOpen && (
        <p role="status" className={`mt-1 ${status === 'SUSPENDED' ? 'text-amber' : 'text-muted'}`}>
          {status === 'SETTLED' && result ? `${teamOf(event, result)} won.` : STATUS_TEXT[status]}
        </p>
      )}
      {(isOpen || status === 'SUSPENDED') && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {OUTCOMES.map((outcome) => {
            const best = available[outcome][0];
            const isChosen = chosen === outcome;
            return (
              <button
                key={outcome}
                type="button"
                aria-pressed={isChosen}
                disabled={!isOpen}
                onClick={() => onChoose(isChosen ? null : outcome)}
                className={`press flex min-h-20 cursor-pointer flex-col items-start justify-between gap-1 rounded-md border px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${
                  isChosen
                    ? 'border-lime bg-lime text-ground'
                    : 'border-control hover:bg-surface-raised'
                }`}
              >
                <span className="w-full truncate font-semibold">{teamOf(event, outcome)}</span>
                {best ? (
                  <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2">
                    <span
                      // The key replays the animation when the best odds change.
                      key={best.price}
                      className="odds-change font-display text-2xl font-bold tabular-nums"
                    >
                      {oddsOf(best.price)}
                    </span>
                    <span className="text-sm tabular-nums opacity-80">
                      {formatMoney(best.price * best.shares)} available
                    </span>
                  </span>
                ) : (
                  <span className="text-sm opacity-80">No offers. Set your own odds.</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {chosen && (
        <BetSlip
          key={chosen}
          event={event}
          market={market}
          outcome={chosen}
          onClose={() => onChoose(null)}
          onPlaced={onPlaced}
        />
      )}
      {isOpen && hasOffers && (
        <details className="mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-muted hover:text-ink">
            All offers
          </summary>
          <div className="grid grid-cols-2 gap-6">
            {OUTCOMES.map((outcome) => (
              <div key={outcome}>
                <h4 className="truncate text-sm font-semibold">{teamOf(event, outcome)}</h4>
                {available[outcome].length === 0 ? (
                  <p className="mt-1 text-sm text-muted">No offers</p>
                ) : (
                  <ul className="mt-1 text-sm tabular-nums">
                    {available[outcome].map(({ price, shares }) => (
                      <li key={price} className="flex justify-between border-t border-line py-1.5">
                        <span className="font-semibold">{oddsOf(price)}</span>
                        <span className="text-muted">{formatMoney(price * shares)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
