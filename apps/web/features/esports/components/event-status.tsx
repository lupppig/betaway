import type { EsportsEventResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';

/** Where an event is now, such as "Map 2, 7–5" or its starting time. */
export function EventStatus({ event }: { event: EsportsEventResponse }) {
  const { status, maps, startsAt } = event;
  if (status === 'UPCOMING') {
    return <LocalTime value={startsAt} show="date-time" className="text-muted" />;
  }
  if (status !== 'LIVE') {
    return <span className="text-muted">{status === 'FINISHED' ? 'Finished' : 'Cancelled'}</span>;
  }
  const map = maps.at(-1);
  return (
    <span className="font-semibold text-lime tabular-nums">
      <span className="sr-only">Live: </span>
      {!map
        ? 'Starting'
        : map.winner
          ? `Map ${maps.length} ended ${map.home}–${map.away}`
          : `Map ${maps.length}, ${map.home}–${map.away}`}
    </span>
  );
}
