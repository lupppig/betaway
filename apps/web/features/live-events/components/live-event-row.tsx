import type { Competitor, LiveEvent } from '../types';

const MARKET_LABELS = {
  open: 'Match winner, decimal odds',
  suspended: 'Match winner, market suspended',
  closed: 'Match winner, closing odds',
};

/** A compact score line that opens to show the match winner market and the timeline. */
export function LiveEventRow({ event }: { event: LiveEvent }) {
  const { home, away, market, timeline } = event;
  return (
    <details className="event-row group">
      <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-4 transition-colors duration-150 hover:bg-surface sm:grid-cols-[11rem_1fr_auto] sm:px-3 [&::-webkit-details-marker]:hidden">
        <div className="col-span-2 flex items-baseline gap-3 sm:col-span-1 sm:block">
          <p className={event.status === 'live' ? 'font-semibold text-lime' : 'text-muted'}>
            {event.status === 'live' && <span className="sr-only">Live: </span>}
            {event.clock}
          </p>
          <p className="text-sm text-muted">{event.sport}</p>
        </div>
        <div className="space-y-1 text-lg">
          <ScoreLine side={home} opponent={away} />
          <ScoreLine side={away} opponent={home} />
        </div>
        <svg
          viewBox="0 0 20 20"
          className="size-5 text-muted transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        >
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </summary>
      <div className="grid gap-8 pt-2 pb-7 sm:grid-cols-2 sm:px-3">
        <div>
          <h3 className="text-sm text-muted">{MARKET_LABELS[market]}</h3>
          <dl className={`mt-2 ${market === 'open' ? '' : 'text-muted'}`}>
            {[home, away].map((side) => (
              <div key={side.name} className="flex justify-between border-b border-line py-2">
                <dt>{side.name}</dt>
                <dd className="font-semibold tabular-nums">{side.odds}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="text-sm text-muted">{event.competition}</h3>
          {timeline.length === 0 ? (
            <p className="mt-3">The event has not started.</p>
          ) : (
            <ol className="mt-2 space-y-2 pt-1">
              {timeline.map(({ at, text }) => (
                <li key={at} className="grid grid-cols-[4rem_1fr] gap-3">
                  <span className="text-muted tabular-nums">{at}</span>
                  {text}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </details>
  );
}

function ScoreLine({ side, opponent }: { side: Competitor; opponent: Competitor }) {
  const behind = side.score !== null && opponent.score !== null && side.score < opponent.score;
  return (
    <p className={`flex justify-between gap-4 ${behind ? 'text-muted' : 'font-semibold'}`}>
      <span>{side.name}</span>
      <span className="tabular-nums">{side.score ?? '–'}</span>
    </p>
  );
}
