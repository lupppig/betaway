import type { EsportsEventResponse, Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import { GAME_NAMES, scoreOf, teamOf } from '../text';
import { EventStatus } from './event-status';
import { MainOdds } from './main-odds';
import { TeamBadge } from './team-badge';

/** The live event with the most money on it, shown large. */
export function FeaturedEvent({ event }: { event: EsportsEventResponse }) {
  const map = event.game === 'FOOTBALL' ? undefined : event.maps.at(-1);
  const matched = event.markets.reduce((sum, { matched }) => sum + matched, 0);
  return (
    <section aria-label="Featured match" className="versus rounded-lg p-4 sm:p-6">
      <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm tabular-nums">
        <span className="flex min-w-0 items-center gap-2">
          <EventStatus event={event} />
          <span className="truncate">
            {GAME_NAMES[event.game]}, {event.tournament}
          </span>
          {event.simulated && <span className="shrink-0 text-amber">Simulated</span>}
        </span>
        <span>{formatMoney(matched)} matched</span>
      </p>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
        <Team event={event} side="HOME" />
        <p className="text-center font-display font-extrabold tabular-nums">
          <span className="block text-4xl leading-none sm:text-6xl">
            {scoreOf(event, 'HOME')}
            <span className="px-1.5 text-muted sm:px-3">:</span>
            {scoreOf(event, 'AWAY')}
          </span>
          {map && (
            <span className="mt-2 block text-sm font-semibold">
              Map {event.maps.length}: {map.home}–{map.away}
            </span>
          )}
        </p>
        <Team event={event} side="AWAY" />
      </div>
      <div className="mt-5 rounded-lg bg-ground p-2">
        <MainOdds event={event} />
      </div>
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
      <span className="max-w-full min-w-0 font-display text-base leading-tight font-extrabold text-balance break-words hyphens-auto sm:text-2xl">
        {team}
      </span>
    </div>
  );
}
