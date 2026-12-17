import { OUTCOMES, type EsportsEventResponse, type Outcome } from '@betaway/contracts';
import { GAME_NAMES, mapsWon, teamOf } from '../text';
import { EventStatus } from './event-status';
import { TeamBadge } from './team-badge';

/** The two teams, the maps each has won, and the score of every map. */
export function ScoreBoard({ event }: { event: EsportsEventResponse }) {
  return (
    <header className="versus rounded-lg p-4 sm:p-6">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <EventStatus event={event} />
        <span>
          {GAME_NAMES[event.game]}, {event.tournament}, best of {event.bestOf}
        </span>
      </p>
      <h1 className="sr-only">
        {event.home} against {event.away}
      </h1>
      <table className="mt-4 w-full tabular-nums">
        <thead className="text-sm">
          <tr>
            <th className="text-left font-normal">Team</th>
            {event.maps.map((_, index) => (
              <th key={index} className="w-11 font-normal sm:w-16">
                <span className="sm:hidden">M{index + 1}</span>
                <span className="hidden sm:inline">Map {index + 1}</span>
              </th>
            ))}
            <th className="w-12 text-right font-normal sm:w-20">Maps</th>
          </tr>
        </thead>
        <tbody>
          {OUTCOMES.map((side) => (
            <TeamRow key={side} event={event} side={side} />
          ))}
        </tbody>
      </table>
    </header>
  );
}

function TeamRow({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const result = event.markets[0]?.result;
  const team = teamOf(event, side);
  return (
    <tr className={`border-t border-ink/15 ${result && result !== side ? 'text-ink/70' : ''}`}>
      <th scope="row" className="max-w-0 py-3 text-left">
        <span className="flex items-center gap-3">
          <TeamBadge team={team} side={side} className="size-9 text-base" />
          <span className="truncate font-display text-xl font-extrabold tracking-tight sm:text-3xl">
            {team}
          </span>
        </span>
      </th>
      {event.maps.map((map, index) => (
        <td
          key={index}
          className={`text-center text-lg ${map.winner && map.winner !== side ? 'text-ink/60' : 'font-bold'}`}
        >
          {side === 'HOME' ? map.home : map.away}
        </td>
      ))}
      <td className="text-right font-display text-3xl font-extrabold sm:text-4xl">
        {mapsWon(event, side)}
      </td>
    </tr>
  );
}
