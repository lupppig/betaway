import type { LiveEvent } from '../types';
import { LiveEventRow } from './live-event-row';

export function LiveEventList({ events }: { events: LiveEvent[] }) {
  if (events.length === 0) {
    return <p className="border-y border-line py-6 text-muted">No events in this category.</p>;
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {events.map((event) => (
        <li key={event.id}>
          <LiveEventRow event={event} />
        </li>
      ))}
    </ul>
  );
}

/** Must accompany every list of sample events. */
export function SampleDataNotice() {
  return (
    <p className="text-amber">
      Sample data. These events and odds are fictional, so you cannot bet on them.
    </p>
  );
}
