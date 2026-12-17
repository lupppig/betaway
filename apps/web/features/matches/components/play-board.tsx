'use client';

import type {
  BoardMove,
  BoardPlayResponse,
  MatchResponse,
  MatchViewResponse,
} from '@betaway/contracts';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { movePiece, offerDraw, resign } from '../api';
import { GAME_TEXT } from '../games';
import { Board } from './board';
import { BoardSide, colourNames } from './board-side';
import { Escrow } from './escrow';
import { ResignButton } from './resign-button';

interface PlayBoardProps {
  match: MatchResponse;
  play: BoardPlayResponse;
  accountId: string;
  onChange: (view: MatchViewResponse) => void;
}

/** A game of chess or checkers while it goes on. */
export function PlayBoard({ match, play, accountId, onChange }: PlayBoardProps) {
  const move = useAction(async (chosen: BoardMove) =>
    succeed(await movePiece(match.id, { turn: play.turn, move: chosen })),
  );
  const draw = useAction(async () => succeed(await offerDraw(match.id)));
  const giveUp = useAction(async () => succeed(await resign(match.id)));
  /** An action that works makes the errors of the others out of date. */
  function succeed(view: MatchViewResponse) {
    for (const action of [move, draw, giveUp]) action.clearError();
    onChange(view);
  }
  const error = move.error ?? draw.error ?? giveUp.error;

  const isPlaying = play.sides.some(({ playerId }) => playerId === accountId);
  const yourTurn = play.activeId === accountId;
  const [bottom, top] =
    play.sides[1]?.playerId === accountId ? play.sides.toReversed() : play.sides;
  const opponentOffers = play.drawOfferedBy !== null && play.drawOfferedBy !== accountId;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="sr-only">{GAME_TEXT[match.game].name}</h2>
        <p role="status" className="text-xl font-extrabold tracking-tight">
          {describe(match, play, accountId)}
        </p>
      </div>
      <div className="space-y-2">
        <BoardSide match={match} play={play} side={top!} accountId={accountId} />
        <Board
          play={play}
          viewerId={accountId}
          colourNames={colourNames(match.game)}
          onMove={yourTurn && !move.pending ? move.run : undefined}
        />
        <BoardSide match={match} play={play} side={bottom!} accountId={accountId} />
      </div>
      {error && <Notice tone="error">{error.message}</Notice>}
      {isPlaying && (
        <div className="space-y-3">
          {opponentOffers && (
            <p role="status" className="font-semibold text-amber">
              Your opponent offers a draw. {yourTurn ? 'Making a move declines it.' : ''}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {play.drawOfferedBy === accountId ? (
              <p className="flex min-h-12 items-center text-muted">You offered a draw.</p>
            ) : (
              <Button
                variant={opponentOffers ? 'primary' : 'secondary'}
                pendingLabel={draw.pending && 'Sending…'}
                onClick={() => draw.run()}
              >
                {opponentOffers ? 'Accept draw' : 'Offer draw'}
              </Button>
            )}
            <ResignButton pending={giveUp.pending} onResign={() => giveUp.run()} />
          </div>
        </div>
      )}
      <Escrow match={match} />
    </div>
  );
}

function describe(match: MatchResponse, play: BoardPlayResponse, accountId: string): string {
  const check = play.inCheck ? ' Check.' : '';
  if (play.activeId !== accountId) {
    const player = match.players.find(({ id }) => id === play.activeId);
    return `${player ? nameOf(player) : 'The other player'} to move.${check}`;
  }
  const mustCapture =
    match.game === 'CHECKERS' && play.legalMoves[0] && isCapture(play.legalMoves[0])
      ? ' You must capture.'
      : '';
  return `Your move.${check}${mustCapture}`;
}

/** A checkers move that jumps covers at least two ranks. */
const isCapture = ({ path }: BoardMove) =>
  Math.abs(Number(path[0]![1]) - Number(path[1]![1])) === 2;
