import {
  oddsOf,
  OUTCOMES,
  type EsportsEventResponse,
  type MarketResponse,
  type Outcome,
} from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { answerName, marketName, selectionName } from '../text';
import { OddsButton } from './odds-button';

const STATUS_TEXT = {
  SUSPENDED: 'Suspended. No bets are accepted until it reopens.',
  SETTLED: '',
  VOID: 'Void. Every stake was returned.',
};

/** One question, its two answers with the best odds on offer, and everything else on offer. */
export function Market({ event, market }: { event: EsportsEventResponse; market: MarketResponse }) {
  const { status, available, matched, result } = market;
  const name = marketName(event, market);
  const isOpen = status === 'OPEN';
  const hasOffers = available.HOME.length > 0 || available.AWAY.length > 0;
  return (
    <section aria-label={name} className="rounded-lg bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-bold">{name}</h3>
        <p className="text-sm text-muted tabular-nums">
          {matched > 0 ? `${formatMoney(matched)} matched` : 'Nothing matched yet'}
        </p>
      </div>
      {!isOpen && (
        <p
          role="status"
          className={`mt-1 text-sm ${status === 'SUSPENDED' ? 'text-amber' : 'text-muted'}`}
        >
          {status === 'SETTLED' && result
            ? `Result: ${selectionName(event, market, result)}.`
            : STATUS_TEXT[status]}
        </p>
      )}
      {(isOpen || status === 'SUSPENDED') && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {OUTCOMES.map((outcome) => (
            <OddsButton key={outcome} event={event} market={market} outcome={outcome} showAnswer />
          ))}
        </div>
      )}
      {isOpen && hasOffers && (
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-muted hover:text-ink">
            All offers
          </summary>
          <div className="grid grid-cols-2 gap-4">
            {OUTCOMES.map((outcome) => (
              <Offers key={outcome} event={event} market={market} outcome={outcome} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

interface OffersProps {
  event: EsportsEventResponse;
  market: MarketResponse;
  outcome: Outcome;
}

/** The odds on one side, best first, with a bar for how much money is at each. */
function Offers({ event, market, outcome }: OffersProps) {
  const levels = market.available[outcome].map(({ price, shares }) => ({
    price,
    amount: price * shares,
  }));
  const largest = Math.max(1, ...levels.map(({ amount }) => amount));
  return (
    <div>
      <h4 className="truncate text-sm font-bold">{answerName(event, market, outcome)}</h4>
      {levels.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No offers</p>
      ) : (
        <ul className="mt-1 space-y-px text-sm tabular-nums">
          {levels.map(({ price, amount }) => (
            <li key={price} className="relative flex justify-between px-2 py-1.5">
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 ${outcome === 'HOME' ? 'bg-home/14' : 'bg-away/14'}`}
                style={{ width: `${(amount / largest) * 100}%` }}
              />
              <span className="relative font-bold">{oddsOf(price)}</span>
              <span className="relative text-muted">{formatMoney(amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
