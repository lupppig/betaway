import { OUTCOMES, type EsportsEventResponse, type Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import { GAME_NAMES, isLoser, scoreOf, teamOf } from '../text';
import { EventStatus } from './event-status';
import { MainOdds } from './main-odds';
import { TeamBadge } from './team-badge';

interface EventListProps {
  events: EsportsEventResponse[];
  empty: string;
}

/** Events with their score, and the best odds on the result to bet on at once. */
export function EventList({ events, empty }: EventListProps) {
  if (events.length === 0) {
    return <p className="rounded-lg bg-surface px-4 py-5 text-muted">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg bg-surface">
      {events.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
    </ul>
  );
}

function EventRow({ event }: { event: EsportsEventResponse }) {
  const isOver = event.status === 'FINISHED' || event.status === 'CANCELLED';
  const matched = event.markets.reduce((sum, { matched }) => sum + matched, 0);
  return (
    <li className="relative grid gap-x-6 gap-y-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-raised/50 md:grid-cols-[minmax(0,1fr)_20rem] md:items-center">
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2 text-sm text-muted tabular-nums">
          <EventStatus event={event} />
          <span className="truncate">
            {GAME_NAMES[event.game]}, {event.tournament}
          </span>
          {event.simulated && <span className="shrink-0 text-amber">Simulated</span>}
        </p>
        {/* Covers the row, below the odds buttons. */}
        <Link
          href={`/live/${event.id}`}
          aria-label={`${event.home} against ${event.away}`}
          className="mt-2 block space-y-1 after:absolute after:inset-0"
        >
          {OUTCOMES.map((side) => (
            <TeamLine key={side} event={event} side={side} />
          ))}
        </Link>
      </div>
      {!isOver && (
        <div>
          <MainOdds event={event} />
          <p className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
            <span>{formatMoney(matched)} matched</span>
            <span>{event.markets.length} markets</span>
          </p>
        </div>
      )}
    </li>
  );
}

function TeamLine({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const hasMaps = event.game !== 'FOOTBALL';
  const map = hasMaps && event.status === 'LIVE' ? event.maps.at(-1) : undefined;
  return (
    <span
      className={`flex items-center gap-2.5 ${isLoser(event, side) ? 'text-muted' : 'font-bold'}`}
    >
      <TeamBadge team={teamOf(event, side)} side={side} />
      <span className="min-w-0 flex-1 truncate">{teamOf(event, side)}</span>
      {map && (
        <span className="w-8 text-right font-semibold text-muted tabular-nums">
          <span className="sr-only">This map: </span>
          {side === 'HOME' ? map.home : map.away}
        </span>
      )}
      {event.status !== 'UPCOMING' && (
        <span className="w-6 text-right font-display text-lg leading-none font-extrabold tabular-nums">
          <span className="sr-only">{hasMaps ? 'Maps won: ' : 'Goals: '}</span>
          {scoreOf(event, side)}
        </span>
      )}
    </span>
  );
}
