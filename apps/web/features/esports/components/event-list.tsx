import { oddsOf, type EsportsEventResponse, type Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { GAME_NAMES, mapsWon, teamOf } from '../text';
import { EventStatus } from './event-status';

interface EventListProps {
  events: EsportsEventResponse[];
  empty: string;
}

/** Events with their score and the best odds on the match winner. */
export function EventList({ events, empty }: EventListProps) {
  if (events.length === 0) {
    return <p className="border-y border-line py-6 text-muted">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {events.map((event) => (
        <li key={event.id}>
          <Link
            href={`/live/${event.id}`}
            className="grid grid-cols-1 items-center gap-x-6 gap-y-2 py-4 transition-colors duration-150 hover:bg-surface sm:grid-cols-[12rem_1fr] sm:px-3"
          >
            <span className="flex items-baseline justify-between gap-3 sm:block">
              <EventStatus event={event} />
              <span className="block text-sm text-muted">{GAME_NAMES[event.game]}</span>
            </span>
            <span className="space-y-1 text-lg">
              <TeamLine event={event} side="HOME" />
              <TeamLine event={event} side="AWAY" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TeamLine({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const market = event.markets[0];
  const best = market?.status === 'OPEN' ? market.available[side][0] : undefined;
  const lost = market?.status === 'SETTLED' && market.result !== side;
  return (
    <span
      className={`grid grid-cols-[1fr_auto_4.5rem] items-baseline gap-3 ${lost ? 'text-muted' : 'font-semibold'}`}
    >
      <span className="min-w-0 truncate">{teamOf(event, side)}</span>
      <span className="font-display tabular-nums">
        {event.status === 'UPCOMING' ? '' : mapsWon(event, side)}
      </span>
      <span className="text-right text-base font-normal text-muted tabular-nums">
        {best ? (
          <>
            <span className="sr-only">Odds </span>
            <span className="font-semibold text-ink">{oddsOf(best.price)}</span>
          </>
        ) : market?.status === 'OPEN' ? (
          'No offers'
        ) : market?.status === 'SUSPENDED' ? (
          'Suspended'
        ) : (
          ''
        )}
      </span>
    </span>
  );
}
