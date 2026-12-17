'use client';

import {
  MAX_STAKE,
  MIN_STAKE,
  MINOR_UNITS,
  oddsOf,
  SHARE_PAYOUT,
  sharesFor,
  type BetResponse,
  type EsportsEventResponse,
  type MarketResponse,
  type Outcome,
} from '@betaway/contracts';
import { useRef, useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { createId } from '@/lib/create-id';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { placeBet } from '../api';
import { marketName, teamOf } from '../text';

interface BetSlipProps {
  event: EsportsEventResponse;
  market: MarketResponse;
  outcome: Outcome;
  onClose: () => void;
  onPlaced: (bets: BetResponse[]) => void;
}

/**
 * Takes the best odds on offer, or offers others odds of the player's choice. The odds to
 * take are fixed when the slip opens, so they never change under the player's finger.
 */
export function BetSlip({ event, market, outcome, onClose, onPlaced }: BetSlipProps) {
  const best = market.available[outcome][0];
  const [mode, setMode] = useState<'TAKE' | 'OFFER'>(best ? 'TAKE' : 'OFFER');
  const [seen, setSeen] = useState(best?.price ?? null);
  const [offerPrice, setOfferPrice] = useState(best?.price ?? SHARE_PAYOUT / 2);
  const [stakeText, setStakeText] = useState('500');
  /** Kept until the bet is placed, so that trying again cannot place it twice. */
  const clientId = useRef(createId());

  const isTaking = mode === 'TAKE' && seen !== null;
  const price = isTaking ? seen : offerPrice;
  const stake = Math.round(Number(stakeText) * MINOR_UNITS);
  const validStake = stake >= MIN_STAKE && stake <= MAX_STAKE;
  const shares = validStake ? sharesFor(stake, price) : 0;
  const cost = shares * price;
  const availableShares = market.available[outcome]
    .filter((level) => level.price <= price)
    .reduce((sum, level) => sum + level.shares, 0);
  const team = teamOf(event, outcome);
  const isOpen = market.status === 'OPEN';
  const oddsMoved = isTaking && best?.price !== seen;

  const place = useAction(async () => {
    const bets = await placeBet(market.id, {
      clientId: clientId.current,
      outcome,
      price,
      stake,
      keepOffer: !isTaking,
    });
    onPlaced(bets);
  });
  /** A changed slip is another bet. */
  const change = (update: () => void) => {
    clientId.current = createId();
    update();
  };

  return (
    <form
      aria-label="Bet slip"
      className="slip mt-3 space-y-4 rounded-t-md bg-ink px-4 pt-4 pb-7 text-ground"
      onSubmit={(submitted) => {
        submitted.preventDefault();
        if (!place.pending && isOpen && validStake && !oddsMoved) place.run();
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="min-w-0">
          <span className="block font-display text-2xl leading-tight font-bold break-words">
            {team}
          </span>
          {marketName(market.map)}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 cursor-pointer px-2 font-semibold underline underline-offset-4"
        >
          Close
        </button>
      </div>
      {seen !== null && (
        <div role="radiogroup" aria-label="How to bet" className="grid grid-cols-2 gap-2">
          {(['TAKE', 'OFFER'] as const).map((option) => (
            <label
              key={option}
              className="grid min-h-11 cursor-pointer place-items-center rounded-md border border-ground/40 px-2 text-center font-semibold has-checked:border-ground has-checked:bg-ground has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-ground"
            >
              <input
                type="radio"
                name={`mode-${market.id}`}
                className="sr-only"
                checked={mode === option}
                onChange={() => change(() => setMode(option))}
              />
              {option === 'TAKE' ? `Take ${oddsOf(seen)}` : 'Set your odds'}
            </label>
          ))}
        </div>
      )}
      {!isTaking && (
        <div>
          <label htmlFor={`odds-${market.id}`} className="flex items-baseline justify-between">
            <span className="font-medium">Your odds</span>
            <span className="font-display text-2xl font-bold tabular-nums">{oddsOf(price)}</span>
          </label>
          <input
            id={`odds-${market.id}`}
            type="range"
            min={1}
            max={SHARE_PAYOUT - 1}
            // Reversed, so that further right means higher odds.
            value={SHARE_PAYOUT - price}
            aria-valuetext={`${oddsOf(price)}, a ${price}% chance`}
            onChange={(changed) =>
              change(() => setOfferPrice(SHARE_PAYOUT - Number(changed.target.value)))
            }
            className="h-11 w-full cursor-pointer accent-ground"
          />
          <p className="text-sm">
            You say {team} has a {price}% chance. Whoever takes the other side gets odds of{' '}
            {oddsOf(SHARE_PAYOUT - price)}.
          </p>
        </div>
      )}
      <div>
        <label htmlFor={`bet-stake-${market.id}`} className="block font-medium">
          Stake, in naira
        </label>
        <input
          id={`bet-stake-${market.id}`}
          type="number"
          inputMode="numeric"
          min={MIN_STAKE / MINOR_UNITS}
          max={MAX_STAKE / MINOR_UNITS}
          step={1}
          value={stakeText}
          onChange={(changed) => change(() => setStakeText(changed.target.value))}
          className="mt-1 h-12 w-full rounded-md border border-ground/40 bg-transparent px-3.5 text-base tabular-nums caret-ground outline-ground"
        />
      </div>
      {validStake ? (
        <>
          <dl className="divide-y divide-dashed divide-ground/25 tabular-nums">
            <Row label="Stake" value={formatMoney(cost)} />
            <Row label={`Pays if ${team} wins`} value={formatMoney(shares * SHARE_PAYOUT)} />
          </dl>
          <p className="text-sm">{explain({ isTaking, shares, availableShares, price })}</p>
        </>
      ) : (
        <p role="status" className="font-semibold">
          Stake between {formatMoney(MIN_STAKE)} and {formatMoney(MAX_STAKE)}.
        </p>
      )}
      {place.error && <Notice tone="error">{place.error.message}</Notice>}
      {!isOpen ? (
        <p role="status" className="font-semibold">
          The market is suspended. You can bet once it opens again.
        </p>
      ) : oddsMoved ? (
        <div role="status" className="space-y-2">
          <p className="font-semibold">
            {best
              ? `The best odds are now ${oddsOf(best.price)}.`
              : 'Nobody offers these odds now.'}
          </p>
          <button
            type="button"
            onClick={() =>
              change(() => {
                setSeen(best?.price ?? null);
                if (!best) setMode('OFFER');
              })
            }
            className="press min-h-12 w-full cursor-pointer rounded-md bg-ground px-5 font-semibold text-ink"
          >
            {best ? `Use ${oddsOf(best.price)}` : 'Set your own odds'}
          </button>
        </div>
      ) : (
        validStake && (
          <Button type="submit" className="w-full" pendingLabel={place.pending && 'Placing…'}>
            {isTaking ? 'Bet' : 'Offer'} {formatMoney(cost)} at {oddsOf(price)}
          </Button>
        )
      )}
      <div className="[&_p]:text-ground/80">
        <TestMoneyNotice />
      </div>
    </form>
  );
}

interface Explanation {
  isTaking: boolean;
  shares: number;
  /** What others offer at these odds or better. */
  availableShares: number;
  price: number;
}

function explain({ isTaking, shares, availableShares, price }: Explanation): string {
  if (availableShares >= shares) return 'Others have offered enough to match all of it now.';
  const now = formatMoney(availableShares * price);
  if (isTaking) return `Only ${now} is on offer at these odds. The rest is not staked.`;
  const rest =
    'until someone takes it. You get it back if you cancel, the match starts or betting is suspended first.';
  return availableShares > 0
    ? `About ${now} is matched now. The rest is held ${rest}`
    : `Your stake is held ${rest}`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="min-w-0 break-words">{label}</dt>
      <dd className="shrink-0 font-semibold">{value}</dd>
    </div>
  );
}
