import type { BoardEnding, MatchResponse } from '@betaway/contracts';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { nameOf } from '@/lib/names';
import { Board } from './board';
import { colourNames } from './board-side';
import { LudoBoard } from './ludo-board';
import { RoundResult } from './round-result';
import { Scoreboard } from './scoreboard';

const ENDINGS: Record<BoardEnding, string> = {
  CHECKMATE: 'By checkmate.',
  NO_MOVES: 'The other player had no move left.',
  TIME: 'The other player ran out of time.',
  RESIGNATION: 'The other player resigned.',
  STALEMATE: 'Stalemate: the player to move had no legal move and was not in check.',
  REPETITION: 'The same position occurred three times.',
  NO_PROGRESS: 'Too many moves passed without progress.',
  INSUFFICIENT_MATERIAL: 'Not enough pieces were left to win.',
  AGREEMENT: 'The players agreed to a draw.',
};

/** A match that is over. */
export function MatchResult({ match, accountId }: { match: MatchResponse; accountId: string }) {
  const { play } = match;
  if (match.status === 'CANCELLED') {
    return (
      <p role="status" className="rounded-md bg-surface-raised px-4 py-3">
        {play
          ? `The match was cancelled because ${play.kind === 'LUDO' ? 'every player stopped playing' : 'nobody played for two rounds in a row'}.`
          : 'The match was cancelled before it started.'}
        {match.stake > 0 && ' Every stake was returned.'}
      </p>
    );
  }
  const winner = match.players.find(({ id }) => id === match.winnerId);
  const youWon = match.winnerId === accountId;
  const title = match.drawn
    ? 'Draw.'
    : youWon
      ? 'You win.'
      : `${winner ? nameOf(winner) : 'A former member'} wins.`;
  return (
    <div className="space-y-5">
      <div role="status" className="space-y-3">
        <h2
          className={`reveal rounded-md px-5 py-8 text-5xl leading-none font-bold tracking-tight break-words text-ground ${youWon ? 'bg-lime' : match.drawn ? 'bg-ink' : 'bg-amber'}`}
        >
          {title}
        </h2>
        {play?.kind === 'BOARD' && play.ending && (
          <p className="text-muted">{ENDINGS[play.ending]}</p>
        )}
      </div>
      <Scoreboard match={match} accountId={accountId} />
      {match.stake > 0 && <TestMoneyNotice />}
      {play?.kind === 'ROUNDS' && play.lastRound && (
        <RoundResult result={play.lastRound} match={match} />
      )}
      {play?.kind === 'BOARD' && (
        <Board play={play} viewerId={accountId} colourNames={colourNames(match.game)} />
      )}
      {play?.kind === 'LUDO' && (
        <LudoBoard
          play={play}
          nameOfPlayer={(playerId) => {
            const player = match.players.find(({ id }) => id === playerId);
            return player ? nameOf(player) : 'A former member';
          }}
        />
      )}
    </div>
  );
}
