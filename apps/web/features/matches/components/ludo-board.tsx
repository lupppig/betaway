'use client';

import { LUDO_HOME, LUDO_SAFE_SQUARES, type LudoPlayResponse } from '@betaway/contracts';
import { cellOf, SEATS, TRACK, type Cell } from '../ludo-layout';

const SIZE = 15;
/** Marks that tell the seats apart without their colours. */
const MARKS = [
  'M50 30a20 20 0 1 1 0 40 20 20 0 0 1 0-40z',
  'M32 32h36v36H32z',
  'M50 27l23 40H27z',
  'M50 25l25 25-25 25-25-25z',
];

interface LudoBoardProps {
  play: LudoPlayResponse;
  nameOfPlayer: (playerId: string) => string;
  /** Not set when the viewer cannot move now. */
  onMove?: ((token: number) => void) | undefined;
}

export function LudoBoard({ play, nameOfPlayer, onMove }: LudoBoardProps) {
  const safe = new Set<number>(LUDO_SAFE_SQUARES);
  const tokens = play.players
    .filter(({ out }) => !out)
    .flatMap(({ playerId, seat, tokens }) =>
      tokens.map((steps, token) => ({
        playerId,
        seat,
        token,
        steps,
        cell: cellOf(seat, token, steps),
      })),
    );
  return (
    <div role="group" aria-label="Board" className="relative aspect-square w-full select-none">
      <svg
        aria-hidden
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="size-full rounded-md bg-board-dark"
      >
        {SEATS.map(({ yard: [x, y], column, className }, seat) => (
          <g key={seat} className={className}>
            <rect x={x} y={y} width="6" height="6" fill="currentColor" opacity="0.9" />
            <rect x={x + 1} y={y + 1} width="4" height="4" rx="0.5" className="fill-ground" />
            {column.map((cell) => (
              <Square key={cell.join()} cell={cell} className="fill-current" />
            ))}
          </g>
        ))}
        {TRACK.map((cell, index) => {
          const entry = index % 13 === 0 ? SEATS[index / 13] : undefined;
          return (
            <g key={index} className={entry?.className}>
              <Square cell={cell} className={entry ? 'fill-current' : 'fill-board-light'} />
              {safe.has(index) && (
                <path
                  d="M50 18l10 20 22 3-16 16 4 22-20-11-20 11 4-22-16-16 22-3z"
                  transform={`translate(${cell[0]} ${cell[1]}) scale(0.01)`}
                  className={entry ? 'fill-ground' : 'fill-ink'}
                />
              )}
            </g>
          );
        })}
        {/* Home: a triangle for each seat, meeting in the centre. */}
        {['6,6 6,9 7.5,7.5', '6,6 9,6 7.5,7.5', '9,6 9,9 7.5,7.5', '6,9 9,9 7.5,7.5'].map(
          (points, seat) => (
            <polygon
              key={points}
              points={points}
              className={`${SEATS[seat]!.className} fill-current stroke-ground`}
              strokeWidth="0.06"
            />
          ),
        )}
      </svg>
      {tokens.map(({ playerId, seat, token, steps, cell }) => {
        const canMove =
          onMove !== undefined && playerId === play.activeId && play.movableTokens.includes(token);
        const sharing = tokens.filter((other) => other.cell.join() === cell.join());
        const place = sharing.findIndex((other) => other.seat === seat && other.token === token);
        const spread =
          steps > 0 && sharing.length > 1 ? (place / (sharing.length - 1) - 0.5) * 0.5 : 0;
        const where =
          steps === 0 ? 'in the yard' : steps === LUDO_HOME ? 'home' : `at step ${steps}`;
        const style = {
          width: `${100 / SIZE}%`,
          left: `${((cell[0] + spread) / SIZE) * 100}%`,
          top: `${((cell[1] - spread / 2) / SIZE) * 100}%`,
        };
        const look = `absolute aspect-square ludo-token ${SEATS[seat]!.className}`;
        const label = `${nameOfPlayer(playerId)}, token ${token + 1}, ${where}`;
        return canMove ? (
          <button
            key={`${seat} ${token}`}
            type="button"
            aria-label={`Move ${label}`}
            onClick={() => onMove(token)}
            style={style}
            // The area around the token also counts, because the token is small on a phone.
            className={`${look} ludo-token-ready z-10 cursor-pointer rounded-full after:absolute after:-inset-2`}
          >
            <Token mark={MARKS[seat]!} ready />
          </button>
        ) : (
          <span
            key={`${seat} ${token}`}
            role="img"
            aria-label={label}
            style={style}
            className={look}
          >
            <Token mark={MARKS[seat]!} />
          </span>
        );
      })}
    </div>
  );
}

function Square({ cell: [x, y], className }: { cell: Cell; className: string }) {
  return (
    <rect x={x + 0.04} y={y + 0.04} width="0.92" height="0.92" rx="0.1" className={className} />
  );
}

function Token({ mark, ready = false }: { mark: string; ready?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full overflow-visible">
      <circle
        cx="50"
        cy="50"
        r="43"
        className={`fill-ground ${ready ? 'stroke-ink' : 'stroke-current'}`}
        strokeWidth={ready ? 14 : 9}
      />
      <path d={mark} className="fill-current" />
    </svg>
  );
}
