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
  /** Only the price, for rows under a 1 X 2 heading. */
  compact?: boolean;
}

// A strip of the side's kit colour along the bottom; the draw has none.
const TONES = {
  HOME: 'shadow-[inset_0_-3px_var(--color-home)]',
  AWAY: 'shadow-[inset_0_-3px_var(--color-away)]',
  NONE: '',
};

/** The best odds on one side of a market. Pressing it puts that side on the bet slip. */
export function OddsButton({
  event,
  market,
  outcome,
  showAnswer = false,
  label,
  compact = false,
}: OddsButtonProps) {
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
      className={`press relative z-1 flex w-full min-w-0 cursor-pointer flex-col justify-center rounded-sm bg-plate tabular-nums transition-colors duration-150 hover:bg-surface-raised disabled:cursor-not-allowed disabled:text-muted aria-pressed:bg-brand aria-pressed:text-plate aria-pressed:shadow-none ${compact ? 'min-h-11 items-center px-1' : 'min-h-15 items-start px-3 py-1.5'} ${TONES[tone]}`}
    >
      {!compact && (showAnswer || label !== undefined) && (
        <span
          className={`w-full truncate text-left text-xs font-semibold tracking-wider uppercase ${chosen ? '' : 'text-muted'}`}
        >
          {answer}
        </span>
      )}
      {!isOpen ? (
        <LockSimpleIcon aria-hidden weight="fill" className="size-5" />
      ) : best ? (
        <span className="flex w-full items-baseline justify-between gap-2">
          {/* The key wipes the new price in when the best odds change. */}
          <span
            key={best.price}
            className={`odds-change font-display leading-tight font-bold ${compact ? 'w-full text-center text-xl' : 'text-[1.7rem]'}`}
          >
            {oddsOf(best.price)}
          </span>
          {!compact && (
            <span className={`text-xs ${chosen ? '' : 'text-muted'}`}>
              {formatMoney(Math.floor((best.price * best.shares) / 100) * 100)}
            </span>
          )}
        </span>
      ) : (
        <span
          className={`font-display font-bold tracking-wide uppercase ${compact ? 'text-sm' : 'text-lg'}`}
        >
          {compact ? 'Set' : 'Set odds'}
        </span>
      )}
    </button>
  );
}
