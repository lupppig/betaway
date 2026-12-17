import type { EsportsEventResponse, Outcome } from '@betaway/contracts';
import { GAME_NAMES, mapsWon, teamOf } from '../text';
import { EventStatus } from './event-status';

/** The two teams, the maps each has won, and the score of every map. */
export function ScoreBoard({ event }: { event: EsportsEventResponse }) {
  return (
    <header>
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <EventStatus event={event} />
        <span className="text-muted">
          {GAME_NAMES[event.game]}, {event.tournament}, best of {event.bestOf}
        </span>
      </p>
      <h1 className="sr-only">
        {event.home} against {event.away}
      </h1>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="text-sm text-muted">
            <tr>
              <th className="text-left font-normal">Team</th>
              {event.maps.map((_, index) => (
                <th key={index} className="w-12 font-normal sm:w-16">
                  <span className="sm:hidden">M{index + 1}</span>
                  <span className="hidden sm:inline">Map {index + 1}</span>
                </th>
              ))}
              <th className="w-14 text-right font-normal sm:w-20">Maps</th>
            </tr>
          </thead>
          <tbody>
            {(['HOME', 'AWAY'] as const).map((side) => (
              <TeamRow key={side} event={event} side={side} />
            ))}
          </tbody>
        </table>
      </div>
    </header>
  );
}

function TeamRow({ event, side }: { event: EsportsEventResponse; side: Outcome }) {
  const won = event.markets[0]?.result === side;
  return (
    <tr className={`border-t border-line ${won ? 'text-lime' : ''}`}>
      <th
        scope="row"
        className="max-w-0 truncate py-3 text-left font-display text-2xl font-bold tracking-tight sm:text-4xl"
      >
        {teamOf(event, side)}
      </th>
      {event.maps.map((map, index) => (
        <td
          key={index}
          className={`text-center text-lg ${map.winner && map.winner !== side ? 'text-muted' : 'font-semibold'}`}
        >
          {side === 'HOME' ? map.home : map.away}
        </td>
      ))}
      <td className="text-right font-display text-3xl font-bold sm:text-5xl">
        {mapsWon(event, side)}
      </td>
    </tr>
  );
}
