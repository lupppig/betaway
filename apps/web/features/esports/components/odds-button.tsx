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
import { marketName, teamOf } from '../text';

interface OddsButtonProps {
  event: EsportsEventResponse;
  market: MarketResponse;
  outcome: Outcome;
  /** Where the team's name is not already beside the button. */
  showTeam?: boolean;
}

const TONES = {
  HOME: 'bg-home/14 text-home hover:bg-home/24 aria-pressed:bg-home',
  AWAY: 'bg-away/14 text-away hover:bg-away/24 aria-pressed:bg-away',
};

/** The best odds on one side of a market. Pressing it puts that side on the bet slip. */
export function OddsButton({ event, market, outcome, showTeam = false }: OddsButtonProps) {
  const { selection, select } = useSlip();
  const chosen = selection?.marketId === market.id && selection.outcome === outcome;
  const best = market.available[outcome][0];
  const isOpen = market.status === 'OPEN';
  const team = teamOf(event, outcome);
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={!isOpen}
      aria-label={`${team}, ${marketName(market.map)}, ${
        !isOpen ? 'suspended' : best ? `odds ${oddsOf(best.price)}` : 'no offers, set your own odds'
      }`}
      onClick={() => select(chosen ? null : { event, marketId: market.id, outcome })}
      className={`press relative z-1 flex min-h-13 w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-md px-2 py-1.5 tabular-nums disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-muted aria-pressed:text-ground ${TONES[outcome]}`}
    >
      {showTeam && (
        <span className="w-full truncate text-center text-sm font-semibold">{team}</span>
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
