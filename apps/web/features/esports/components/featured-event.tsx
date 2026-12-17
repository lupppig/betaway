import { OUTCOMES, type EsportsEventResponse, type Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import { GAME_NAMES, mapsWon, teamOf } from '../text';
import { EventStatus } from './event-status';
import { OddsButton } from './odds-button';
import { TeamBadge } from './team-badge';

/** The live event with the most money on it, shown large. */
export function FeaturedEvent({ event }: { event: EsportsEventResponse }) {
  const market = event.markets[0];
  const map = event.maps.at(-1);
  const matched = event.markets.reduce((sum, { matched }) => sum + matched, 0);
  return (
    <section aria-label="Featured match" className="versus rounded-lg p-4 sm:p-6">
      <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm tabular-nums">
        <span className="flex min-w-0 items-center gap-2">
          <EventStatus event={event} />
          <span className="truncate">
            {GAME_NAMES[event.game]}, {event.tournament}
          </span>
        </span>
        <span>{formatMoney(matched)} matched</span>
      </p>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
        <Team event={event} side="HOME" />
        <p className="text-center font-display font-extrabold tabular-nums">
          <span className="block text-4xl leading-none sm:text-6xl">
            {mapsWon(event, 'HOME')}
            <span className="px-1.5 text-muted sm:px-3">:</span>
            {mapsWon(event, 'AWAY')}
          </span>
          {map && (
            <span className="mt-2 block text-sm font-semibold">
              Map {event.maps.length}: {map.home}–{map.away}
            </span>
          )}
        </p>
        <Team event={event} side="AWAY" />
      </div>
      {market && (
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-ground p-2">
          {OUTCOMES.map((outcome) => (
            <OddsButton key={outcome} event={event} market={market} outcome={outcome} />
          ))}
        </div>
      )}
      <p className="mt-3 text-sm">
        <Link
          href={`/live/${event.id}`}
          className="inline-flex min-h-8 items-center font-bold underline underline-offset-4 hover:text-brand"
        >
          All {event.markets.length} markets
        </Link>
      </p>
    </section>
  );
}

function Team({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const team = teamOf(event, side);
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-2 text-center sm:gap-3 ${side === 'HOME' ? 'sm:flex-row sm:text-left' : 'sm:flex-row-reverse sm:text-right'}`}
    >
      <TeamBadge team={team} side={side} className="size-12 text-xl sm:size-14" />
      <span className="max-w-full min-w-0 font-display text-lg leading-tight font-extrabold break-words sm:text-2xl">
        {team}
      </span>
    </div>
  );
}
