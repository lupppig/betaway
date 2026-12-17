'use client';

import type { BoardPlayResponse, Game, MatchResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';
import { useTimeLeft } from '../use-time-left';
import { BoardPiece, type Colour } from './board-piece';

/** Below this, a clock shows that it is about to run out. */
const URGENT_MS = 20_000;

export const colourNames = (game: Game): Record<Colour, string> =>
  game === 'CHESS' ? { LIGHT: 'white', DARK: 'black' } : { LIGHT: 'light', DARK: 'dark' };

interface BoardSideProps {
  match: MatchResponse;
  play: BoardPlayResponse;
  side: BoardPlayResponse['sides'][number];
  accountId: string;
}

/** A player, their colour and their clock. */
export function BoardSide({ match, play, side, accountId }: BoardSideProps) {
  const running = play.ending === null && play.activeId === side.playerId;
  const left = useTimeLeft(side.clockMs, running);
  const player = match.players.find(({ id }) => id === side.playerId);
  const name = player ? nameOf(player) : 'Player';
  const seconds = Math.ceil(left / 1_000);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const tone = !running
    ? 'bg-surface-raised text-muted'
    : left < URGENT_MS
      ? 'bg-live text-ground'
      : 'bg-ink text-ground';
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="flex min-w-0 items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-board-light">
          <BoardPiece
            kind={match.game === 'CHESS' ? 'KING' : 'MAN'}
            colour={side.colour}
            className="size-8"
          />
        </span>
        <span className="sr-only">{colourNames(match.game)[side.colour]}: </span>
        <span className="min-w-0 truncate font-semibold">{name}</span>
        {side.playerId === accountId && <span className="text-muted">(you)</span>}
      </p>
      <p
        role="timer"
        aria-label={`${name} has ${clock} left`}
        className={`rounded-md px-3 py-1 font-display text-2xl font-extrabold tabular-nums ${tone}`}
      >
        {clock}
      </p>
    </div>
  );
}
