'use client';

import { XIcon } from '@phosphor-icons/react';
import {
  MAX_STAKE,
  MIN_STAKE,
  MINOR_UNITS,
  oddsOf,
  SHARE_PAYOUT,
  sharesFor,
  type BetResponse,
} from '@betaway/contracts';
import { useRef, useState } from 'react';
import { Button } from '@/components/button';
import { ButtonLink } from '@/components/button-link';
import { Notice } from '@/components/notice';
import { StakeField } from '@/components/stake-field';
import { TextLink } from '@/components/text-link';
import { createId } from '@/lib/create-id';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { placeBet } from '../api';
import type { Selection } from '../slip';
import { marketName, opposite, selectionName, sideOf, teamOf } from '../text';
import { useEvent } from '../use-event';
import { TeamBadge } from './team-badge';

interface BetSlipProps {
  selection: Selection;
  signedIn: boolean;
  onClose: () => void;
  onPlaced: (bet: BetResponse) => void;
}

/**
 * Takes the best odds on offer, or offers others odds of the player's choice. The odds to
 * take are fixed when the slip opens, so they never change under the player's finger.
 */
export function BetSlip({ selection, signedIn, onClose, onPlaced }: BetSlipProps) {
  const { outcome, marketId } = selection;
  const { event } = useEvent(selection.event, { signedIn });
  const market = event.markets.find(({ id }) => id === marketId)!;
  const best = market.available[outcome][0];
  const [mode, setMode] = useState<'TAKE' | 'OFFER'>(best ? 'TAKE' : 'OFFER');
  const [seen, setSeen] = useState(best?.price ?? null);
  const [offerPrice, setOfferPrice] = useState(best?.price ?? SHARE_PAYOUT / 2);
  const [stakeText, setStakeText] = useState(String(MIN_STAKE / MINOR_UNITS));
  /** Kept until the bet is placed, so that trying again cannot place it twice. */
  const clientId = useRef(createId());

  const isTaking = mode === 'TAKE' && seen !== null;
  const price = isTaking ? seen : offerPrice;
  const stake = Math.round(Number(stakeText) * MINOR_UNITS);
  // Whole naira only, as the stake field promises.
  const validStake = /^\d+$/.test(stakeText) && stake >= MIN_STAKE && stake <= MAX_STAKE;
  const shares = validStake ? sharesFor(stake, price) : 0;
  const cost = shares * price;
  const availableShares = market.available[outcome]
    .filter((level) => level.price <= price)
    .reduce((sum, level) => sum + level.shares, 0);
  const side = sideOf(market, outcome);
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
    // The newest bet is first.
    onPlaced(bets[0]!);
  });
  /** A changed slip is another bet. */
  const change = (update: () => void) => {
    clientId.current = createId();
    update();
  };

  return (
    <form
      aria-label="Place a bet"
      className="space-y-4 p-5"
      onSubmit={(submitted) => {
        submitted.preventDefault();
        if (signedIn && !place.pending && isOpen && validStake && !oddsMoved) place.run();
      }}
    >
      <div className="-mx-5 -mt-5 flex items-center justify-between pr-3">
        <h2 className="plate-start bg-brand py-1.5 pr-8 pl-5 text-xl font-bold text-plate">
          Bet slip
        </h2>
        <button
          type="button"
          aria-label="Remove from slip"
          onClick={onClose}
          className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-md text-muted hover:text-ink"
        >
          <XIcon aria-hidden weight="bold" className="size-5" />
        </button>
      </div>
      {/* The selection arrives as a lower third, as a caption does on air. */}
      <div className="lower-third flex items-center gap-3">
        {side && <TeamBadge team={teamOf(event, side)} side={side} className="h-9 w-14 text-lg" />}
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-tight font-bold break-words uppercase">
            {selectionName(event, market, outcome)}
          </p>
          <p className="text-sm text-muted">
            {market.kind === 'WINNER'
              ? `${marketName(event, market)}, against ${teamOf(event, opposite(outcome))}`
              : `${event.home} v ${event.away}`}
          </p>
        </div>
        <p
          key={price}
          className="plate wipe bg-brand px-4 py-1 font-display text-3xl font-bold text-plate tabular-nums"
        >
          <span className="sr-only">Odds </span>
          {oddsOf(price)}
        </p>
      </div>
      {seen !== null && (
        <div
          role="radiogroup"
          aria-label="How to bet"
          className="grid grid-cols-2 gap-1 rounded-md bg-ground p-1"
        >
          {(['TAKE', 'OFFER'] as const).map((option) => (
            <label
              key={option}
              className="grid min-h-10 cursor-pointer place-items-center rounded px-2 text-center text-sm font-bold text-muted has-checked:bg-brand has-checked:text-plate has-focus-visible:outline-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="mode"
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
          <label htmlFor="slip-odds" className="text-sm font-bold">
            Your odds
          </label>
          <input
            id="slip-odds"
            type="range"
            min={1}
            max={SHARE_PAYOUT - 1}
            // Reversed, so that further right means higher odds.
            value={SHARE_PAYOUT - price}
            aria-valuetext={`${oddsOf(price)}, a ${price}% chance`}
            onChange={(changed) =>
              change(() => setOfferPrice(SHARE_PAYOUT - Number(changed.target.value)))
            }
            className="h-11 w-full cursor-pointer"
          />
          <p className="text-sm text-muted">
            A {price}% chance. Whoever takes the other side gets {oddsOf(SHARE_PAYOUT - price)}.
          </p>
        </div>
      )}
      <StakeField
        label="Stake"
        value={stakeText}
        onChange={(value) => change(() => setStakeText(value))}
        min={MIN_STAKE / MINOR_UNITS}
        max={MAX_STAKE / MINOR_UNITS}
      />
      {validStake ? (
        <>
          <dl aria-label="Summary" className="space-y-1.5 text-sm tabular-nums">
            <Row label="Stake, held in escrow" value={formatMoney(cost)} />
            <Row label="Profit" value={formatMoney(shares * SHARE_PAYOUT - cost)} />
            <div className="flex items-baseline justify-between gap-4 pt-1">
              <dt className="font-bold">Pays if it wins</dt>
              <dd className="font-display text-2xl font-extrabold text-positive">
                {formatMoney(shares * SHARE_PAYOUT)}
              </dd>
            </div>
          </dl>
          <p className="text-sm text-muted">
            {explain({ isTaking, shares, availableShares, price })}
          </p>
        </>
      ) : (
        <p role="status" className="font-semibold text-amber">
          Stake a whole amount between {formatMoney(MIN_STAKE)} and {formatMoney(MAX_STAKE)}.
        </p>
      )}
      {place.error && <Notice tone="error">{place.error.message}</Notice>}
      {!signedIn ? (
        <div className="space-y-3">
          <ButtonLink
            href={`/sign-in?${new URLSearchParams({ next: `/live/${event.id}` })}`}
            className="w-full"
          >
            Sign in to bet
          </ButtonLink>
          <p className="text-center text-sm text-muted">
            New here? <TextLink href="/register">Create an account</TextLink>
          </p>
        </div>
      ) : !isOpen ? (
        <p role="status" className="font-semibold text-amber">
          {market.status === 'SUSPENDED'
            ? 'This market is suspended. You can bet once it reopens.'
            : 'This market is closed.'}
        </p>
      ) : oddsMoved ? (
        <div role="status" className="space-y-2">
          <p className="font-semibold text-amber">
            {best
              ? `The best odds are now ${oddsOf(best.price)}.`
              : 'Nobody offers these odds now.'}
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() =>
              change(() => {
                setSeen(best?.price ?? null);
                if (!best) setMode('OFFER');
              })
            }
          >
            {best ? `Use ${oddsOf(best.price)}` : 'Set your own odds'}
          </Button>
        </div>
      ) : (
        validStake && (
          <Button
            type="submit"
            className="min-h-13 w-full text-lg"
            pendingLabel={place.pending && 'Placing…'}
          >
            {isTaking ? 'Bet' : 'Offer'} {formatMoney(cost)} at {oddsOf(price)}
          </Button>
        )
      )}
      {signedIn && <p className="text-center text-xs text-muted">This bet uses test money.</p>}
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
  if (availableShares >= shares) return 'Other players have offered enough to match all of it now.';
  const now = formatMoney(availableShares * price);
  if (isTaking) return `Only ${now} is on offer at these odds. The rest is not staked.`;
  const rest =
    'stays in escrow until someone takes it. It is returned if you cancel, the match starts or betting is suspended first.';
  return availableShares > 0
    ? `About ${now} is matched now. The rest ${rest}`
    : `Your stake ${rest}`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
