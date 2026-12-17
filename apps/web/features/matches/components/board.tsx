'use client';

import type { BoardMove, BoardPlayResponse } from '@betaway/contracts';
import { useState, type KeyboardEvent } from 'react';
import { completeMoves, movesFrom, nextSquares } from '../board-moves';
import { BoardPiece, type Colour } from './board-piece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_NAMES = {
  KING: 'king',
  QUEEN: 'queen',
  ROOK: 'rook',
  BISHOP: 'bishop',
  KNIGHT: 'knight',
  PAWN: 'pawn',
  MAN: 'man',
  CROWNED_MAN: 'king',
};
const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 };

interface BoardProps {
  play: BoardPlayResponse;
  /** The player whose side is at the bottom. Others see it from the side that moved first. */
  viewerId: string;
  colourNames: Record<Colour, string>;
  /** Not set when the viewer cannot move now. */
  onMove?: ((move: BoardMove) => void) | undefined;
}

/**
 * The board. A player chooses a piece and then where it goes. In checkers, a capture of
 * several pieces is chosen square by square.
 */
export function Board({ play, viewerId, colourNames, onMove }: BoardProps) {
  const [choice, setChoice] = useState<{ turn: number; path: string[] }>({ turn: 0, path: [] });
  // A new turn clears what the player had chosen.
  const chosen = choice.turn === play.turn ? choice.path : [];
  const setChosen = (path: string[]) => setChoice({ turn: play.turn, path });
  /** The square that Tab reaches. Arrow keys move it, so the board is one stop. */
  const [cursor, setCursor] = useState(56);
  const flipped = play.sides[1]?.playerId === viewerId;
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const squares = ranks.flatMap((rank) =>
    (flipped ? FILES.toReversed() : FILES).map((file) => `${file}${rank}`),
  );
  const pieces = new Map(play.pieces.map((piece) => [piece.square, piece]));
  const { legalMoves } = play;
  const targets = onMove && chosen.length > 0 ? nextSquares(legalMoves, chosen) : new Set<string>();
  const finished = chosen.length > 1 ? completeMoves(legalMoves, chosen) : [];
  const active = play.sides.find(({ playerId }) => playerId === play.activeId)!;
  const checked = play.inCheck
    ? play.pieces.find(({ kind, colour }) => kind === 'KING' && colour === active.colour)?.square
    : undefined;

  function choose(square: string) {
    if (!onMove) return;
    if (!targets.has(square)) {
      setChosen(movesFrom(legalMoves, [square]).length > 0 ? [square] : []);
      return;
    }
    const path = [...chosen, square];
    const complete = completeMoves(legalMoves, path);
    const only = complete.length === 1 ? complete[0] : undefined;
    setChosen(only ? [] : path);
    if (only) onMove(only);
  }

  function moveCursor(event: KeyboardEvent<HTMLDivElement>) {
    const step = ARROWS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = cursor + step;
    // Left and right stay on their rank.
    if (next < 0 || next > 63 || (Math.abs(step) === 1 && next >> 3 !== cursor >> 3)) return;
    setCursor(next);
    event.currentTarget.querySelectorAll('button')[next]?.focus();
  }

  return (
    <div>
      <div className="board-frame rounded-lg bg-board-edge p-[2.2%] shadow-[0_0.5rem_1.5rem_rgb(0_0_0/0.4)]">
        <div
          role="group"
          aria-label="Board"
          onKeyDown={moveCursor}
          className="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-sm select-none"
        >
          {squares.map((square, index) => {
            const piece = pieces.get(square);
            const file = FILES.indexOf(square[0]!);
            const isDark = (file + Number(square[1])) % 2 === 1;
            const isTarget = targets.has(square);
            const isLast = play.lastPath?.includes(square);
            const label = [
              square,
              piece && `${colourNames[piece.colour]} ${PIECE_NAMES[piece.kind]}`,
              square === checked && 'in check',
              isTarget && 'you can move here',
            ];
            return (
              <button
                key={square}
                type="button"
                aria-label={label.filter(Boolean).join(', ')}
                aria-pressed={chosen.includes(square)}
                tabIndex={index === cursor ? 0 : -1}
                onFocus={() => setCursor(index)}
                onClick={() => choose(square)}
                className={`relative grid aspect-square place-items-center outline-offset-[-3px] ${
                  isDark ? 'bg-board-dark' : 'bg-board-light'
                } ${onMove && (isTarget || movesFrom(legalMoves, [square]).length > 0) ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {(chosen.includes(square) || isLast || square === checked) && (
                  <span
                    className={`absolute inset-0 ${
                      chosen.includes(square)
                        ? 'bg-board-mark/80'
                        : square === checked
                          ? 'bg-danger'
                          : 'bg-board-mark/45'
                    }`}
                  />
                )}
                {index % 8 === 0 && (
                  <span aria-hidden className={`top-0.5 left-1 ${coordinate(isDark)}`}>
                    {square[1]}
                  </span>
                )}
                {index >= 56 && (
                  <span aria-hidden className={`right-1 bottom-0 ${coordinate(isDark)}`}>
                    {square[0]}
                  </span>
                )}
                {piece && (
                  <BoardPiece
                    // A piece that takes another lands too, so it must not reuse its element.
                    key={`${piece.colour} ${piece.kind}`}
                    kind={piece.kind}
                    colour={piece.colour}
                    className={`relative size-[92%] ${play.lastPath?.at(-1) === square ? 'piece-land' : ''}`}
                  />
                )}
                {isTarget && (
                  <span
                    className={`absolute rounded-full ${piece ? 'inset-[4%] border-[0.3rem] border-board-mark' : 'size-[30%] bg-board-mark/85'}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      {finished.length > 1 && (
        <div role="group" aria-label="Promote the pawn to" className="mt-3 grid grid-cols-4 gap-2">
          {finished.map((move) => (
            <button
              key={move.promotion}
              type="button"
              onClick={() => {
                setChosen([]);
                onMove?.(move);
              }}
              className="press flex min-h-12 cursor-pointer flex-col items-center rounded-md bg-board-light p-2 text-sm font-bold text-ebony capitalize hover:brightness-110"
            >
              <BoardPiece kind={move.promotion!} colour={active.colour} className="size-10" />
              {PIECE_NAMES[move.promotion!]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Ranks and files are printed on the edge squares, in the colour of the other squares. */
const coordinate = (isDark: boolean) =>
  `absolute text-[0.65rem] leading-tight font-bold ${isDark ? 'text-board-light' : 'text-board-edge'}`;
