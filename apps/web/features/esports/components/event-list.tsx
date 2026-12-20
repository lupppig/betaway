import { OUTCOMES, type EsportsEventResponse, type Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import { GAME_NAMES, isLoser, scoreOf, teamOf } from '../text';
import { EventStatus } from './event-status';
import { MainOdds } from './main-odds';

interface EventListProps {
  events: EsportsEventResponse[];
  empty: string;
}

/** Events with their score, and the best odds on the result to bet on at once. */
export function EventList({ events, empty }: EventListProps) {
  if (events.length === 0) {
    return <p className="rounded-sm bg-plate/60 px-4 py-5 text-muted">{empty}</p>;
  }
  const isOpen = (event: EsportsEventResponse) =>
    event.status !== 'FINISHED' && event.status !== 'CANCELLED';
  const twoWay = events.every((event) => event.game !== 'FOOTBALL');
  return (
    <div>
      {events.some(isOpen) && (
        // The columns of the prices, as on a betting coupon: home, draw and away.
        <p
          aria-hidden
          className="grid grid-cols-[minmax(0,1fr)_9.75rem] gap-3 px-3 pb-1 font-display text-sm font-bold tracking-widest text-muted sm:grid-cols-[minmax(0,1fr)_15rem]"
        >
          <span />
          <span className={`grid text-center ${twoWay ? 'grid-cols-2' : 'grid-cols-3'}`}>
            <span>1</span>
            {!twoWay && <span>X</span>}
            <span>2</span>
          </span>
        </p>
      )}
      <ul className="space-y-1">
        {events.map((event) => (
          <EventRow key={event.id} event={event} isOpen={isOpen(event)} />
        ))}
      </ul>
    </div>
  );
}

function EventRow({ event, isOpen }: { event: EsportsEventResponse; isOpen: boolean }) {
  const matched = event.markets.reduce((sum, { matched }) => sum + matched, 0);
  return (
    <li className="relative grid grid-cols-[minmax(0,1fr)_9.75rem] items-center gap-3 rounded-sm bg-plate/60 px-3 py-2.5 transition-colors duration-150 hover:bg-plate sm:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2 text-xs text-muted tabular-nums">
          <EventStatus event={event} />
          <span className="truncate">
            {event.game === 'FOOTBALL'
              ? event.tournament
              : `${GAME_NAMES[event.game]}, ${event.tournament}`}
          </span>
          {event.simulated && <span className="shrink-0 text-amber">Simulated</span>}
        </p>
        {/* Covers the row, below the odds buttons. */}
        <Link
          href={`/live/${event.id}`}
          aria-label={`${event.home} against ${event.away}`}
          className="mt-1.5 block space-y-1 after:absolute after:inset-0"
        >
          {OUTCOMES.map((side) => (
            <TeamLine key={side} event={event} side={side} />
          ))}
        </Link>
      </div>
      {isOpen ? (
        <div>
          <MainOdds event={event} compact />
          <p className="mt-1 flex justify-between text-[0.7rem] text-muted tabular-nums">
            <span>{formatMoney(matched)}</span>
            <span>{event.markets.length} markets</span>
          </p>
        </div>
      ) : (
        <p className="text-right font-display text-sm font-bold tracking-wider text-muted uppercase">
          {event.status === 'FINISHED' ? 'Full time' : 'Cancelled'}
        </p>
      )}
    </li>
  );
}

function TeamLine({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const hasMaps = event.game !== 'FOOTBALL';
  const map = hasMaps && event.status === 'LIVE' ? event.maps.at(-1) : undefined;
  return (
    <span
      className={`flex items-center gap-2.5 ${isLoser(event, side) ? 'text-muted' : 'font-semibold'}`}
    >
      {/* The kit strip of the side. */}
      <span
        aria-hidden
        className={`h-4 w-1.5 shrink-0 ${side === 'HOME' ? 'bg-home' : 'bg-away'}`}
      />
      <span className="min-w-0 flex-1 truncate">{teamOf(event, side)}</span>
      {map && (
        <span className="w-8 text-right font-semibold text-muted tabular-nums">
          <span className="sr-only">This map: </span>
          {side === 'HOME' ? map.home : map.away}
        </span>
      )}
      {event.status !== 'UPCOMING' && (
        <span
          key={scoreOf(event, side)}
          className="wipe w-6 text-right font-display text-xl leading-none font-bold tabular-nums"
        >
          <span className="sr-only">{hasMaps ? 'Maps won: ' : 'Goals: '}</span>
          {scoreOf(event, side)}
        </span>
      )}
    </span>
  );
}
