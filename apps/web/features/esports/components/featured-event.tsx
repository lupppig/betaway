import type { EsportsEventResponse, Outcome } from '@betaway/contracts';
import Link from 'next/link';
import { LocalTime } from '@/components/local-time';
import { formatMoney } from '@/lib/money';
import { GAME_NAMES, clockText, scoreOf, teamCode, teamOf } from '../text';
import { MainOdds } from './main-odds';

/**
 * The live event with the most money on it, drawn as a broadcast score bug: each side's kit
 * colour, the score on a white plate and the clock in yellow, with the prices beneath it as a
 * lower third.
 */
export function FeaturedEvent({ event }: { event: EsportsEventResponse }) {
  const map = event.game === 'FOOTBALL' ? undefined : event.maps.at(-1);
  const matched = event.markets.reduce((sum, { matched }) => sum + matched, 0);
  const clock = bugClock(event);
  return (
    <section aria-label="Featured match">
      <p className="mb-2 flex items-center justify-between gap-4 text-sm text-muted tabular-nums">
        <span className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-display font-bold tracking-wider text-live uppercase">
            <span aria-hidden className="live-dot size-2 rounded-full bg-live" />
            Live
          </span>
          <span className="truncate">
            {GAME_NAMES[event.game]}, {event.tournament}
          </span>
        </span>
        <span className="shrink-0">{formatMoney(matched)} matched</span>
      </p>
      <h2 className="sr-only">
        <ScoreLine event={event} />
        {clock && `, ${clock}`}
      </h2>
      <ScoreBug event={event} />
      {map && (
        <p className="mt-1 text-sm font-semibold text-muted tabular-nums">
          Map {event.maps.length}: {map.home}–{map.away}
        </p>
      )}
      <div className="lower-third mt-1.5">
        <MainOdds event={event} />
      </div>
      <p className="mt-2 text-right text-sm">
        <Link
          href={`/live/${event.id}`}
          className="inline-flex min-h-10 items-center font-display text-base font-bold tracking-wide uppercase underline-offset-4 hover:text-brand hover:underline"
        >
          All {event.markets.length} markets
        </Link>
      </p>
    </section>
  );
}

/** The score for screen readers, or the teams before kick-off. */
export function ScoreLine({ event }: { event: EsportsEventResponse }) {
  if (event.status === 'UPCOMING') {
    return (
      <>
        {event.home} against {event.away}, kick-off{' '}
        <LocalTime value={event.startsAt} show="date-time" />
      </>
    );
  }
  return (
    <>
      {event.home} {scoreOf(event, 'HOME')}, {event.away} {scoreOf(event, 'AWAY')}
    </>
  );
}

/** What the yellow plate shows: the minute, the map, or nothing before and after. */
export function bugClock(event: EsportsEventResponse): string | null {
  if (event.status !== 'LIVE') return null;
  if (event.game === 'FOOTBALL') return clockText(event);
  return event.maps.length > 0 ? `Map ${event.maps.length}` : 'Starting';
}

/** Each side's kit colour and name, the score on a white plate, and the clock in yellow. */
export function ScoreBug({ event }: { event: EsportsEventResponse }) {
  const clock = bugClock(event);
  return (
    <>
      {/* The score bug. Each part wipes in, as the graphic does when it comes on air. */}
      <div aria-hidden className="flex h-14 items-stretch sm:h-16">
        <Kit side="HOME" />
        <Name event={event} side="HOME" />
        <p
          key={`${scoreOf(event, 'HOME')}-${scoreOf(event, 'AWAY')}`}
          className="wipe flex w-24 shrink-0 items-center justify-center bg-ink font-display text-4xl font-extrabold text-plate tabular-nums sm:w-32 sm:text-5xl"
        >
          {/* Before kick-off there is no score, so the plate shows the kick-off time. */}
          {event.status === 'UPCOMING' ? (
            <LocalTime value={event.startsAt} show="time" className="text-3xl sm:text-4xl" />
          ) : (
            <>
              {scoreOf(event, 'HOME')}
              <span className="px-1 text-2xl text-plate/50 sm:text-3xl">–</span>
              {scoreOf(event, 'AWAY')}
            </>
          )}
        </p>
        <Name event={event} side="AWAY" />
        <Kit side="AWAY" />
        {clock && (
          <p className="plate-end wipe-late ml-1 flex w-18 shrink-0 items-center justify-center bg-brand font-display text-xl font-bold text-plate tabular-nums sm:w-24 sm:text-2xl">
            {clock}
          </p>
        )}
      </div>
      <p aria-hidden className="mt-1 truncate text-sm font-semibold sm:hidden">
        {event.home} <span className="text-muted">v</span> {event.away}
      </p>
    </>
  );
}

function Kit({ side }: { side: Outcome }) {
  return <span className={`w-2 shrink-0 ${side === 'HOME' ? 'bg-home' : 'bg-away'}`} />;
}

/** The code on a phone, the whole name where there is room. */
function Name({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const team = teamOf(event, side);
  return (
    <p className="flex min-w-0 flex-1 items-center justify-center bg-plate px-2 font-display text-2xl font-bold tracking-wide uppercase sm:text-3xl">
      <span className="sm:hidden">{teamCode(team)}</span>
      <span className="hidden truncate sm:inline">{team}</span>
    </p>
  );
}
