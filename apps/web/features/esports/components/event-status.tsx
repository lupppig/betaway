import type { EsportsEventResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { clockText } from '../text';

/** Where an event is now, such as "Map 2", the minute, or its starting time. */
export function EventStatus({ event }: { event: EsportsEventResponse }) {
  const { status, maps, startsAt } = event;
  if (status === 'UPCOMING')
    return <LocalTime value={startsAt} show="date-time" className="whitespace-nowrap" />;
  if (status !== 'LIVE') return status === 'FINISHED' ? 'Finished' : 'Cancelled';
  const map = maps.at(-1);
  return (
    <span className="inline-flex items-center gap-1.5 font-display font-bold tracking-wider whitespace-nowrap text-live uppercase">
      <span aria-hidden className="live-dot size-2 rounded-full bg-live" />
      Live
      <span className="bg-brand px-1.5 text-plate">
        {event.game === 'FOOTBALL'
          ? clockText(event)
          : !map
            ? 'Starting'
            : `Map ${maps.length}${map.winner ? ' ended' : ''}`}
      </span>
    </span>
  );
}
