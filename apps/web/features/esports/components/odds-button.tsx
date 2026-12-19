'use client';

import { LockSimpleIcon } from '@phosphor-icons/react';
import {
  oddsOf,
  type EsportsEventResponse,
  type MarketResponse,
  type Outcome,
} from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { useSlip } from '../slip';
import { answerName, marketName, sideOf } from '../text';

interface OddsButtonProps {
  event: EsportsEventResponse;
  market: MarketResponse;
  outcome: Outcome;
  /** Where the team's name is not already beside the button. */
  showAnswer?: boolean;
  /** Stands for a whole question, as "Draw" does among the three results of a match. */
  label?: string;
}

const TONES = {
  HOME: 'bg-home/14 text-home hover:bg-home/24 aria-pressed:bg-home',
  AWAY: 'bg-away/14 text-away hover:bg-away/24 aria-pressed:bg-away',
  NONE: 'bg-surface-raised text-ink hover:bg-line aria-pressed:bg-ink',
};

/** The best odds on one side of a market. Pressing it puts that side on the bet slip. */
export function OddsButton({ event, market, outcome, showAnswer = false, label }: OddsButtonProps) {
  const { selection, select } = useSlip();
  const chosen = selection?.marketId === market.id && selection.outcome === outcome;
  const best = market.available[outcome][0];
  const isOpen = market.status === 'OPEN';
  const answer = label ?? answerName(event, market, outcome);
  // The three results of a match have the colours of the teams. Yes and no have the two sides'.
  const tone = label === undefined ? outcome : (sideOf(market, outcome) ?? 'NONE');
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={!isOpen}
      aria-label={`${answer}, ${marketName(event, market)}, ${
        !isOpen ? 'suspended' : best ? `odds ${oddsOf(best.price)}` : 'no offers, set your own odds'
      }`}
      onClick={() => select(chosen ? null : { event, marketId: market.id, outcome })}
      className={`press relative z-1 flex min-h-13 w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-md px-2 py-1.5 tabular-nums disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-muted aria-pressed:text-ground ${TONES[tone]}`}
    >
      {(showAnswer || label !== undefined) && (
        <span className="w-full truncate text-center text-sm font-semibold">{answer}</span>
      )}
      {!isOpen ? (
        <LockSimpleIcon aria-hidden weight="fill" className="size-5" />
      ) : best ? (
        <>
          {/* The key replays the animation when the best odds change. */}
          <span
            key={best.price}
            className="odds-change font-display text-xl leading-tight font-extrabold"
          >
            {oddsOf(best.price)}
          </span>
          <span className={`text-xs ${chosen ? '' : 'text-ink/75'}`}>
            {formatMoney(Math.floor((best.price * best.shares) / 100) * 100)}
          </span>
        </>
      ) : (
        <span className="text-sm font-bold">Set odds</span>
      )}
    </button>
  );
}
